import React from "react";
import { CheckCircle2, MessageSquareText, Sparkles, ShieldCheck, BarChart3 } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

export function AuthSplitLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Left Brand / AI Showcase Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-10 text-white lg:flex">
        <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-indigo-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-violet-600/25 blur-3xl" />

        <div className="relative z-10">
          <BrandLogo light />
        </div>

        <div className="relative z-10 my-auto max-w-lg space-y-6 py-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3.5 py-1.5 text-xs font-medium text-indigo-200">
            <Sparkles className="h-3.5 w-3.5" />
            Multi-Tenant AI Chatbot Platform
          </div>

          <h1 className="text-4xl font-bold leading-tight tracking-tight">
            Create Your Own AI Assistant in Minutes.
          </h1>

          <p className="text-base leading-relaxed text-slate-300">
            Build intelligent chatbots, automate customer conversations and understand your customers with powerful AI analytics.
          </p>

          {/* AI-themed visual card */}
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md">
            <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                RAG Knowledge Engine Active
              </span>
              <span>99.2% Grounded</span>
            </div>
            <div className="space-y-2.5 text-sm">
              <div className="ml-auto max-w-[80%] rounded-xl rounded-br-sm bg-indigo-600 px-3.5 py-2 text-white">
                How do I upload our PDF docs and embed the bot?
              </div>
              <div className="max-w-[85%] rounded-xl rounded-bl-sm bg-slate-800/90 px-3.5 py-2 text-slate-200">
                Upload PDF, DOCX, CSV, or crawl your site URL in one click, then paste our 1-line script tag onto your website.
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 pt-2 text-sm text-slate-200">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>Instant training from FAQs, PDF/DOCX/CSV/TXT &amp; website URLs</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-indigo-400 shrink-0" />
              <span>Zero-hallucination RAG with isolated business workspaces</span>
            </div>
            <div className="flex items-center gap-2.5">
              <BarChart3 className="h-4 w-4 text-violet-400 shrink-0" />
              <span>Real-time conversation monitoring &amp; CSAT analytics</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400">
          <span>Trusted by modern support &amp; growth teams</span>
          <span className="flex items-center gap-1">
            <MessageSquareText className="h-3.5 w-3.5" /> Enterprise Ready
          </span>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex flex-col justify-center bg-white px-6 py-10 sm:px-12 lg:px-16">
        <div className="mb-8 lg:hidden">
          <BrandLogo />
        </div>
        <div className="mx-auto w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}
