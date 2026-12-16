"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { MailCheck, RefreshCw, Loader2, LogOut } from "lucide-react";
import { AuthSplitLayout } from "@/components/AuthSplitLayout";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { resendVerificationEmail } from "@/lib/firebase";

export default function VerifyEmailPage() {
  const router = useRouter();
  const { firebaseUser, refreshProfile, logout } = useAuth();
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleCheckVerified = async () => {
    if (!firebaseUser) {
      router.push("/login");
      return;
    }
    setChecking(true);
    setMessage(null);
    try {
      await firebaseUser.reload();
      await firebaseUser.getIdToken(true);
      const synced = await refreshProfile();
      if (firebaseUser.emailVerified) {
        if (synced && synced.tenants.length === 0) {
          router.push("/onboarding");
        } else {
          router.push("/dashboard");
        }
      } else {
        setMessage("Your email is not verified yet. Please click the verification link sent to your inbox.");
      }
    } finally {
      setChecking(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setMessage(null);
    try {
      await resendVerificationEmail();
      setMessage("Verification link re-sent! Please check your inbox and spam folder.");
    } catch (err: unknown) {
      setMessage(err instanceof Error ? err.message : "Could not resend verification email.");
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthSplitLayout>
      <div className="space-y-6">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <MailCheck className="h-6 w-6" />
        </div>

        <div className="space-y-2">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900">Verify your email</h2>
          <p className="text-sm text-slate-600">
            We sent a verification link to{" "}
            <strong className="text-slate-900">{firebaseUser?.email || "your email"}</strong>. Confirm your email
            to activate your AI chatbot workspace.
          </p>
        </div>

        {message && (
          <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm text-indigo-900">
            {message}
          </div>
        )}

        <div className="space-y-3">
          <Button className="w-full" size="lg" onClick={handleCheckVerified} disabled={checking}>
            {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : "I have verified my email"}
          </Button>

          <Button variant="outline" className="w-full" onClick={handleResend} disabled={resending}>
            {resending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Resend verification email
          </Button>

          <Button
            variant="ghost"
            className="w-full text-slate-500"
            onClick={async () => {
              await logout();
              router.push("/login");
            }}
          >
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </div>
      </div>
    </AuthSplitLayout>
  );
}
