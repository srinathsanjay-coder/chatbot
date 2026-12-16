"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  HelpCircle,
  MessageSquare,
  Smile,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";
import { Chatbot } from "@/types/saas";

interface AnalyticsData {
  total_conversations: number;
  unique_visitors: number;
  total_messages: number;
  answered_questions: number;
  unanswered_questions: number;
  avg_response_time_ms: number;
  customer_satisfaction_percent: number;
  feedback_count: number;
  daily_activity: Array<{
    date: string;
    conversations: number;
    messages: number;
    answered: number;
    unanswered: number;
  }>;
  monthly_activity: Array<{
    month: string;
    conversations: number;
    messages: number;
  }>;
  recent_unanswered: Array<{
    message_id: string;
    chatbot_id: string;
    question: string;
    asked_at: string;
  }>;
}

export default function AnalyticsPage() {
  const { activeTenant } = useAuth();
  const [chatbots, setChatbots] = useState<Chatbot[]>([]);
  const [selectedBotId, setSelectedBotId] = useState("");
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    if (!activeTenant) return;
    apiFetch<Chatbot[]>("/chatbots").then(setChatbots).catch(() => null);
  }, [activeTenant]);

  useEffect(() => {
    if (!activeTenant) return;
    const qs = selectedBotId ? `?chatbot_id=${selectedBotId}` : "";
    apiFetch<AnalyticsData>(`/analytics/overview${qs}`).then(setData).catch(() => null);
  }, [activeTenant, selectedBotId]);

  const metrics = [
    { label: "Total Conversations", value: data?.total_conversations ?? 0, icon: MessageSquare },
    { label: "Unique Visitors", value: data?.unique_visitors ?? 0, icon: Users },
    { label: "Total Messages", value: data?.total_messages ?? 0, icon: MessageSquare },
    { label: "Answered Questions", value: data?.answered_questions ?? 0, icon: CheckCircle2 },
    { label: "Unanswered Questions", value: data?.unanswered_questions ?? 0, icon: HelpCircle },
    { label: "Avg Response Time", value: `${data?.avg_response_time_ms ?? 0} ms`, icon: Clock },
    {
      label: "Customer Satisfaction",
      value: `${data?.customer_satisfaction_percent ?? 0}%`,
      sub: `${data?.feedback_count ?? 0} ratings`,
      icon: Smile,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Analytics &amp; Reports</h1>
          <p className="text-sm text-slate-600">Comprehensive engagement, RAG accuracy, and customer satisfaction metrics.</p>
        </div>
        <select
          value={selectedBotId}
          onChange={(e) => setSelectedBotId(e.target.value)}
          className="flex h-10 w-64 rounded-lg border border-input bg-white px-3 py-2 text-sm font-medium"
        >
          <option value="">All Chatbots</option>
          {chatbots.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <Card key={m.label}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-xs font-medium uppercase">{m.label}</CardDescription>
                <Icon className="h-4 w-4 text-indigo-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-slate-900">{m.value}</div>
                {m.sub && <p className="text-xs text-slate-500 mt-0.5">{m.sub}</p>}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Daily Activity (Answered vs Unanswered)</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.daily_activity || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v) => String(v).slice(5)} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="answered" fill="#10b981" name="Answered" radius={[4, 4, 0, 0]} />
                <Bar dataKey="unanswered" fill="#f59e0b" name="Unanswered" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Monthly Conversation &amp; Message Trend</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.monthly_activity || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="conversations" stroke="#4f46e5" strokeWidth={2} name="Conversations" />
                <Line type="monotone" dataKey="messages" stroke="#8b5cf6" strokeWidth={2} name="Messages" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Unanswered Questions Inbox */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Unanswered Questions</CardTitle>
          <CardDescription>
            Questions where your chatbot triggered the fallback message — add these to your FAQs or knowledge base.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y">
          {!data?.recent_unanswered.length ? (
            <p className="py-6 text-center text-sm text-slate-500">No unanswered questions recorded yet.</p>
          ) : (
            data.recent_unanswered.map((u) => (
              <div key={u.message_id} className="flex items-center justify-between gap-4 py-3 text-sm">
                <span className="font-medium text-slate-800">{u.question}</span>
                <Badge variant="warning">Needs Knowledge</Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
