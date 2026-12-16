"use client";

import React, { useEffect, useState } from "react";
import { FlaskConical, Loader2, RefreshCw, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";
import { Chatbot } from "@/types/saas";

interface TestMessage {
  role: "user" | "assistant";
  content: string;
  is_answered?: boolean;
  confidence_score?: number;
  response_time_ms?: number;
  citations?: Array<{ title: string; source_type: string; score: number }>;
}

export default function TestChatbotPage() {
  const { activeTenant } = useAuth();
  const [chatbots, setChatbots] = useState<Chatbot[]>([]);
  const [selectedBotId, setSelectedBotId] = useState("");
  const [messages, setMessages] = useState<TestMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeTenant) return;
    apiFetch<Chatbot[]>("/chatbots").then((bots) => {
      setChatbots(bots);
      if (bots.length > 0) {
        const params = new URLSearchParams(window.location.search);
        const qBot = params.get("bot");
        const initial = bots.find((b) => b.id === qBot) || bots[0];
        setSelectedBotId(initial.id);
      }
    });
  }, [activeTenant]);

  const activeBot = chatbots.find((b) => b.id === selectedBotId);

  const resetChat = () => {
    setMessages([]);
    setConversationId(null);
    setError(null);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBotId || !input.trim()) return;
    const text = input.trim();
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: text }]);
    setSending(true);
    setError(null);

    try {
      const res = await apiFetch<{
        conversation_id: string;
        answer: string;
        is_answered: boolean;
        confidence_score: number;
        response_time_ms: number;
        citations: Array<{ title: string; source_type: string; score: number }>;
      }>(`/chatbots/${selectedBotId}/test`, {
        method: "POST",
        body: JSON.stringify({ message: text, conversation_id: conversationId }),
      });
      setConversationId(res.conversation_id);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.answer,
          is_answered: res.is_answered,
          confidence_score: res.confidence_score,
          response_time_ms: res.response_time_ms,
          citations: res.citations,
        },
      ]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to query chatbot.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Test Chatbot</h1>
          <p className="text-sm text-slate-600">
            Verify RAG retrieval, citations, fallback handling, and response speed before deploying.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={selectedBotId}
            onChange={(e) => {
              setSelectedBotId(e.target.value);
              resetChat();
            }}
            className="flex h-10 w-60 rounded-lg border border-input bg-white px-3 py-2 text-sm font-medium"
          >
            {chatbots.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <Button variant="outline" onClick={resetChat}>
            <RefreshCw className="h-4 w-4" /> New Session
          </Button>
        </div>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <Card className="mx-auto max-w-4xl">
        <CardHeader className="border-b">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-indigo-600" />
            <CardTitle className="text-base">{activeBot?.settings?.bot_name || activeBot?.name || "Sandbox"}</CardTitle>
          </div>
          <CardDescription>
            Test queries run directly against your isolated tenant knowledge base and LLM engine.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="h-[430px] overflow-y-auto bg-slate-50 p-5 space-y-4">
            <div className="max-w-[78%] rounded-2xl rounded-bl-sm border bg-white p-3.5 text-sm text-slate-800 shadow-sm">
              {activeBot?.settings?.welcome_message || "Hello! How can I help you today?"}
            </div>

            {messages.map((m, idx) => (
              <div key={idx} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div
                  className={`max-w-[80%] rounded-2xl p-3.5 text-sm shadow-sm ${
                    m.role === "user"
                      ? "rounded-br-sm bg-indigo-600 text-white"
                      : "rounded-bl-sm border bg-white text-slate-800"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.content}</p>
                  {m.role === "assistant" && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t pt-2 text-[11px] text-slate-500">
                      <Badge variant={m.is_answered ? "success" : "warning"}>
                        {m.is_answered ? "Grounded Answer" : "Fallback / Unanswered"}
                      </Badge>
                      {typeof m.confidence_score === "number" && (
                        <span>Confidence: {Math.round(m.confidence_score * 100)}%</span>
                      )}
                      {typeof m.response_time_ms === "number" && <span>{m.response_time_ms} ms</span>}
                      {m.citations && m.citations.length > 0 && (
                        <span className="text-indigo-600">
                          Sources: {m.citations.map((c) => c.title).join(", ")}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleSend} className="flex gap-2 border-t bg-white p-4">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question to test your chatbot..."
              disabled={sending || !selectedBotId}
            />
            <Button type="submit" disabled={sending || !selectedBotId}>
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
