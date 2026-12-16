import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Check,
  Code2,
  FileText,
  Globe,
  Lock,
  MessageSquare,
  Sparkles,
  Zap,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";

const FEATURES = [
  {
    icon: FileText,
    title: "Multi-Format Knowledge Ingestion",
    desc: "Upload PDF, DOCX, CSV, and TXT files or add structured FAQs. Automatic chunking and pgvector embeddings.",
  },
  {
    icon: Globe,
    title: "1-Click Website Crawler",
    desc: "Connect your website URL to automatically extract product pages, documentation, and pricing into your bot.",
  },
  {
    icon: Sparkles,
    title: "Zero-Hallucination RAG Engine",
    desc: "Responses are strictly grounded in your verified business knowledge with automatic fallback & unanswered tracking.",
  },
  {
    icon: Code2,
    title: "Embed Anywhere in Seconds",
    desc: "Deploy as a customizable floating website widget via 1-line script, iframe, or shareable hosted chat link.",
  },
  {
    icon: BarChart3,
    title: "Real-Time AI Analytics",
    desc: "Track conversations, unique visitors, answered vs. unanswered questions, response latency, and CSAT scores.",
  },
  {
    icon: Lock,
    title: "Enterprise Multi-Tenant Security",
    desc: "Firebase Google & Email Auth, PostgreSQL Row-Level Security, prompt-injection defense, and full audit logs.",
  },
];

