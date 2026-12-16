"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileUp,
  Globe,
  Loader2,
  Plus,
  Rocket,
  Send,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { API_BASE_URL, apiFetch } from "@/lib/api";
import { Chatbot, FAQItem, KnowledgeSourceItem } from "@/types/saas";

const STEPS = [
  "1. Business Details",
  "2. Name & Purpose",
  "3. FAQs",
  "4. Documents",
  "5. Website URL",
  "6. Personality",
  "7. Appearance",
  "8. Test Chatbot",
  "9. Publish",
];

export default function NewChatbotWizardPage() {
  const { activeTenant, refreshProfile } = useAuth();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Step 1: Business details
  const [bizName, setBizName] = useState(activeTenant?.name || "");
  const [bizIndustry, setBizIndustry] = useState(activeTenant?.industry || "SaaS & Technology");
  const [bizWebsite, setBizWebsite] = useState(activeTenant?.website_url || "");
  const [bizDesc, setBizDesc] = useState(activeTenant?.description || "");

  // Step 2: Chatbot name & purpose
  const [chatbot, setChatbot] = useState<Chatbot | null>(null);
  const [botName, setBotName] = useState("");
  const [purpose, setPurpose] = useState("Customer Support");
  const [botDescription, setBotDescription] = useState("");

  // Step 3: FAQs
  const [faqs, setFaqs] = useState<FAQItem[]>([]);
  const [faqQ, setFaqQ] = useState("");
  const [faqA, setFaqA] = useState("");

  // Step 4 & 5: Knowledge sources
  const [sources, setSources] = useState<KnowledgeSourceItem[]>([]);
  const [crawlUrl, setCrawlUrl] = useState(activeTenant?.website_url || "");
  const [maxPages, setMaxPages] = useState(5);

  // Step 6: Personality & language
  const [personality, setPersonality] = useState("professional");
  const [language, setLanguage] = useState("en");
  const [systemPrompt, setSystemPrompt] = useState(
    "You are a helpful, accurate customer support assistant. Answer strictly from the provided business knowledge base."
  );
  const [fallbackMessage, setFallbackMessage] = useState(
    "I'm sorry, I don't have verified information on that topic yet. Would you like me to connect you with our team?"
  );

  // Step 7: Appearance
  const [displayBotName, setDisplayBotName] = useState("");
  const [welcomeMessage, setWelcomeMessage] = useState("Hello! How can I help you today?");
  const [primaryColor, setPrimaryColor] = useState("#4f46e5");
  const [position, setPosition] = useState("bottom-right");
  const [launcherText, setLauncherText] = useState("Chat with us");

  // Step 8: Test
  const [testMessages, setTestMessages] = useState<Array<{ role: "user" | "assistant"; text: string }>>([]);
  const [testInput, setTestInput] = useState("");
  const [testConvId, setTestConvId] = useState<string | null>(null);

  // Step 9: Publish
  const [copied, setCopied] = useState(false);

  const ensureStep1Saved = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/tenants/current", {
        method: "PATCH",
        body: JSON.stringify({
          name: bizName,
          industry: bizIndustry,
          website_url: bizWebsite || null,
          description: bizDesc || null,
        }),
      });
      await refreshProfile();
      setStep(1);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save business details.");
    } finally {
      setBusy(false);
    }
  };

  const ensureStep2Created = async () => {
    if (!botName.trim()) {
      setError("Please enter a chatbot name.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (!chatbot) {
        const created = await apiFetch<Chatbot>("/chatbots", {
          method: "POST",
          body: JSON.stringify({
            name: botName.trim(),
            purpose,
            description: botDescription || null,
            bot_name: botName.trim(),
          }),
        });
        setChatbot(created);
        setDisplayBotName(created.settings?.bot_name || created.name);
      } else {
        const updated = await apiFetch<Chatbot>(`/chatbots/${chatbot.id}`, {
          method: "PATCH",
          body: JSON.stringify({ name: botName.trim(), purpose, description: botDescription || null }),
        });
        setChatbot(updated);
      }
      setStep(2);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create chatbot.");
    } finally {
      setBusy(false);
    }
  };

  const addFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatbot || !faqQ.trim() || !faqA.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const item = await apiFetch<FAQItem>(`/chatbots/${chatbot.id}/faqs`, {
        method: "POST",
        body: JSON.stringify({ question: faqQ, answer: faqA, category: "General" }),
      });
      setFaqs((prev) => [item, ...prev]);
      setFaqQ("");
      setFaqA("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save FAQ.");
    } finally {
      setBusy(false);
    }
  };

  const removeFaq = async (id: string) => {
    if (!chatbot) return;
    await apiFetch(`/chatbots/${chatbot.id}/faqs/${id}`, { method: "DELETE" });
    setFaqs((prev) => prev.filter((f) => f.id !== id));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !chatbot) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const src = await apiFetch<KnowledgeSourceItem>(`/chatbots/${chatbot.id}/knowledge/upload`, {
        method: "POST",
        body: formData,
      });
      setSources((prev) => [src, ...prev]);
      setNotice(`Processed "${file.name}" into ${src.chunk_count} knowledge chunks.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Document upload failed.");
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };

  const handleCrawl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatbot || !crawlUrl.trim()) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const src = await apiFetch<KnowledgeSourceItem>(`/chatbots/${chatbot.id}/knowledge/crawl`, {
        method: "POST",
        body: JSON.stringify({ url: crawlUrl.trim(), max_pages: maxPages }),
      });
      setSources((prev) => [src, ...prev]);
      setNotice(`Crawled website and indexed ${src.chunk_count} chunks.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Website crawl failed.");
    } finally {
      setBusy(false);
    }
  };

  const saveSettingsAndAdvance = async (nextStep: number) => {
    if (!chatbot) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await apiFetch<Chatbot>(`/chatbots/${chatbot.id}/settings`, {
        method: "PUT",
        body: JSON.stringify({
          personality,
          language,
          system_prompt: systemPrompt,
          fallback_message: fallbackMessage,
          bot_name: displayBotName || chatbot.name,
          welcome_message: welcomeMessage,
          primary_color: primaryColor,
          position,
          launcher_text: launcherText,
        }),
      });
      setChatbot(updated);
      setStep(nextStep);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setBusy(false);
    }
  };

  const sendTestMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatbot || !testInput.trim()) return;
    const msg = testInput.trim();
    setTestInput("");
    setTestMessages((prev) => [...prev, { role: "user", text: msg }]);
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ conversation_id: string; answer: string }>(
        `/chatbots/${chatbot.id}/test`,
        {
          method: "POST",
          body: JSON.stringify({ message: msg, conversation_id: testConvId }),
        }
      );
      setTestConvId(res.conversation_id);
      setTestMessages((prev) => [...prev, { role: "assistant", text: res.answer }]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Test chat failed.");
    } finally {
      setBusy(false);
    }
  };

  const handlePublish = async () => {
    if (!chatbot) return;
    setBusy(true);
    setError(null);
    try {
      const pub = await apiFetch<Chatbot>(`/chatbots/${chatbot.id}/publish`, { method: "POST" });
      setChatbot(pub);
      setNotice("Your AI chatbot is now live and published!");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Publish failed.");
    } finally {
      setBusy(false);
    }
  };

  const originUrl = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const embedScript = chatbot
    ? `<script src="${API_BASE_URL}/api/v1/public/embed.js?chatbot_id=${chatbot.id}&frontend_url=${encodeURIComponent(
        originUrl
      )}&primary_color=${encodeURIComponent(primaryColor)}&position=${position}&launcher_text=${encodeURIComponent(
        launcherText
      )}" async></script>`
    : "";

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Create New AI Chatbot</h1>
        <p className="text-sm text-slate-600">Follow the 9-step guided setup to build, train, test, and publish.</p>
      </div>

      {/* Stepper */}
      <div className="flex flex-wrap gap-2">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            disabled={idx > 1 && !chatbot}
            onClick={() => setStep(idx)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
              idx === step
                ? "bg-indigo-600 text-white"
                : idx < step
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-white text-slate-500 border border-slate-200"
            } disabled:opacity-40`}
          >
            {idx < step ? "✓ " : ""}
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>
      )}

      <Card>
        {/* Step 1: Business details */}
        {step === 0 && (
          <>
            <CardHeader>
              <CardTitle>Step 1: Business details</CardTitle>
              <CardDescription>Verify your business profile for this chatbot.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Business Name</Label>
                  <Input value={bizName} onChange={(e) => setBizName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Industry</Label>
                  <Input value={bizIndustry} onChange={(e) => setBizIndustry(e.target.value)} />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Website URL</Label>
                  <Input value={bizWebsite} onChange={(e) => setBizWebsite(e.target.value)} placeholder="https://example.com" />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Business Summary</Label>
                  <Textarea value={bizDesc} onChange={(e) => setBizDesc(e.target.value)} rows={3} />
                </div>
              </div>
              <div className="flex justify-end">
                <Button onClick={ensureStep1Saved} disabled={busy}>
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Continue <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </>
        )}

        {/* Step 2: Chatbot name and purpose */}
        {step === 1 && (
          <>
            <CardHeader>
              <CardTitle>Step 2: Chatbot name and purpose</CardTitle>
              <CardDescription>Give your AI assistant a clear identity and role.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label>Chatbot Name *</Label>
                <Input
                  value={botName}
                  onChange={(e) => setBotName(e.target.value)}
                  placeholder="e.g. Acme Support Assistant"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Primary Purpose</Label>
                <select
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                >
                  <option>Customer Support</option>
                  <option>Sales &amp; Lead Qualification</option>
                  <option>Product Documentation</option>
                  <option>Appointment &amp; Booking</option>
                  <option>Internal Knowledge Base</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Description (Optional)</Label>
                <Textarea
                  value={botDescription}
                  onChange={(e) => setBotDescription(e.target.value)}
                  placeholder="Helps website visitors with pricing, onboarding, and troubleshooting."
                />
              </div>
              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setStep(0)}>
                  <ChevronLeft className="h-4 w-4" /> Back
                </Button>
                <Button onClick={ensureStep2Created} disabled={busy}>
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save &amp; Continue <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </>
        )}

        {/* Step 3: FAQ questions and answers */}
        {step === 2 && (
          <>
            <CardHeader>
              <CardTitle>Step 3: FAQ questions and answers</CardTitle>
              <CardDescription>Add high-priority Q&amp;A pairs your chatbot should answer accurately.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <form onSubmit={addFaq} className="space-y-3 rounded-xl border bg-slate-50 p-4">
                <div className="space-y-1.5">
                  <Label>Question</Label>
                  <Input value={faqQ} onChange={(e) => setFaqQ(e.target.value)} placeholder="What are your business hours?" />
                </div>
                <div className="space-y-1.5">
                  <Label>Answer</Label>
                  <Textarea value={faqA} onChange={(e) => setFaqA(e.target.value)} placeholder="We operate Monday to Friday, 9 AM - 6 PM EST." />
                </div>
                <Button type="submit" size="sm" disabled={busy}>
                  <Plus className="h-4 w-4" /> Add FAQ
                </Button>
              </form>

              <div className="space-y-2">
                {faqs.map((f) => (
                  <div key={f.id} className="flex items-start justify-between rounded-lg border p-3 text-sm">
                    <div>
                      <div className="font-semibold text-slate-900">{f.question}</div>
                      <div className="text-slate-600">{f.answer}</div>
                    </div>
                    <Button size="icon" variant="ghost" onClick={() => removeFaq(f.id)}>
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                ))}
              </div>

              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setStep(1)}>
                  <ChevronLeft className="h-4 w-4" /> Back
                </Button>
                <Button onClick={() => setStep(3)}>
                  Continue <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </>
        )}

        {/* Step 4: Document upload */}
        {step === 3 && (
          <>
            <CardHeader>
              <CardTitle>Step 4: Document upload</CardTitle>
              <CardDescription>Upload PDF, DOCX, CSV, or TXT files to train your chatbot.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 text-center hover:border-indigo-400">
                <FileUp className="h-8 w-8 text-indigo-600" />
                <span className="mt-2 text-sm font-semibold text-slate-900">Click to upload PDF, DOCX, CSV, or TXT</span>
                <span className="mt-1 text-xs text-slate-500">Max 15 MB per file &bull; Automatically chunked &amp; indexed</span>
                <input
                  type="file"
                  accept=".pdf,.docx,.csv,.txt"
                  className="hidden"
                  onChange={handleFileUpload}
                  disabled={busy}
                />
              </label>

              {sources.filter((s) => s.source_type !== "website").length > 0 && (
                <div className="space-y-2">
                  {sources
                    .filter((s) => s.source_type !== "website")
                    .map((s) => (
                      <div key={s.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                        <div>
                          <span className="font-medium">{s.title}</span>{" "}
                          <span className="text-xs text-slate-500">({s.chunk_count} chunks)</span>
                        </div>
                        <Badge variant={s.status === "ready" ? "success" : "destructive"}>{s.status}</Badge>
                      </div>
                    ))}
                </div>
              )}

              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setStep(2)}>
                  <ChevronLeft className="h-4 w-4" /> Back
                </Button>
                <Button onClick={() => setStep(4)}>
                  Continue <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </>
        )}

        {/* Step 5: Website URL ingestion */}
        {step === 4 && (
          <>
            <CardHeader>
              <CardTitle>Step 5: Website URL ingestion</CardTitle>
              <CardDescription>Connect your website URL so the crawler extracts pages automatically.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <form onSubmit={handleCrawl} className="flex flex-col gap-3 sm:flex-row">
                <Input
                  type="url"
                  placeholder="https://yourcompany.com"
                  value={crawlUrl}
                  onChange={(e) => setCrawlUrl(e.target.value)}
                  className="flex-1"
                />
                <Input
                  type="number"
                  min={1}
                  max={15}
                  value={maxPages}
                  onChange={(e) => setMaxPages(Number(e.target.value) || 5)}
                  className="w-28"
                  title="Max pages"
                />
                <Button type="submit" disabled={busy}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
                  Crawl Site
                </Button>
              </form>

              {sources.filter((s) => s.source_type === "website").map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                  <div>
                    <div className="font-medium">{s.title}</div>
                    <div className="text-xs text-slate-500">{s.source_url} &bull; {s.chunk_count} chunks</div>
                  </div>
                  <Badge variant="success">{s.status}</Badge>
                </div>
              ))}

              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setStep(3)}>
                  <ChevronLeft className="h-4 w-4" /> Back
                </Button>
                <Button onClick={() => setStep(5)}>
                  Continue <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </>
        )}

        {/* Step 6: Personality and language */}
        {step === 5 && (
          <>
            <CardHeader>
              <CardTitle>Step 6: Personality and language</CardTitle>
              <CardDescription>Configure tone, language, system instructions, and fallback behavior.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Personality</Label>
                  <select
                    value={personality}
                    onChange={(e) => setPersonality(e.target.value)}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="professional">Professional &amp; Helpful</option>
                    <option value="friendly">Warm &amp; Friendly</option>
                    <option value="concise">Direct &amp; Concise</option>
                    <option value="sales">Consultative Sales</option>
                    <option value="technical">Technical Expert</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Primary Language</Label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="en">English</option>
                    <option value="es">Spanish</option>
                    <option value="fr">French</option>
                    <option value="de">German</option>
                    <option value="hi">Hindi</option>
                    <option value="auto">Auto-detect user language</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>System Instructions</Label>
                <Textarea value={systemPrompt} onChange={(e) => setSystemPrompt(e.target.value)} rows={3} />
              </div>
              <div className="space-y-1.5">
                <Label>Fallback Message (when knowledge is unavailable)</Label>
                <Textarea value={fallbackMessage} onChange={(e) => setFallbackMessage(e.target.value)} rows={2} />
              </div>
              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setStep(4)}>
                  <ChevronLeft className="h-4 w-4" /> Back
                </Button>
                <Button onClick={() => saveSettingsAndAdvance(6)} disabled={busy}>
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save &amp; Continue <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </>
        )}

        {/* Step 7: Chatbot appearance */}
        {step === 6 && (
          <>
            <CardHeader>
              <CardTitle>Step 7: Chatbot appearance</CardTitle>
              <CardDescription>Customize colors, welcome message, and launcher widget style.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label>Widget Title</Label>
                    <Input value={displayBotName} onChange={(e) => setDisplayBotName(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Welcome Message</Label>
                    <Input value={welcomeMessage} onChange={(e) => setWelcomeMessage(e.target.value)} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Brand Color</Label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={primaryColor}
                          onChange={(e) => setPrimaryColor(e.target.value)}
                          className="h-10 w-12 rounded border p-1 cursor-pointer"
                        />
                        <Input value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Position</Label>
                      <select
                        value={position}
                        onChange={(e) => setPosition(e.target.value)}
                        className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                      >
                        <option value="bottom-right">Bottom Right</option>
                        <option value="bottom-left">Bottom Left</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Launcher Button Label</Label>
                    <Input value={launcherText} onChange={(e) => setLauncherText(e.target.value)} />
                  </div>
                </div>

                {/* Live Preview */}
                <div className="rounded-xl border bg-slate-100 p-4 flex flex-col justify-between">
                  <div className="overflow-hidden rounded-xl border bg-white shadow-md">
                    <div className="p-3.5 text-white font-semibold text-sm" style={{ backgroundColor: primaryColor }}>
                      {displayBotName || botName || "AI Assistant"}
                    </div>
                    <div className="p-4 space-y-3 text-xs">
                      <div className="rounded-lg bg-slate-100 p-2.5 text-slate-800">{welcomeMessage}</div>
                      <div className="ml-auto w-fit rounded-lg px-2.5 py-2 text-white" style={{ backgroundColor: primaryColor }}>
                        Hi! I have a question.
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex justify-end">
                    <span
                      className="rounded-full px-4 py-2 text-xs font-semibold text-white shadow"
                      style={{ backgroundColor: primaryColor }}
                    >
                      {launcherText}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setStep(5)}>
                  <ChevronLeft className="h-4 w-4" /> Back
                </Button>
                <Button onClick={() => saveSettingsAndAdvance(7)} disabled={busy}>
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save &amp; Test Chatbot <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </>
        )}

        {/* Step 8: Test chatbot */}
        {step === 7 && (
          <>
            <CardHeader>
              <CardTitle>Step 8: Test chatbot</CardTitle>
              <CardDescription>Ask questions to verify grounded RAG responses before publishing.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="h-72 overflow-y-auto rounded-xl border bg-slate-50 p-4 space-y-3">
                <div className="max-w-[80%] rounded-xl bg-white border p-3 text-sm text-slate-800">
                  {welcomeMessage}
                </div>
                {testMessages.map((m, i) => (
                  <div
                    key={i}
                    className={`max-w-[80%] rounded-xl p-3 text-sm ${
                      m.role === "user"
                        ? "ml-auto bg-indigo-600 text-white"
                        : "bg-white border text-slate-800"
                    }`}
                  >
                    {m.text}
                  </div>
                ))}
              </div>
              <form onSubmit={sendTestMessage} className="flex gap-2">
                <Input
                  value={testInput}
                  onChange={(e) => setTestInput(e.target.value)}
                  placeholder="Ask a question from your FAQs or uploaded files..."
                />
                <Button type="submit" disabled={busy}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </Button>
              </form>
              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setStep(6)}>
                  <ChevronLeft className="h-4 w-4" /> Back
                </Button>
                <Button onClick={() => setStep(8)}>
                  Proceed to Publish <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </>
        )}

        {/* Step 9: Publish chatbot */}
        {step === 8 && (
          <>
            <CardHeader>
              <CardTitle>Step 9: Publish chatbot</CardTitle>
              <CardDescription>Make your AI assistant live and embed it on your website.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-slate-50 p-4">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    Chatbot ID: <code className="text-indigo-600">{chatbot?.id}</code>
                  </div>
                  <div className="text-xs text-slate-500">
                    Status: <strong>{chatbot?.status}</strong>
                  </div>
                </div>
                <Button onClick={handlePublish} disabled={busy}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />}
                  {chatbot?.status === "published" ? "Published ✓" : "Publish Chatbot Now"}
                </Button>
              </div>

              <div className="space-y-2">
                <Label>Website Embed Script</Label>
                <div className="relative">
                  <pre className="overflow-x-auto rounded-lg bg-slate-950 p-4 text-xs text-slate-100">
                    {embedScript}
                  </pre>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="mt-2"
                    onClick={() => {
                      navigator.clipboard.writeText(embedScript);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                  >
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copied ? "Copied!" : "Copy Embed Code"}
                  </Button>
                </div>
              </div>

              <div className="flex justify-between pt-2">
                <Button variant="outline" onClick={() => setStep(7)}>
                  <ChevronLeft className="h-4 w-4" /> Back
                </Button>
                <Button asChild>
                  <Link href="/dashboard/chatbots">Go to My Chatbots</Link>
                </Button>
              </div>
            </CardContent>
          </>
        )}
      </Card>
    </div>
  );
}
