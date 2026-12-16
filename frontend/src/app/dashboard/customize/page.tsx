"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";
import { Chatbot, ChatbotSettings } from "@/types/saas";

export default function CustomizeChatbotPage() {
  const { activeTenant } = useAuth();
  const [chatbots, setChatbots] = useState<Chatbot[]>([]);
  const [selectedBotId, setSelectedBotId] = useState("");
  const [form, setForm] = useState<Partial<ChatbotSettings>>({});
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!activeTenant) return;
    apiFetch<Chatbot[]>("/chatbots").then((bots) => {
      setChatbots(bots);
      if (bots.length > 0) {
        const params = new URLSearchParams(window.location.search);
        const qBot = params.get("bot");
        const initial = bots.find((b) => b.id === qBot) || bots[0];
        setSelectedBotId(initial.id);
        if (initial.settings) setForm(initial.settings);
      }
    });
  }, [activeTenant]);

  const handleSelectBot = (id: string) => {
    setSelectedBotId(id);
    const found = chatbots.find((b) => b.id === id);
    if (found?.settings) setForm(found.settings);
    setSavedMsg(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBotId) return;
    setSaving(true);
    setSavedMsg(null);
    try {
      const updated = await apiFetch<Chatbot>(`/chatbots/${selectedBotId}/settings`, {
        method: "PUT",
        body: JSON.stringify(form),
      });
      setChatbots((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      setSavedMsg("Chatbot appearance & AI settings saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Chatbot Customization</h1>
          <p className="text-sm text-slate-600">Tailor branding, personality, grounding rules, and widget appearance.</p>
        </div>
        <div className="w-64">
          <select
            value={selectedBotId}
            onChange={(e) => handleSelectBot(e.target.value)}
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

      {savedMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{savedMsg}</div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={handleSave} className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Appearance &amp; Messaging</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Bot Display Name</Label>
                  <Input
                    value={form.bot_name || ""}
                    onChange={(e) => setForm({ ...form, bot_name: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Launcher Text</Label>
                  <Input
                    value={form.launcher_text || ""}
                    onChange={(e) => setForm({ ...form, launcher_text: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Primary Brand Color</Label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={form.primary_color || "#4f46e5"}
                      onChange={(e) => setForm({ ...form, primary_color: e.target.value })}
                      className="h-10 w-12 rounded border p-1 cursor-pointer"
                    />
                    <Input
                      value={form.primary_color || "#4f46e5"}
                      onChange={(e) => setForm({ ...form, primary_color: e.target.value })}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Widget Position</Label>
                  <select
                    value={form.position || "bottom-right"}
                    onChange={(e) => setForm({ ...form, position: e.target.value })}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="bottom-right">Bottom Right</option>
                    <option value="bottom-left">Bottom Left</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Welcome Message</Label>
                <Input
                  value={form.welcome_message || ""}
                  onChange={(e) => setForm({ ...form, welcome_message: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Fallback Message (when answer is unavailable)</Label>
                <Textarea
                  rows={2}
                  value={form.fallback_message || ""}
                  onChange={(e) => setForm({ ...form, fallback_message: e.target.value })}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>AI Behavior &amp; RAG Tuning</CardTitle>
              <CardDescription>Control tone, language, and citation visibility.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Personality</Label>
                  <select
                    value={form.personality || "professional"}
                    onChange={(e) => setForm({ ...form, personality: e.target.value })}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="professional">Professional</option>
                    <option value="friendly">Friendly</option>
                    <option value="concise">Concise</option>
                    <option value="sales">Sales</option>
                    <option value="technical">Technical</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Language</Label>
                  <Input
                    value={form.language || "en"}
                    onChange={(e) => setForm({ ...form, language: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>System Prompt</Label>
                <Textarea
                  rows={3}
                  value={form.system_prompt || ""}
                  onChange={(e) => setForm({ ...form, system_prompt: e.target.value })}
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <div className="text-sm font-medium">Show Knowledge Citations</div>
                  <div className="text-xs text-slate-500">Display source document names under AI responses</div>
                </div>
                <Switch
                  checked={Boolean(form.show_citations)}
                  onCheckedChange={(val) => setForm({ ...form, show_citations: val })}
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <div className="text-sm font-medium">Enable Lead Capture</div>
                  <div className="text-xs text-slate-500">Prompt visitors for name &amp; email before chatting</div>
                </div>
                <Switch
                  checked={Boolean(form.lead_capture_enabled)}
                  onCheckedChange={(val) => setForm({ ...form, lead_capture_enabled: val })}
                />
              </div>

              <Button type="submit" disabled={saving || !selectedBotId}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Customization
              </Button>
            </CardContent>
          </Card>
        </form>

        {/* Live Widget Preview */}
        <Card className="h-fit sticky top-6">
          <CardHeader>
            <CardTitle className="text-base">Live Widget Preview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="overflow-hidden rounded-2xl border bg-white shadow-lg">
              <div
                className="flex items-center justify-between p-4 text-white"
                style={{ backgroundColor: form.primary_color || "#4f46e5" }}
              >
                <div>
                  <div className="text-sm font-semibold">{form.bot_name || "AI Assistant"}</div>
                  <div className="text-[11px] opacity-85">Typically replies instantly</div>
                </div>
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </div>
              <div className="space-y-3 bg-slate-50 p-4 text-xs min-h-[200px]">
                <div className="rounded-xl border bg-white p-3 text-slate-800 shadow-sm">
                  {form.welcome_message || "Hello! How can I help you today?"}
                </div>
                <div
                  className="ml-auto w-fit rounded-xl p-3 text-white"
                  style={{ backgroundColor: form.primary_color || "#4f46e5" }}
                >
                  What plans do you offer?
                </div>
              </div>
            </div>
            <div className={`flex ${form.position === "bottom-left" ? "justify-start" : "justify-end"}`}>
              <span
                className="rounded-full px-4 py-2 text-xs font-semibold text-white shadow-md"
                style={{ backgroundColor: form.primary_color || "#4f46e5" }}
              >
                {form.launcher_text || "Chat with us"}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
