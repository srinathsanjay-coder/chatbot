"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";
import { Chatbot, FAQItem } from "@/types/saas";

export default function FAQManagementPage() {
  const { activeTenant } = useAuth();
  const [chatbots, setChatbots] = useState<Chatbot[]>([]);
  const [selectedBotId, setSelectedBotId] = useState("");
  const [faqs, setFaqs] = useState<FAQItem[]>([]);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [category, setCategory] = useState("General");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!activeTenant) return;
    apiFetch<Chatbot[]>("/chatbots").then((bots) => {
      setChatbots(bots);
      if (bots.length > 0 && !selectedBotId) setSelectedBotId(bots[0].id);
    });
  }, [activeTenant, selectedBotId]);

  const loadFaqs = useCallback(async () => {
    if (!selectedBotId) return;
    const rows = await apiFetch<FAQItem[]>(`/chatbots/${selectedBotId}/faqs`);
    setFaqs(rows);
  }, [selectedBotId]);

  useEffect(() => {
    loadFaqs();
  }, [loadFaqs]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBotId || !question.trim() || !answer.trim()) return;
    setBusy(true);
    try {
      await apiFetch(`/chatbots/${selectedBotId}/faqs`, {
        method: "POST",
        body: JSON.stringify({ question, answer, category }),
      });
      setQuestion("");
      setAnswer("");
      await loadFaqs();
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (faq: FAQItem) => {
    await apiFetch(`/chatbots/${selectedBotId}/faqs/${faq.id}`, {
      method: "PATCH",
      body: JSON.stringify({ is_active: !faq.is_active }),
    });
    await loadFaqs();
  };

  const deleteFaq = async (id: string) => {
    await apiFetch(`/chatbots/${selectedBotId}/faqs/${id}`, { method: "DELETE" });
    await loadFaqs();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">FAQ Management</h1>
          <p className="text-sm text-slate-600">Add, edit, or toggle Q&amp;A pairs used by the RAG engine.</p>
        </div>
        <div className="w-64">
          <select
            value={selectedBotId}
            onChange={(e) => setSelectedBotId(e.target.value)}
            className="flex h-10 w-full rounded-lg border border-input bg-white px-3 py-2 text-sm font-medium"
          >
            {chatbots.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add FAQ Entry</CardTitle>
          <CardDescription>FAQs are automatically embedded for semantic retrieval.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Question</Label>
                <Input
                  required
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="How can I reset my billing invoice?"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Input value={category} onChange={(e) => setCategory(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Verified Answer</Label>
              <Textarea
                required
                rows={3}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Provide the exact answer your chatbot should give..."
              />
            </div>
            <Button type="submit" disabled={busy || !selectedBotId}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Save FAQ
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Saved FAQs ({faqs.length})</CardTitle>
        </CardHeader>
        <CardContent className="divide-y">
          {faqs.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No FAQs added for this chatbot yet.</p>
          ) : (
            faqs.map((faq) => (
              <div key={faq.id} className="flex items-start justify-between gap-4 py-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{faq.category}</Badge>
                    <span className="font-semibold text-slate-900">{faq.question}</span>
                  </div>
                  <p className="text-sm text-slate-600">{faq.answer}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <Switch checked={faq.is_active} onCheckedChange={() => toggleActive(faq)} />
                  <Button size="icon" variant="ghost" onClick={() => deleteFaq(faq.id)}>
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
