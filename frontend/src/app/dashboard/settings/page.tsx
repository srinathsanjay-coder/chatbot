"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Save, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";

interface MemberRow {
  id: string;
  email: string;
  full_name: string;
  role: string;
  status: string;
}

export default function SettingsPage() {
  const { activeTenant, refreshProfile } = useAuth();
  const [name, setName] = useState(activeTenant?.name || "");
  const [industry, setIndustry] = useState(activeTenant?.industry || "");
  const [websiteUrl, setWebsiteUrl] = useState(activeTenant?.website_url || "");
  const [country, setCountry] = useState(activeTenant?.country || "");
  const [description, setDescription] = useState(activeTenant?.description || "");
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!activeTenant) return;
    setName(activeTenant.name);
    setIndustry(activeTenant.industry);
    setWebsiteUrl(activeTenant.website_url || "");
    setCountry(activeTenant.country);
    setDescription(activeTenant.description || "");
    apiFetch<MemberRow[]>("/tenants/current/members").then(setMembers).catch(() => null);
  }, [activeTenant]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      await apiFetch("/tenants/current", {
        method: "PATCH",
        body: JSON.stringify({
          name,
          industry,
          website_url: websiteUrl || null,
          country,
          description: description || null,
        }),
      });
      await refreshProfile();
      setSavedMsg("Business workspace settings updated.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Workspace Settings</h1>
        <p className="text-sm text-slate-600">Manage your business profile and workspace members.</p>
      </div>

      {savedMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{savedMsg}</div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Business Profile</CardTitle>
            <CardDescription>Tenant ID: <code>{activeTenant?.id}</code></CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <Label>Business Name</Label>
                <Input required value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Industry</Label>
                  <Input value={industry} onChange={(e) => setIndustry(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Country</Label>
                  <Input value={country} onChange={(e) => setCountry(e.target.value)} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Website URL</Label>
                <Input value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Description</Label>
                <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Settings
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-indigo-600" /> Workspace Members
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y">
            {members.map((m) => (
              <div key={m.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <div className="font-semibold text-slate-900">{m.full_name}</div>
                  <div className="text-xs text-slate-500">{m.email}</div>
                </div>
                <Badge variant="outline" className="capitalize">
                  {m.role}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
