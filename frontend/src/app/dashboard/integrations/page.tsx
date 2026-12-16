"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, Plug, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";

interface IntegrationRow {
  id: string;
  provider: string;
  name: string;
  config_json: Record<string, string>;
  is_enabled: boolean;
  last_triggered_at?: string | null;
}

export default function IntegrationsPage() {
  const { activeTenant } = useAuth();
  const [items, setItems] = useState<IntegrationRow[]>([]);
  const [provider, setProvider] = useState("webhook");
  const [name, setName] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!activeTenant) return;
    const rows = await apiFetch<IntegrationRow[]>("/integrations");
    setItems(rows);
  }, [activeTenant]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await apiFetch("/integrations", {
        method: "POST",
        body: JSON.stringify({
          provider,
          name: name.trim(),
          config_json: {
            ...(webhookUrl ? { webhook_url: webhookUrl.trim() } : {}),
            ...(apiKey ? { api_key: apiKey.trim() } : {}),
          },
        }),
      });
      setName("");
      setWebhookUrl("");
      setApiKey("");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const toggleEnabled = async (item: IntegrationRow) => {
    await apiFetch(`/integrations/${item.id}`, {
      method: "PATCH",
      body: JSON.stringify({ is_enabled: !item.is_enabled }),
    });
    await load();
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/integrations/${id}`, { method: "DELETE" });
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Integrations</h1>
        <p className="text-sm text-slate-600">
          Connect Webhooks, Slack, Zapier, WhatsApp, or REST API endpoints for real-time escalation &amp; lead sync.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add Integration</CardTitle>
          <CardDescription>Trigger notifications automatically on unanswered questions or new leads.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Provider</Label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="webhook">Custom Webhook</option>
                <option value="slack">Slack Incoming Webhook</option>
                <option value="zapier">Zapier Trigger</option>
                <option value="whatsapp">WhatsApp Business API</option>
                <option value="hubspot">HubSpot CRM</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Integration Name</Label>
              <Input
                required
                placeholder="Support Escalation Slack"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Webhook / Endpoint URL</Label>
              <Input
                type="url"
                placeholder="https://hooks.slack.com/services/..."
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>API Key / Token (Optional, masked after save)</Label>
              <Input
                type="password"
                placeholder="sk_..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Save Integration
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Connected Integrations ({items.length})</CardTitle>
        </CardHeader>
        <CardContent className="divide-y">
          {items.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              <Plug className="mx-auto mb-2 h-8 w-8 text-slate-300" />
              No integrations configured yet.
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-4 py-4 text-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">{item.name}</span>
                    <Badge variant="outline" className="uppercase text-[10px]">
                      {item.provider}
                    </Badge>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {item.config_json?.webhook_url || "Configured"}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Switch checked={item.is_enabled} onCheckedChange={() => toggleEnabled(item)} />
                  <Button size="icon" variant="ghost" onClick={() => handleDelete(item.id)}>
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
