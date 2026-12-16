"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, Loader2, Power, Rocket } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { API_BASE_URL, apiFetch } from "@/lib/api";
import { Chatbot } from "@/types/saas";

export default function DeployChatbotPage() {
  const { activeTenant } = useAuth();
  const [chatbots, setChatbots] = useState<Chatbot[]>([]);
  const [selectedBotId, setSelectedBotId] = useState("");
  const [allowedDomainsText, setAllowedDomainsText] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!activeTenant) return;
    apiFetch<Chatbot[]>("/chatbots").then((bots) => {
      setChatbots(bots);
      if (bots.length > 0) {
        const params = new URLSearchParams(window.location.search);
        const qBot = params.get("bot");
        const initial = bots.find((b) => b.id === qBot) || bots[0];
        setSelectedBotId(initial.id);
        setAllowedDomainsText((initial.settings?.allowed_domains || []).join(", "));
      }
    });
  }, [activeTenant]);

  const bot = chatbots.find((b) => b.id === selectedBotId);

  const handleTogglePublish = async () => {
    if (!bot) return;
    setBusy(true);
    try {
      const endpoint = bot.status === "published" ? "unpublish" : "publish";
      const updated = await apiFetch<Chatbot>(`/chatbots/${bot.id}/${endpoint}`, { method: "POST" });
      setChatbots((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDomains = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bot) return;
    setBusy(true);
    try {
      const domains = allowedDomainsText
        .split(",")
        .map((d) => d.trim())
        .filter(Boolean);
      const updated = await apiFetch<Chatbot>(`/chatbots/${bot.id}/settings`, {
        method: "PUT",
        body: JSON.stringify({ allowed_domains: domains }),
      });
      setChatbots((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    } finally {
      setBusy(false);
    }
  };

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const originUrl = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const hostedUrl = bot ? `${originUrl}/chat/${bot.id}` : "";
  const scriptSnippet = bot
    ? `<script src="${API_BASE_URL}/api/v1/public/embed.js?chatbot_id=${bot.id}&frontend_url=${encodeURIComponent(
        originUrl
      )}&primary_color=${encodeURIComponent(bot.settings?.primary_color || "#4f46e5")}&position=${
        bot.settings?.position || "bottom-right"
      }&launcher_text=${encodeURIComponent(bot.settings?.launcher_text || "Chat with us")}" async></script>`
    : "";
  const iframeSnippet = bot
    ? `<iframe src="${hostedUrl}?embed=1" style="width:100%;height:600px;border:0;border-radius:12px;" title="${bot.name}"></iframe>`
    : "";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Deploy Chatbot</h1>
          <p className="text-sm text-slate-600">Publish your bot and embed it into your website in seconds.</p>
        </div>
        <select
          value={selectedBotId}
          onChange={(e) => {
            const id = e.target.value;
            setSelectedBotId(id);
            const found = chatbots.find((b) => b.id === id);
            setAllowedDomainsText((found?.settings?.allowed_domains || []).join(", "));
          }}
          className="flex h-10 w-64 rounded-lg border border-input bg-white px-3 py-2 text-sm font-medium"
        >
          {chatbots.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      {bot && (
        <>
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <Rocket className="h-5 w-5 text-indigo-600" />
                  <span className="text-lg font-semibold text-slate-900">{bot.name}</span>
                  <Badge variant={bot.status === "published" ? "success" : "warning"}>{bot.status}</Badge>
                </div>
                <p className="text-xs text-slate-500">
                  Chatbot ID: <code>{bot.id}</code> &bull; Public Key: <code>{bot.public_key}</code>
                </p>
              </div>
              <div className="flex items-center gap-3">
                {bot.status === "published" && (
                  <Button variant="outline" asChild>
                    <Link href={`/chat/${bot.id}`} target="_blank">
                      Open Hosted Chat <ExternalLink className="h-4 w-4" />
                    </Link>
                  </Button>
                )}
                <Button
                  variant={bot.status === "published" ? "secondary" : "default"}
                  onClick={handleTogglePublish}
                  disabled={busy}
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Power className="h-4 w-4" />}
                  {bot.status === "published" ? "Unpublish / Pause" : "Publish Chatbot"}
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Website Floating Widget (&lt;script&gt;)</CardTitle>
                <CardDescription>Paste before &lt;/body&gt; on any HTML, Next.js, Shopify, or WordPress site.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <pre className="overflow-x-auto rounded-lg bg-slate-950 p-4 text-xs text-slate-100">
                  {scriptSnippet}
                </pre>
                <Button size="sm" variant="outline" onClick={() => copyText("script", scriptSnippet)}>
                  {copiedKey === "script" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copiedKey === "script" ? "Copied!" : "Copy Script Tag"}
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Inline Iframe &amp; Direct Link</CardTitle>
                <CardDescription>Embed inside a support center page or share directly.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Direct Shareable URL</Label>
                  <div className="flex gap-2">
                    <Input readOnly value={hostedUrl} />
                    <Button variant="outline" onClick={() => copyText("url", hostedUrl)}>
                      {copiedKey === "url" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Iframe Code</Label>
                  <pre className="overflow-x-auto rounded-lg bg-slate-950 p-3 text-xs text-slate-100">
                    {iframeSnippet}
                  </pre>
                  <Button size="sm" variant="outline" onClick={() => copyText("iframe", iframeSnippet)}>
                    {copiedKey === "iframe" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copiedKey === "iframe" ? "Copied!" : "Copy Iframe"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Authorized Website Domains</CardTitle>
              <CardDescription>
                Restrict where this widget can load (comma-separated, e.g. <code>acme.com, app.acme.com</code>). Leave empty to allow all domains.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveDomains} className="flex gap-3">
                <Input
                  placeholder="example.com, docs.example.com"
                  value={allowedDomainsText}
                  onChange={(e) => setAllowedDomainsText(e.target.value)}
                />
                <Button type="submit" disabled={busy}>
                  Save Domains
                </Button>
              </form>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
