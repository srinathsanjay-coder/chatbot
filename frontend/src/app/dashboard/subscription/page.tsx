"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, CreditCard, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";
import { PlanItem } from "@/types/saas";

interface SubscriptionOverview {
  subscription: {
    status: string;
    billing_cycle: string;
    current_period_end: string;
  };
  plan: PlanItem;
  usage: {
    chatbots_used: number;
    sources_used: number;
    ai_requests_this_month: number;
  };
}

interface PaymentRow {
  id: string;
  invoice_number: string;
  amount_usd: number;
  status: string;
  created_at: string;
}

export default function SubscriptionPage() {
  const { activeTenant } = useAuth();
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [subData, setSubData] = useState<SubscriptionOverview | null>(null);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!activeTenant) return;
    const [p, s, pay] = await Promise.all([
      apiFetch<PlanItem[]>("/billing/plans"),
      apiFetch<SubscriptionOverview>("/billing/subscription"),
      apiFetch<PaymentRow[]>("/billing/payments"),
    ]);
    setPlans(p);
    setSubData(s);
    setPayments(pay);
  }, [activeTenant]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUpgrade = async (planCode: string) => {
    setBusyCode(planCode);
    setNotice(null);
    try {
      await apiFetch("/billing/upgrade", {
        method: "POST",
        body: JSON.stringify({ plan_code: planCode, billing_cycle: billingCycle }),
      });
      setNotice(`Subscription updated to ${planCode.toUpperCase()} (${billingCycle}).`);
      await load();
    } finally {
      setBusyCode(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Subscription &amp; Billing</h1>
          <p className="text-sm text-slate-600">Monitor monthly quotas, upgrade plans, and view payment invoices.</p>
        </div>

        <div className="inline-flex rounded-lg border bg-white p-1 text-xs font-medium">
          <button
            className={`rounded-md px-3 py-1.5 ${billingCycle === "monthly" ? "bg-indigo-600 text-white" : "text-slate-600"}`}
            onClick={() => setBillingCycle("monthly")}
          >
            Monthly
          </button>
          <button
            className={`rounded-md px-3 py-1.5 ${billingCycle === "yearly" ? "bg-indigo-600 text-white" : "text-slate-600"}`}
            onClick={() => setBillingCycle("yearly")}
          >
            Yearly (Save 17%)
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>
      )}

      {subData && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Current Plan: {subData.plan.name}</CardTitle>
              <CardDescription>
                Status: <strong className="uppercase">{subData.subscription.status}</strong> &bull; Cycle:{" "}
                {subData.subscription.billing_cycle}
              </CardDescription>
            </div>
            <Badge variant="success">Active</Badge>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3 text-sm">
            <div className="rounded-lg border bg-slate-50 p-4">
              <div className="text-xs text-slate-500">Chatbots Used</div>
              <div className="mt-1 text-xl font-bold">
                {subData.usage.chatbots_used} / {subData.plan.max_chatbots}
              </div>
            </div>
            <div className="rounded-lg border bg-slate-50 p-4">
              <div className="text-xs text-slate-500">Knowledge Sources</div>
              <div className="mt-1 text-xl font-bold">
                {subData.usage.sources_used} / {subData.plan.max_knowledge_sources}
              </div>
            </div>
            <div className="rounded-lg border bg-slate-50 p-4">
              <div className="text-xs text-slate-500">AI Requests (This Month)</div>
              <div className="mt-1 text-xl font-bold">
                {subData.usage.ai_requests_this_month} / {subData.plan.max_messages_per_month}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {plans.map((p) => {
          const isCurrent = subData?.plan.code === p.code;
          const price = billingCycle === "yearly" ? p.price_yearly_usd : p.price_monthly_usd;
          return (
            <Card key={p.id} className={isCurrent ? "border-indigo-600 ring-1 ring-indigo-600" : ""}>
              <CardHeader>
                <CardTitle className="text-base">{p.name}</CardTitle>
                <CardDescription className="text-xs">{p.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-3xl font-bold">
                  {formatCurrency(price)}
                  <span className="text-xs font-normal text-slate-500">
                    /{billingCycle === "yearly" ? "yr" : "mo"}
                  </span>
                </div>
                <ul className="space-y-2 text-xs text-slate-600">
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-emerald-600" /> {p.max_chatbots} Chatbots
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-emerald-600" /> {p.max_messages_per_month.toLocaleString()} msgs/mo
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-emerald-600" /> {p.max_knowledge_sources} knowledge sources
                  </li>
                </ul>
                <Button
                  className="w-full"
                  variant={isCurrent ? "secondary" : "default"}
                  disabled={isCurrent || busyCode === p.code}
                  onClick={() => handleUpgrade(p.code)}
                >
                  {busyCode === p.code && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isCurrent ? "Current Plan" : `Switch to ${p.name}`}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CreditCard className="h-4 w-4 text-indigo-600" /> Billing &amp; Invoices
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y">
          {payments.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No invoices recorded yet.</p>
          ) : (
            payments.map((pay) => (
              <div key={pay.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <span className="font-semibold">{pay.invoice_number}</span>
                  <span className="ml-3 text-xs text-slate-500">
                    {new Date(pay.created_at).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold">{formatCurrency(pay.amount_usd)}</span>
                  <Badge variant="success">{pay.status}</Badge>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
