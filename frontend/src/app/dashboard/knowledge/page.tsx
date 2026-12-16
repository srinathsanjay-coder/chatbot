"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BookOpen, FileUp, Globe, Loader2, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";
import { Chatbot, KnowledgeSourceItem } from "@/types/saas";

export default function KnowledgeBasePage() {
  const { activeTenant } = useAuth();
  const [chatbots, setChatbots] = useState<Chatbot[]>([]);
  const [selectedBotId, setSelectedBotId] = useState("");
  const [sources, setSources] = useState<KnowledgeSourceItem[]>([]);
  const [crawlUrl, setCrawlUrl] = useState("");
  const [maxPages, setMaxPages] = useState(5);
  const [manualTitle, setManualTitle] = useState("");
  const [manualContent, setManualContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!activeTenant) return;
    apiFetch<Chatbot[]>("/chatbots").then((bots) => {
      setChatbots(bots);
      if (bots.length > 0 && !selectedBotId) {
        setSelectedBotId(bots[0].id);
      }
    });
  }, [activeTenant, selectedBotId]);

  const loadSources = useCallback(async () => {
    if (!selectedBotId) return;
    const rows = await apiFetch<KnowledgeSourceItem[]>(`/chatbots/${selectedBotId}/knowledge`);
    setSources(rows);
  }, [selectedBotId]);

  useEffect(() => {
    loadSources();
  }, [loadSources]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedBotId) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const src = await apiFetch<KnowledgeSourceItem>(`/chatbots/${selectedBotId}/knowledge/upload`, {
        method: "POST",
        body: fd,
      });
      setNotice(`Uploaded "${src.title}" (${src.chunk_count} chunks).`);
      await loadSources();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };

  const handleCrawl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBotId || !crawlUrl.trim()) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const src = await apiFetch<KnowledgeSourceItem>(`/chatbots/${selectedBotId}/knowledge/crawl`, {
        method: "POST",
        body: JSON.stringify({ url: crawlUrl.trim(), max_pages: maxPages }),
      });
      setNotice(`Crawled "${src.title}" (${src.chunk_count} chunks).`);
      setCrawlUrl("");
      await loadSources();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Website crawl failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBotId || !manualTitle.trim() || !manualContent.trim()) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/chatbots/${selectedBotId}/knowledge/manual`, {
        method: "POST",
        body: JSON.stringify({ title: manualTitle.trim(), content: manualContent.trim() }),
      });
      setManualTitle("");
      setManualContent("");
      setNotice("Manual knowledge text indexed.");
      await loadSources();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save knowledge text.");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (sourceId: string) => {
    if (!selectedBotId) return;
    await apiFetch(`/chatbots/${selectedBotId}/knowledge/${sourceId}`, { method: "DELETE" });
    await loadSources();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Knowledge Base</h1>
          <p className="text-sm text-slate-600">Upload PDF, DOCX, CSV, TXT files, crawl websites, or paste text.</p>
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

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Upload Document */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Upload Document</CardTitle>
            <CardDescription>PDF, DOCX, CSV, or TXT (max 15 MB)</CardDescription>
          </CardHeader>
          <CardContent>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center hover:border-indigo-400">
              <FileUp className="h-7 w-7 text-indigo-600" />
              <span className="mt-2 text-xs font-semibold text-slate-800">Select file to ingest</span>
              <input
                type="file"
                accept=".pdf,.docx,.csv,.txt"
                className="hidden"
                onChange={handleFileUpload}
                disabled={busy || !selectedBotId}
              />
            </label>
          </CardContent>
        </Card>

        {/* Crawl Website */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Crawl Website URL</CardTitle>
            <CardDescription>Extract content from your site pages</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCrawl} className="space-y-3">
              <div className="space-y-1">
                <Label>Website URL</Label>
                <Input
                  type="url"
                  required
                  placeholder="https://yourcompany.com/help"
                  value={crawlUrl}
                  onChange={(e) => setCrawlUrl(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-2">
                <Label className="text-xs">Max pages:</Label>
                <Input
                  type="number"
                  min={1}
                  max={15}
                  value={maxPages}
                  onChange={(e) => setMaxPages(Number(e.target.value) || 5)}
                  className="w-20"
                />
                <Button type="submit" className="ml-auto" disabled={busy || !selectedBotId}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
                  Crawl
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Manual Text */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Paste Knowledge Text</CardTitle>
            <CardDescription>Add policies, notes, or scripts directly</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleManualAdd} className="space-y-2.5">
              <Input
                placeholder="Document title"
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                required
              />
              <Textarea
                rows={3}
                placeholder="Paste business knowledge here..."
                value={manualContent}
                onChange={(e) => setManualContent(e.target.value)}
                required
              />
              <Button type="submit" size="sm" className="w-full" disabled={busy || !selectedBotId}>
                <Plus className="h-4 w-4" /> Index Text
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Sources List */}
      <Card>
        <CardHeader>
          <CardTitle>Indexed Knowledge Sources ({sources.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {sources.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              <BookOpen className="mx-auto mb-2 h-8 w-8 text-slate-300" />
              No knowledge sources uploaded for this chatbot yet.
            </div>
          ) : (
            <div className="divide-y">
              {sources.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">{s.title}</div>
                    <div className="text-xs text-slate-500">
                      Type: <span className="uppercase">{s.source_type}</span> &bull; {s.chunk_count} chunks &bull;{" "}
                      {s.character_count} chars
                      {s.error_message ? ` • Error: ${s.error_message}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant={s.status === "ready" ? "success" : "destructive"}>{s.status}</Badge>
                    <Button size="icon" variant="ghost" onClick={() => handleDelete(s.id)}>
                      <Trash2 className="h-4 w-4 text-red-500" />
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
