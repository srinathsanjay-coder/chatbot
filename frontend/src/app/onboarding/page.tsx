"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Loader2, AlertCircle, Sparkles } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";
import { TenantSummary } from "@/types/saas";

export default function OnboardingPage() {
  const router = useRouter();
  const { firebaseUser, profile, loading, refreshProfile, setActiveTenantId } = useAuth();

  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("SaaS & Technology");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [companySize, setCompanySize] = useState("1-10");
  const [country, setCountry] = useState("United States");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !firebaseUser) {
      router.replace("/login");
    }
  }, [loading, firebaseUser, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const tenant = await apiFetch<TenantSummary>("/tenants", {
        method: "POST",
        tenantId: null,
        body: JSON.stringify({
          name,
          industry,
          website_url: websiteUrl || null,
          company_size: companySize,
          country,
          description: description || null,
        }),
      });
      setActiveTenantId(tenant.id);
      await refreshProfile();
      router.push("/dashboard");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not create business workspace.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-2xl space-y-8">
        <div className="flex items-center justify-between">
          <BrandLogo />
          <span className="text-xs font-medium text-slate-500">
            Signed in as {profile?.email || firebaseUser?.email}
          </span>
        </div>

        <Card className="shadow-md">
          <CardHeader className="space-y-2 border-b bg-white/60 pb-6">
            <div className="inline-flex w-fit items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" />
              Workspace Setup
            </div>
            <CardTitle className="text-2xl">Create your business profile</CardTitle>
            <CardDescription>
              Each business gets an isolated multi-tenant workspace with its own AI chatbots, knowledge base, and analytics.
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-6">
            {error && (
              <div className="mb-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="bizName">Business / Organization Name *</Label>
                  <Input
                    id="bizName"
                    required
                    placeholder="Acme Cloud Inc."
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="industry">Industry</Label>
                  <select
                    id="industry"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option>SaaS &amp; Technology</option>
                    <option>E-Commerce &amp; Retail</option>
                    <option>Healthcare</option>
                    <option>Finance &amp; Fintech</option>
                    <option>Education</option>
                    <option>Real Estate</option>
                    <option>Agency &amp; Consulting</option>
                    <option>Other</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="size">Team Size</Label>
                  <select
                    id="size"
                    value={companySize}
                    onChange={(e) => setCompanySize(e.target.value)}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="1-10">1 - 10 employees</option>
                    <option value="11-50">11 - 50 employees</option>
                    <option value="51-200">51 - 200 employees</option>
                    <option value="201+">201+ employees</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="website">Website URL</Label>
                  <Input
                    id="website"
                    type="url"
                    placeholder="https://yourcompany.com"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="country">Country</Label>
                  <Input
                    id="country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="desc">What does your business do? (Optional)</Label>
                  <Textarea
                    id="desc"
                    rows={3}
                    placeholder="Briefly describe your products, services, and customers..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <Building2 className="h-4 w-4" />
                    Launch My Workspace
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
