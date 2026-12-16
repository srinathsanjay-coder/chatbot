"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Bot,
  Building2,
  DollarSign,
  Loader2,
  MessageSquare,
  ShieldAlert,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BrandLogo } from "@/components/BrandLogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";

interface AdminOverview {
  total_users: number;
  total_businesses: number;
  total_chatbots: number;
  active_chatbots: number;
  total_conversations: number;
  total_ai_requests: number;
  revenue_usd: number;
  ai_expenditure_usd: number;
  monthly_financials: Array<{ month: string; revenue: number; ai_cost: number; requests: number }>;
}

interface AdminTenantRow {
  id: string;
  name: string;
  industry: string;
  status: string;
  member_count: number;
  chatbot_count: number;
  plan_code: string;
  plan_name: string;
}

interface AdminUserRow {
  id: string;
  email: string;
  full_name: string;
  auth_provider: string;
  is_super_admin: boolean;
  is_active: boolean;
}

interface AdminChatbotRow {
  id: string;
  name: string;
  tenant_name: string;
  status: string;
  total_conversations: number;
  total_messages: number;
}

interface AuditRow {
  id: string;
  action: string;
  resource_type: string;
  resource_id?: string | null;
  ip_address?: string | null;
  created_at: string;
}

export default function SuperAdminPage() {
  const router = useRouter();
  const { profile, loading } = useAuth();
  const [tab, setTab] = useState<"businesses" | "users" | "chatbots" | "audit" | "settings">("businesses");
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [tenants, setTenants] = useState<AdminTenantRow[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [chatbots, setChatbots] = useState<AdminChatbotRow[]>([]);
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [sysSettings, setSysSettings] = useState<Record<string, unknown> | null>(null);

  const loadAll = useCallback(async () => {
    const [ov, t, u, b, l, s] = await Promise.all([
      apiFetch<AdminOverview>("/admin/overview", { tenantId: null }),
      apiFetch<AdminTenantRow[]>("/admin/tenants", { tenantId: null }),
      apiFetch<AdminUserRow[]>("/admin/users", { tenantId: null }),
      apiFetch<AdminChatbotRow[]>("/admin/chatbots", { tenantId: null }),
      apiFetch<AuditRow[]>("/admin/audit-logs", { tenantId: null }),
      apiFetch<Record<string, unknown>>("/admin/settings", { tenantId: null }),
    ]);
    setOverview(ov);
    setTenants(t);
    setUsers(u);
    setChatbots(b);
    setLogs(l);
    setSysSettings(s);
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!profile) {
      router.replace("/login");
      return;
    }
    if (!profile.is_super_admin) {
      router.replace("/dashboard");
      return;
    }
    loadAll().catch(() => null);
  }, [loading, profile, router, loadAll]);

  const toggleTenantStatus = async (t: AdminTenantRow) => {
    const next = t.status === "active" ? "suspended" : "active";
    await apiFetch(`/admin/tenants/${t.id}/status`, {
      method: "PATCH",
      tenantId: null,
      body: JSON.stringify({ status: next }),
    });
    await loadAll();
  };

  const overridePlan = async (tenantId: string, planCode: string) => {
    await apiFetch(`/admin/tenants/${tenantId}/plan`, {
      method: "POST",
      tenantId: null,
      body: JSON.stringify({ plan_code: planCode }),
    });
    await loadAll();
  };

  const toggleUserStatus = async (u: AdminUserRow) => {
    await apiFetch(`/admin/users/${u.id}/status`, {
      method: "PATCH",
      tenantId: null,
      body: JSON.stringify({ is_active: !u.is_active }),
    });
    await loadAll();
  };

  if (loading || !profile?.is_super_admin) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  const kpis = [
    { label: "Total Users", value: overview?.total_users ?? 0, icon: Users },
    { label: "Total Businesses", value: overview?.total_businesses ?? 0, icon: Building2 },
    {
      label: "Total / Active Chatbots",
      value: `${overview?.total_chatbots ?? 0} / ${overview?.active_chatbots ?? 0}`,
      icon: Bot,
    },
    { label: "Total Conversations", value: overview?.total_conversations ?? 0, icon: MessageSquare },
    { label: "Total AI Requests", value: overview?.total_ai_requests ?? 0, icon: Activity },
    { label: "Platform Revenue", value: formatCurrency(overview?.revenue_usd ?? 0), icon: DollarSign },
    { label: "AI Expenditure", value: `$${(overview?.ai_expenditure_usd ?? 0).toFixed(4)}`, icon: DollarSign },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b bg-slate-950 text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <BrandLogo href="/admin" light />
            <Badge className="bg-amber-500 text-slate-950">
              <ShieldAlert className="mr-1 h-3 w-3" /> Super Admin
            </Badge>
          </div>
          <Button variant="secondary" size="sm" asChild>
            <Link href="/dashboard">
              <ArrowLeft className="h-4 w-4" /> Customer Dashboard
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              <Card key={k.label}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardDescription className="text-xs font-medium uppercase">{k.label}</CardDescription>
                  <Icon className="h-4 w-4 text-indigo-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{k.value}</div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Monthly Revenue vs AI Expenditure</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview?.monthly_financials || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="revenue" fill="#10b981" name="Revenue ($)" />
                <Bar dataKey="ai_cost" fill="#f59e0b" name="AI Cost ($)" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <div className="flex flex-wrap gap-2">
          {[
            { id: "businesses", label: "Customers & Subscriptions" },
            { id: "users", label: "Users" },
            { id: "chatbots", label: "All Chatbots" },
            { id: "audit", label: "Audit Logs" },
            { id: "settings", label: "System Settings" },
          ].map((t) => (
            <Button
              key={t.id}
              variant={tab === t.id ? "default" : "outline"}
              size="sm"
              onClick={() => setTab(t.id as typeof tab)}
            >
              {t.label}
            </Button>
          ))}
        </div>

        {tab === "businesses" && (
          <Card>
            <CardHeader>
              <CardTitle>Customer Workspaces ({tenants.length})</CardTitle>
            </CardHeader>
            <CardContent className="divide-y">
              {tenants.map((t) => (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-4 py-3 text-sm">
                  <div>
                    <div className="font-semibold text-slate-900">{t.name}</div>
                    <div className="text-xs text-slate-500">
                      {t.industry} &bull; {t.member_count} members &bull; {t.chatbot_count} chatbots
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={t.plan_code}
                      onChange={(e) => overridePlan(t.id, e.target.value)}
                      className="h-8 rounded border bg-white px-2 text-xs"
                    >
                      <option value="free">Starter Free</option>
                      <option value="starter">Growth Starter</option>
                      <option value="pro">Business Pro</option>
                      <option value="enterprise">Enterprise Scale</option>
                    </select>
                    <Badge variant={t.status === "active" ? "success" : "destructive"}>{t.status}</Badge>
                    <Button size="sm" variant="outline" onClick={() => toggleTenantStatus(t)}>
                      {t.status === "active" ? "Suspend" : "Activate"}
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {tab === "users" && (
          <Card>
            <CardHeader>
              <CardTitle>Registered Users ({users.length})</CardTitle>
            </CardHeader>
            <CardContent className="divide-y">
              {users.map((u) => (
                <div key={u.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {u.full_name}{" "}
                      {u.is_super_admin && <Badge variant="warning">Super Admin</Badge>}
                    </div>
                    <div className="text-xs text-slate-500">
                      {u.email} &bull; Provider: {u.auth_provider}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={u.is_active ? "success" : "destructive"}>
                      {u.is_active ? "Active" : "Suspended"}
                    </Badge>
                    {!u.is_super_admin && (
                      <Button size="sm" variant="outline" onClick={() => toggleUserStatus(u)}>
                        {u.is_active ? "Suspend" : "Activate"}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {tab === "chatbots" && (
          <Card>
            <CardHeader>
              <CardTitle>All Platform Chatbots ({chatbots.length})</CardTitle>
            </CardHeader>
            <CardContent className="divide-y">
              {chatbots.map((b) => (
                <div key={b.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <div className="font-semibold text-slate-900">{b.name}</div>
                    <div className="text-xs text-slate-500">Workspace: {b.tenant_name}</div>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span>{b.total_conversations} convs</span>
                    <span>{b.total_messages} msgs</span>
                    <Badge variant={b.status === "published" ? "success" : "secondary"}>{b.status}</Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {tab === "audit" && (
          <Card>
            <CardHeader>
              <CardTitle>Security &amp; Activity Audit Logs</CardTitle>
            </CardHeader>
            <CardContent className="divide-y">
              {logs.map((l) => (
                <div key={l.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <span className="font-semibold text-slate-900">{l.action}</span> &bull;{" "}
                    <span className="text-slate-600">{l.resource_type}</span>
                    {l.ip_address ? ` • IP ${l.ip_address}` : ""}
                  </div>
                  <span className="text-slate-400">{new Date(l.created_at).toLocaleString()}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {tab === "settings" && sysSettings && (
          <Card>
            <CardHeader>
              <CardTitle>Runtime Platform Settings</CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="rounded-lg bg-slate-950 p-4 text-xs text-slate-100">
                {JSON.stringify(sysSettings, null, 2)}
              </pre>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
