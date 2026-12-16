"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Loader2, Send, ThumbsDown, ThumbsUp } from "lucide-react";
import { API_BASE_URL } from "@/lib/api";

interface WidgetConfig {
  chatbot_id: string;
  bot_name: string;
  welcome_message: string;
  primary_color: string;
  secondary_color: string;
  text_color: string;
  lead_capture_enabled: boolean;
  show_citations: boolean;
}

interface ChatMsg {
  id?: string;
  role: "user" | "assistant";
  content: string;
  citations?: Array<{ title: string }>;
  rated?: number;
}

export default function PublicChatWidgetPage() {
  const params = useParams<{ chatbotId: string }>();
  const chatbotId = params?.chatbotId || "";

  const [config, setConfig] = useState<WidgetConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [visitorId] = useState(() => `v_${Math.random().toString(36).slice(2, 12)}`);
  const [visitorName, setVisitorName] = useState("");
  const [visitorEmail, setVisitorEmail] = useState("");
  const [leadSubmitted, setLeadSubmitted] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!chatbotId) return;
    fetch(`${API_BASE_URL}/api/v1/public/widget/${chatbotId}/config`)
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.detail || "Chatbot unavailable.");
        }
        return res.json();
      })
      .then((cfg: WidgetConfig) => {
        setConfig(cfg);
        setMessages([{ role: "assistant", content: cfg.welcome_message }]);
      })
      .catch((err: Error) => setError(err.message));
  }, [chatbotId]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const text = input.trim();
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: text }]);
    setSending(true);
    setError(null);

    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/public/chat/${chatbotId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          conversation_id: conversationId,
          visitor_id: visitorId,
          visitor_name: visitorName || undefined,
          visitor_email: visitorEmail || undefined,
          page_url: typeof window !== "undefined" ? window.location.href : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Unable to get response.");
      }
      setConversationId(data.conversation_id);
      setMessages((prev) => [
        ...prev,
        {
          id: data.message_id,
          role: "assistant",
          content: data.answer,
          citations: data.citations || [],
        },
      ]);
    } catch (err: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: err instanceof Error ? err.message : "Something went wrong. Please try again.",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const rateMessage = async (msgIndex: number, messageId: string | undefined, rating: number) => {
    if (!conversationId || !messageId) return;
    await fetch(`${API_BASE_URL}/api/v1/public/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chatbot_id: chatbotId,
        conversation_id: conversationId,
        message_id: messageId,
        rating,
      }),
    }).catch(() => null);
    setMessages((prev) => prev.map((m, idx) => (idx === msgIndex ? { ...m, rated: rating } : m)));
  };

  if (error && !config) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 p-6 text-center text-sm text-slate-600">
        {error}
      </div>
    );
  }

  if (!config) {
    return (
      <div className="flex h-screen items-center justify-center bg-white">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
      </div>
    );
  }

  const needsLead = config.lead_capture_enabled && !leadSubmitted;

  return (
    <div className="flex h-screen flex-col bg-white">
      <div
        className="flex items-center justify-between px-4 py-3.5 text-white shadow-sm"
        style={{ backgroundColor: config.primary_color }}
      >
        <div>
          <div className="text-sm font-semibold">{config.bot_name}</div>
          <div className="text-[11px] opacity-85">AI Support Assistant</div>
        </div>
        <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
      </div>

      {needsLead ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setLeadSubmitted(true);
          }}
          className="flex flex-1 flex-col justify-center gap-3 p-6"
        >
          <h2 className="text-base font-semibold text-slate-900">Before we start</h2>
          <p className="text-xs text-slate-500">Share your details so our team can follow up if needed.</p>
          <input
            required
            placeholder="Your name"
            value={visitorName}
            onChange={(e) => setVisitorName(e.target.value)}
            className="h-10 rounded-lg border px-3 text-sm"
          />
          <input
            type="email"
            required
            placeholder="Your email"
            value={visitorEmail}
            onChange={(e) => setVisitorEmail(e.target.value)}
            className="h-10 rounded-lg border px-3 text-sm"
          />
          <button
            type="submit"
            className="h-10 rounded-lg text-sm font-semibold text-white"
            style={{ backgroundColor: config.primary_color }}
          >
            Start Chat
          </button>
        </form>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto bg-slate-50 p-4 space-y-3">
            {messages.map((m, idx) => (
              <div key={idx} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm ${
                    m.role === "user" ? "text-white rounded-br-sm" : "bg-white border text-slate-800 rounded-bl-sm"
                  }`}
                  style={m.role === "user" ? { backgroundColor: config.primary_color } : undefined}
                >
                  <p className="whitespace-pre-wrap">{m.content}</p>
                  {m.citations && m.citations.length > 0 && (
                    <div className="mt-1.5 text-[11px] text-indigo-600">
                      Sources: {m.citations.map((c) => c.title).join(", ")}
                    </div>
                  )}
                  {m.role === "assistant" && m.id && (
                    <div className="mt-1.5 flex items-center gap-2 text-slate-400">
                      <button
                        type="button"
                        onClick={() => rateMessage(idx, m.id, 5)}
                        className={`hover:text-emerald-600 ${m.rated === 5 ? "text-emerald-600" : ""}`}
                        aria-label="Helpful"
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => rateMessage(idx, m.id, 1)}
                        className={`hover:text-red-500 ${m.rated === 1 ? "text-red-500" : ""}`}
                        aria-label="Not helpful"
                      >
                        <ThumbsDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking...
              </div>
            )}
          </div>

          <form onSubmit={sendMessage} className="flex items-center gap-2 border-t bg-white p-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your message..."
              className="h-10 flex-1 rounded-lg border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              disabled={sending}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-white disabled:opacity-50"
              style={{ backgroundColor: config.primary_color }}
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </>
      )}
    </div>
  );
}
