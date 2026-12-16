import { Bot } from "lucide-react";
import Link from "next/link";

export function BrandLogo({
  href = "/",
  light = false,
}: {
  href?: string;
  light?: boolean;
}) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 font-bold tracking-tight">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/20">
        <Bot className="h-5 w-5" />
      </div>
      <span className={`text-xl ${light ? "text-white" : "text-slate-900"}`}>
        Aether<span className={light ? "text-indigo-200" : "text-indigo-600"}>Bot</span>
      </span>
    </Link>
  );
}
