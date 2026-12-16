"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bot, FlaskConical, Palette, Plus, Rocket, Trash2, Loader2, Power } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";
import { Chatbot } from "@/types/saas";

export default function MyChatbotsPage() {
  const { activeTenant } = useAuth();
  const [chatbots, setChatbots] = useState<Chatbot[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!activeTenant) return;
    setLoading(true);
    try {
      const bots = await apiFetch<Chatbot[]>("/chatbots");
      setChatbots(bots);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load chatbots.");
    } finally {
      setLoading(false);
    }
  }, [activeTenant]);

  useEffect(() => {
    load();
  }, [load]);

  const togglePublish = async (bot: Chatbot) => {
    setBusyId(bot.id);
    setError(null);
    try {
      const endpoint = bot.status === "published" ? "unpublish" : "publish";
      await apiFetch(`/chatbots/${bot.id}/${endpoint}`, { method: "POST" });
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (bot: Chatbot) => {
    if (!confirm(`Delete chatbot "${bot.name}" and all its knowledge sources?`)) return;
    setBusyId(bot.id);
    try {
      await apiFetch(`/chatbots/${bot.id}`, { method: "DELETE" });
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete chatbot.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Chatbots</h1>
          <p className="text-sm text-slate-600">Create, configure, train, and publish AI assistants for your business.</p>
        </div>
        <Button asChild>
          <Link href="/dashboard/chatbots/new">
            <Plus className="h-4 w-4" />+ CREATE NEW AI CHATBOT
          </Link>
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
        </div>
      ) : chatbots.length === 0 ? (
        <Card>
          <CardContent className="py-14 text-center">
            <Bot className="mx-auto h-12 w-12 text-slate-300" />
            <h2 className="mt-4 text-lg font-semibold text-slate-900">No chatbots yet</h2>
            <p className="mt-1 text-sm text-slate-500">
              Click the button below to launch the 9-step AI Chatbot Builder wizard.
            </p>
            <Button className="mt-5" asChild>
              <Link href="/dashboard/chatbots/new">+ CREATE NEW AI CHATBOT</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {chatbots.map((bot) => (
            <Card key={bot.id} className="flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-white font-bold"
                      style={{ backgroundColor: bot.settings?.primary_color || "#4f46e5" }}
                    >
                      {bot.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <CardTitle className="text-base">{bot.name}</CardTitle>
                      <CardDescription className="text-xs">{bot.purpose}</CardDescription>
                    </div>
                  </div>
                  <Badge variant={bot.status === "published" ? "success" : bot.status === "paused" ? "warning" : "secondary"}>
                    {bot.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {bot.description && <p className="text-xs text-slate-600 line-clamp-2">{bot.description}</p>}

                <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 text-xs">
                  <div>
                    <div className="text-slate-400">Conversations</div>
                    <div className="font-semibold text-slate-900">{bot.total_conversations}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">Messages</div>
                    <div className="font-semibold text-slate-900">{bot.total_messages}</div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" asChild>
                    <Link href={`/dashboard/customize?bot=${bot.id}`}>
                      <Palette className="h-3.5 w-3.5" /> Customize
                    </Link>
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <Link href={`/dashboard/test?bot=${bot.id}`}>
                      <FlaskConical className="h-3.5 w-3.5" /> Test
                    </Link>
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <Link href={`/dashboard/deploy?bot=${bot.id}`}>
                      <Rocket className="h-3.5 w-3.5" /> Deploy
                    </Link>
                  </Button>
                </div>

                <div className="flex items-center justify-between border-t pt-3">
                  <Button
                    size="sm"
                    variant={bot.status === "published" ? "secondary" : "default"}
                    disabled={busyId === bot.id}
                    onClick={() => togglePublish(bot)}
                  >
                    <Power className="h-3.5 w-3.5" />
                    {bot.status === "published" ? "Pause Bot" : "Publish Bot"}
                  </Button>

                  <Button
                    size="icon"
                    variant="ghost"
                    className="text-red-500 hover:bg-red-50 hover:text-red-600"
                    disabled={busyId === bot.id}
                    onClick={() => handleDelete(bot)}
                    title="Delete chatbot"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