const PRICING = [
  {
    name: "Starter Free",
    price: "$0",
    period: "/mo",
    desc: "Launch your first AI assistant",
    items: ["1 AI Chatbot", "500 messages / month", "10 knowledge sources", "Website embed widget"],
    cta: "Start Free",
    featured: false,
  },
  {
    name: "Growth Starter",
    price: "$29",
    period: "/mo",
    desc: "For growing support & sales teams",
    items: ["3 AI Chatbots", "5,000 messages / month", "50 knowledge sources", "Custom widget branding"],
    cta: "Get Started",
    featured: false,
  },
  {
    name: "Business Pro",
    price: "$79",
    period: "/mo",
    desc: "Full automation & analytics suite",
    items: ["10 AI Chatbots", "25,000 messages / month", "250 knowledge sources", "Webhooks & REST API access"],
    cta: "Start Pro Trial",
    featured: true,
  },
  {
    name: "Enterprise Scale",
    price: "$249",
    period: "/mo",
    desc: "High-volume multi-brand deployments",
    items: ["100 AI Chatbots", "250,000 messages / month", "2,500 knowledge sources", "Dedicated SLA & audit suite"],
    cta: "Contact Sales",
    featured: false,
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <BrandLogo />
          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <a href="#features" className="hover:text-slate-900">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-slate-900">
              How It Works
            </a>
            <a href="#pricing" className="hover:text-slate-900">
              Pricing
            </a>
          </nav>
          <div className="flex items-center gap-3">
            <Button variant="ghost" asChild>
              <Link href="/login">Sign In</Link>
            </Button>
            <Button asChild>
              <Link href="/register">
                Get Started Free <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-indigo-50/70 via-white to-white py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-4 py-1.5 text-xs font-semibold text-indigo-700">
              <Zap className="h-3.5 w-3.5" />
              AI Chatbot Builder — Multi-Tenant SaaS Platform
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-950 sm:text-6xl">
              Create Your Own AI Assistant{" "}
              <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                in Minutes.
              </span>
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-slate-600">
              Build intelligent chatbots, automate customer conversations and understand your customers with powerful AI
              analytics — trained directly on your documents, FAQs, and website.
            </p>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
              <Button size="lg" className="h-12 px-8 text-base shadow-lg shadow-indigo-500/25" asChild>
                <Link href="/register">
                  Build Your AI Chatbot <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" className="h-12 px-8 text-base" asChild>
                <Link href="/login">Sign In with Google</Link>
              </Button>
            </div>
          </div>

          {/* Interactive Hero Preview */}
          <div className="mx-auto mt-16 max-w-5xl rounded-2xl border border-slate-200 bg-slate-950 p-4 shadow-2xl sm:p-6">
            <div className="grid gap-6 md:grid-cols-5">
              <div className="space-y-4 rounded-xl bg-slate-900/90 p-5 text-slate-200 md:col-span-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-400">
                  <Bot className="h-4 w-4" /> Knowledge Sources
                </div>
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2.5">
                    <span>Product_Handbook.pdf</span>
                    <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-emerald-300">42 chunks</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2.5">
                    <span>https://yourcompany.com/docs</span>
                    <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-emerald-300">Indexed</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2.5">
                    <span>Pricing &amp; Billing FAQs</span>
                    <span className="rounded bg-indigo-500/20 px-2 py-0.5 text-indigo-300">18 FAQs</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-xl bg-white p-5 text-slate-900 md:col-span-3">
                <div className="flex items-center justify-between border-b pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                      <MessageSquare className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold">Acme Support AI</div>
                      <div className="text-xs text-emerald-600">Online &bull; Grounded RAG</div>
                    </div>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                    Embed Ready
                  </span>
                </div>

                <div className="my-5 space-y-3 text-sm">
                  <div className="ml-auto max-w-[78%] rounded-2xl rounded-br-sm bg-indigo-600 px-4 py-2.5 text-white">
                    Do you support annual billing and refunds?
                  </div>
                  <div className="max-w-[85%] rounded-2xl rounded-bl-sm bg-slate-100 px-4 py-3 text-slate-800">
                    Yes! Annual plans include 2 months free, and our 30-day refund guarantee covers all new upgrades.
                    <div className="mt-2 flex items-center gap-2 text-[11px] font-medium text-indigo-600">
                      <span>Source: Product_Handbook.pdf</span>
                      <span>&bull;</span>
                      <span>Confidence 96%</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-lg border bg-slate-50 px-3.5 py-2 text-xs text-slate-400">
                  <span>Ask anything about our business...</span>
                  <span className="rounded bg-indigo-600 px-2.5 py-1 font-medium text-white">Send</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t border-slate-100 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">
              Everything you need to launch production AI chatbots
            </h2>
            <p className="mt-3 text-slate-600">
              From document ingestion and vector search to multi-tenant governance and analytics.
            </p>
          </div>
          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="bg-slate-50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">Go live in 3 simple steps</h2>
          </div>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Connect Your Knowledge",
                desc: "Sign in with Google or email, create your business profile, and upload PDFs, DOCX, CSV, FAQs, or website URLs.",
              },
              {
                step: "02",
                title: "Customize & Test",
                desc: "Set your bot's personality, brand colors, welcome message, and test real grounded answers in the playground.",
              },
              {
                step: "03",
                title: "Publish & Analyze",
                desc: "Embed the 1-line widget on your website and monitor conversations, unanswered questions, and CSAT in real time.",
              },
            ].map((item) => (
              <div key={item.step} className="rounded-2xl border border-slate-200 bg-white p-7">
                <div className="text-sm font-bold text-indigo-600">STEP {item.step}</div>
                <h3 className="mt-2 text-xl font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">Simple, scalable SaaS pricing</h2>
            <p className="mt-3 text-slate-600">Start free and upgrade as your customer conversations grow.</p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {PRICING.map((plan) => (
              <div
                key={plan.name}
                className={`flex flex-col justify-between rounded-2xl border p-6 ${
                  plan.featured
                    ? "border-indigo-600 bg-indigo-50/40 shadow-lg ring-1 ring-indigo-600"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">{plan.name}</h3>
                  <p className="mt-1 text-xs text-slate-500">{plan.desc}</p>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="text-4xl font-bold text-slate-900">{plan.price}</span>
                    <span className="text-sm text-slate-500">{plan.period}</span>
                  </div>
                  <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
                    {plan.items.map((it) => (
                      <li key={it} className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>{it}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Button className="mt-8 w-full" variant={plan.featured ? "default" : "outline"} asChild>
                  <Link href="/register">{plan.cta}</Link>
                </Button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-50 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <BrandLogo />
          <div className="flex items-center gap-6 text-sm text-slate-500">
            <Link href="/terms" className="hover:text-slate-900">
              Terms of Service
            </Link>
            <Link href="/privacy" className="hover:text-slate-900">
              Privacy Policy
            </Link>
            <Link href="/login" className="hover:text-slate-900">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
