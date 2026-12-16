import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white px-6 py-12">
      <div className="mx-auto max-w-3xl space-y-6">
        <BrandLogo />
        <h1 className="text-3xl font-bold text-slate-900">Privacy Policy</h1>
        <p className="text-sm text-slate-500">Last updated: December 2026</p>
        <div className="space-y-4 text-sm leading-relaxed text-slate-700">
          <p>
            AetherBot uses Firebase Authentication for identity verification. We never request or store your Google
            account password. Every API request is authenticated using signed Firebase ID tokens verified by our
            backend.
          </p>
          <p>
            Your uploaded documents (PDF, DOCX, CSV, TXT), FAQs, crawled web content, and visitor conversations are
            strictly scoped to your business tenant using application authorization and PostgreSQL Row-Level Security.
          </p>
          <p>
            You may export or delete your knowledge sources and chatbots at any time from your Customer Dashboard.
          </p>
        </div>
        <Link href="/login" className="inline-block text-sm font-medium text-indigo-600 hover:underline">
          &larr; Back to Sign In
        </Link>
      </div>
    </div>
  );
}
