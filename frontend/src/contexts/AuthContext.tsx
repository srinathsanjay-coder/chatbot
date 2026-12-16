"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { User as FirebaseUser, onAuthStateChanged } from "firebase/auth";
import { apiFetch } from "@/lib/api";
import {
  completeGoogleRedirect,
  getFirebaseAuth,
  isFirebaseConfigured,
  logoutFirebase,
} from "@/lib/firebase";
import { TenantSummary, UserProfile } from "@/types/saas";

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  activeTenant: TenantSummary | null;
  loading: boolean;
  firebaseReady: boolean;
  authError: string | null;
  setActiveTenantId: (tenantId: string) => void;
  refreshProfile: (overrideFullName?: string) => Promise<UserProfile | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeTenantId, setActiveTenantIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const firebaseReady = isFirebaseConfigured();

  const setActiveTenantId = useCallback((tenantId: string) => {
    setActiveTenantIdState(tenantId);
    if (typeof window !== "undefined") {
      localStorage.setItem("aetherbot_tenant_id", tenantId);
    }
  }, []);

  const syncWithBackend = useCallback(
    async (fbUser: FirebaseUser, overrideFullName?: string): Promise<UserProfile | null> => {
      try {
        setAuthError(null);
        const token = await fbUser.getIdToken();
        const synced = await apiFetch<UserProfile>("/auth/sync", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            full_name: overrideFullName || fbUser.displayName || undefined,
          }),
          skipAuth: true,
          tenantId: null,
        });
        setProfile(synced);
        if (synced.tenants.length > 0) {
          const saved =
            typeof window !== "undefined" ? localStorage.getItem("aetherbot_tenant_id") : null;
          const valid = synced.tenants.find((t) => t.id === saved) || synced.tenants[0];
          setActiveTenantId(valid.id);
        } else {
          setActiveTenantIdState(null);
          if (typeof window !== "undefined") {
            localStorage.removeItem("aetherbot_tenant_id");
          }
        }
        return synced;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to verify session with backend.";
        setAuthError(msg);
        return null;
      }
    },
    [setActiveTenantId]
  );

  const refreshProfile = useCallback(
    async (overrideFullName?: string): Promise<UserProfile | null> => {
      if (!firebaseUser) return null;
      return syncWithBackend(firebaseUser, overrideFullName);
    },
    [firebaseUser, syncWithBackend]
  );

  useEffect(() => {
    if (!firebaseReady) {
      setLoading(false);
      return;
    }

    let unsubscribe = () => {};
    const init = async () => {
      try {
        await completeGoogleRedirect().catch(() => null);
        const auth = getFirebaseAuth();
        unsubscribe = onAuthStateChanged(auth, async (user) => {
          setFirebaseUser(user);
          if (user) {
            await syncWithBackend(user);
          } else {
            setProfile(null);
            setActiveTenantIdState(null);
          }
          setLoading(false);
        });
      } catch (err: unknown) {
        setAuthError(err instanceof Error ? err.message : "Firebase initialization error.");
        setLoading(false);
      }
    };

    init();
    return () => unsubscribe();
  }, [firebaseReady, syncWithBackend]);

  const logout = useCallback(async () => {
    await logoutFirebase();
    setFirebaseUser(null);
    setProfile(null);
    setActiveTenantIdState(null);
    if (typeof window !== "undefined") {
      localStorage.removeItem("aetherbot_tenant_id");
    }
  }, []);

  const activeTenant =
    profile?.tenants.find((t) => t.id === activeTenantId) || profile?.tenants[0] || null;

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        activeTenant,
        loading,
        firebaseReady,
        authError,
        setActiveTenantId,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
