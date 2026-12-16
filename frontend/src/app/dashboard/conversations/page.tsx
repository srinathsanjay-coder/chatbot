"use client";

import React, { useEffect, useState } from "react";
import { MessageSquare, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";

interface ConversationSummary {
  id: string;
  chatbot_id: string;
  chatbot_name: string;
  visitor_id: string;
  visitor_name?: string | null;
  visitor_email?: string | null;
  channel: string;
  message_count: number;
  answered_count: number;
  unanswered_count: number;
  last_message_at: string;
}

interface ConversationDetail {
  id: string;
  visitor_id: string;
  visitor_name?: string | null;
  visitor_email?: string | null;
  channel: string;
  page_url?: string | null;
  messages: Array<{
    id: string;
    role: string;
    content: string;
    is_answered: boolean;
    response_time_ms?: number | null;
    citations?: Array<{ title: string }>;
    created_at: string;
  }>;
}

export default function ConversationsPage() {
  const { activeTenant } = useAuth();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ConversationDetail | null>(null);

  useEffect(() => {
    if (!activeTenant) return;
    apiFetch<ConversationSummary[]>("/conversations").then((rows) => {
      setConversations(rows);
      if (rows.length > 0) setSelectedId(rows[0].id);
    });
  }, [activeTenant]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    apiFetch<ConversationDetail>(`/conversations/${selectedId}`).then(setDetail).catch(() => null);
  }, [selectedId]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Conversations</h1>
        <p className="text-sm text-slate-600">Monitor live customer transcripts, citations, and unanswered questions.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base">Sessions ({conversations.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-0 divide-y max-h-[600px] overflow-y-auto">
            {conversations.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No conversations recorded yet.</div>
            ) : (
              conversations.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full text-left p-4 transition-colors hover:bg-slate-50 ${
                    selectedId === c.id ? "bg-indigo-50/70" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {c.visitor_name || c.visitor_email || c.visitor_id}
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      {c.channel}
                    </Badge>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                    <span>{c.chatbot_name}</span>
                    <span>{c.message_count} msgs</span>
                  </div>
                  {c.unanswered_count > 0 && (
                    <div className="mt-1.5">
                      <Badge variant="warning" className="text-[10px]">
                        {c.unanswered_count} unanswered
                      </Badge>
                    </div>
                  )}
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="border-b">
            <CardTitle className="text-base flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-indigo-600" />
              Conversation Transcript
            </CardTitle>
            {detail && (
              <CardDescription className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1">
                  <User className="h-3 w-3" /> {detail.visitor_email || detail.visitor_id}
                </span>
                {detail.page_url && <span>Page: {detail.page_url}</span>}
              </CardDescription>
            )}
          </CardHeader>
          <CardContent className="p-5 space-y-4 max-h-[540px] overflow-y-auto bg-slate-50">
            {!detail ? (
              <div className="py-16 text-center text-sm text-slate-500">
                Select a conversation on the left to inspect its transcript.
              </div>
            ) : (
              detail.messages.map((m) => (
                <div key={m.id} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                  <div
                    className={`max-w-[82%] rounded-2xl p-3.5 text-sm shadow-sm ${
                      m.role === "user"
                        ? "bg-indigo-600 text-white"
                        : "border bg-white text-slate-800"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{m.content}</p>
                    {m.role === "assistant" && (
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <Badge variant={m.is_answered ? "success" : "warning"}>
                          {m.is_answered ? "Answered" : "Unanswered Fallback"}
                        </Badge>
                        {m.response_time_ms !== null && m.response_time_ms !== undefined && (
                          <span>{m.response_time_ms} ms</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
