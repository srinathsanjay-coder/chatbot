"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, AlertCircle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { completeGoogleRedirect } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function AuthCallbackPage() {
  const router = useRouter();
  const { profile, loading, refreshProfile } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const processRedirect = async () => {
      try {
        const redirectedUser = await completeGoogleRedirect();
        if (redirectedUser) {
          const synced = await refreshProfile();
          if (!active) return;
          if (synced && synced.tenants.length === 0) {
            router.replace("/onboarding");
          } else {
            router.replace("/dashboard");
          }
        }
      } catch (err: unknown) {
        if (active) {
          setError(err instanceof Error ? err.message : "Authentication callback failed.");
        }
      }
    };
    processRedirect();
    return () => {
      active = false;
    };
  }, [refreshProfile, router]);

  useEffect(() => {
    if (!loading && profile) {
      if (profile.tenants.length === 0) {
        router.replace("/onboarding");
      } else {
        router.replace("/dashboard");
      }
    }
  }, [loading, profile, router]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6">
      {error ? (
        <div className="max-w-md space-y-4 rounded-xl border bg-white p-6 text-center shadow-sm">
          <AlertCircle className="mx-auto h-8 w-8 text-red-500" />
          <h1 className="text-lg font-semibold">Sign-In Incomplete</h1>
          <p className="text-sm text-slate-600">{error}</p>
          <Button asChild className="w-full">
            <Link href="/login">Return to Login</Link>
          </Button>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
          <p className="text-sm font-medium">Completing secure Firebase authentication...</p>
        </div>
      )}
    </div>
  );
}
