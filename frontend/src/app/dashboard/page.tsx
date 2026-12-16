"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bot,
  CheckCircle2,
  Clock,
  HelpCircle,
  MessageSquare,
  Plus,
  Rocket,
  Sparkles,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";
import { Chatbot } from "@/types/saas";

interface AnalyticsOverview {
  total_chatbots: number;
  published_chatbots: number;
  knowledge_sources: number;
  total_conversations: number;
  unique_visitors: number;
  total_messages: number;
  answered_questions: number;
  unanswered_questions: number;
  avg_response_time_ms: number;
  customer_satisfaction_percent: number;
  daily_activity: Array<{
    date: string;
    conversations: number;
    messages: number;
    answered: number;
    unanswered: number;
  }>;
}

export default function DashboardOverviewPage() {
  const { activeTenant } = useAuth();
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [chatbots, setChatbots] = useState<Chatbot[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeTenant) return;
    let active = true;
    setLoading(true);
    Promise.all([
      apiFetch<AnalyticsOverview>("/analytics/overview"),
      apiFetch<Chatbot[]>("/chatbots"),
    ])
      .then(([an, bots]) => {
        if (!active) return;
        setAnalytics(an);
        setChatbots(bots);
      })
      .catch(() => null)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeTenant]);

  const kpis = [
    {
      label: "Total Chatbots",
      value: analytics?.total_chatbots ?? 0,
      sub: `${analytics?.published_chatbots ?? 0} published`,
      icon: Bot,
    },
    {
      label: "Total Conversations",
      value: analytics?.total_conversations ?? 0,
      sub: `${analytics?.unique_visitors ?? 0} unique visitors`,
      icon: MessageSquare,
    },
    {
      label: "Answered Questions",
      value: analytics?.answered_questions ?? 0,
      sub: `${analytics?.unanswered_questions ?? 0} unanswered`,
      icon: CheckCircle2,
    },
    {
      label: "Avg Response Time",
      value: `${analytics?.avg_response_time_ms ?? 0} ms`,
      sub: `${analytics?.customer_satisfaction_percent ?? 0}% CSAT`,
      icon: Clock,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Workspace Overview</h1>
          <p className="text-sm text-slate-600">
            Real-time chatbot performance, knowledge usage, and conversation metrics for {activeTenant?.name}.
          </p>
        </div>
        <Button asChild>
          <Link href="/dashboard/chatbots/new">
            <Plus className="h-4 w-4" />+ CREATE NEW AI CHATBOT
          </Link>
        </Button>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Card key={k.label}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-xs font-medium uppercase tracking-wider">
                  {k.label}
                </CardDescription>
                <Icon className="h-4 w-4 text-indigo-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-slate-900">{loading ? "..." : k.value}</div>
                <p className="mt-1 text-xs text-slate-500">{k.sub}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Activity Chart & Quick Actions */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Daily Message &amp; Conversation Activity</CardTitle>
            <CardDescription>Last 30 days across all your AI chatbots</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics?.daily_activity || []}>
                <defs>
                  <linearGradient id="msgGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v) => String(v).slice(5)} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="messages"
                  stroke="#4f46e5"
                  fill="url(#msgGrad)"
                  strokeWidth={2}
                  name="Messages"
                />
                <Area
                  type="monotone"
                  dataKey="conversations"
                  stroke="#10b981"
                  fill="transparent"
                  strokeWidth={2}
                  name="Conversations"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Common setup &amp; management tasks</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <Button variant="outline" className="w-full justify-start" asChild>
              <Link href="/dashboard/chatbots/new">
                <Sparkles className="h-4 w-4 text-indigo-600" /> Guided 9-Step Chatbot Wizard
              </Link>
            </Button>
            <Button variant="outline" className="w-full justify-start" asChild>
              <Link href="/dashboard/knowledge">
                <Users className="h-4 w-4 text-indigo-600" /> Upload Documents or Crawl URL
              </Link>
            </Button>
            <Button variant="outline" className="w-full justify-start" asChild>
              <Link href="/dashboard/faqs">
                <HelpCircle className="h-4 w-4 text-indigo-600" /> Manage FAQ Knowledge
              </Link>
            </Button>
            <Button variant="outline" className="w-full justify-start" asChild>
              <Link href="/dashboard/deploy">
                <Rocket className="h-4 w-4 text-indigo-600" /> Get Website Embed Code
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Chatbots list */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Your AI Chatbots</CardTitle>
            <CardDescription>Manage, train, test, and deploy your assistants</CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard/chatbots">View All</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {chatbots.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center">
              <Bot className="mx-auto h-10 w-10 text-slate-300" />
              <h3 className="mt-3 text-base font-semibold text-slate-900">No chatbots created yet</h3>
              <p className="mt-1 text-sm text-slate-500">
                Launch the guided wizard to train and publish your first AI assistant.
              </p>
              <Button className="mt-4" asChild>
                <Link href="/dashboard/chatbots/new">+ CREATE NEW AI CHATBOT</Link>
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {chatbots.slice(0, 6).map((bot) => (
                <div key={bot.id} className="rounded-xl border p-4 space-y-3 bg-white">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-semibold text-slate-900">{bot.name}</h4>
                      <p className="text-xs text-slate-500">{bot.purpose}</p>
                    </div>
                    <Badge variant={bot.status === "published" ? "success" : "secondary"}>{bot.status}</Badge>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-slate-600">
                    <span>{bot.total_conversations} conversations</span>
                    <span>{bot.total_messages} messages</span>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <Button size="sm" variant="outline" asChild className="flex-1">
                      <Link href={`/dashboard/test?bot=${bot.id}`}>Test</Link>
                    </Button>
                    <Button size="sm" asChild className="flex-1">
                      <Link href={`/dashboard/deploy?bot=${bot.id}`}>Deploy</Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
