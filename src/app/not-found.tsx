import Link from "next/link";
import { ArrowLeft, Wine } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-24 text-center">
      <div className="speakeasy-panel-warm flex h-14 w-14 items-center justify-center rounded-2xl text-amber">
        <Wine className="h-7 w-7" />
      </div>
      <p className="font-serif-en mt-5 text-sm tracking-[0.2em] text-amber uppercase">
        404 · Not Found
      </p>
      <h1 className="font-serif-zh mt-2 text-2xl font-semibold text-primary sm:text-3xl">
        酒单上暂时没有这一页
      </h1>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="speakeasy-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          返回首页
        </Link>
        <Link
          href="/cocktails"
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-surface/65 px-4 py-2 text-xs text-primary backdrop-blur-md transition-all hover:border-accent-border hover:text-amber"
        >
          浏览全部酒单
        </Link>
      </div>
    </div>
  );
}
