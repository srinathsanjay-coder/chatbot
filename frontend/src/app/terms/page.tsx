import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-white px-6 py-12">
      <div className="mx-auto max-w-3xl space-y-6">
        <BrandLogo />
        <h1 className="text-3xl font-bold text-slate-900">Terms of Service</h1>
        <p className="text-sm text-slate-500">Last updated: December 2026</p>
        <div className="space-y-4 text-sm leading-relaxed text-slate-700">
          <p>
            By accessing or using AetherBot (&ldquo;the Platform&rdquo;), you agree to be bound by these Terms of
            Service. You are responsible for the accuracy and legality of the documents, FAQs, and website URLs you
            connect to your tenant workspace.
          </p>
          <p>
            Each business workspace is logically isolated. You may not attempt to access another tenant&apos;s
            knowledge base, conversations, or API credentials, nor use the Platform for unlawful or abusive automation.
          </p>
          <p>
            Subscriptions renew according to your chosen monthly or yearly billing cycle and may be managed at any time
            from your workspace Subscription settings.
          </p>
        </div>
        <Link href="/login" className="inline-block text-sm font-medium text-indigo-600 hover:underline">
          &larr; Back to Sign In
        </Link>
      </div>
    </div>
  );
}
