import Link from "next/link";
import { ArrowLeft, Wine } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-24 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-accent-border bg-surface text-amber">
        <Wine className="h-7 w-7" />
      </div>
      <p className="font-serif-en mt-5 text-sm tracking-widest text-amber uppercase">
        404 · Not Found
      </p>
      <h1 className="font-serif-zh mt-2 text-2xl font-semibold text-primary sm:text-3xl">
        酒单上暂时没有这一页
      </h1>
      <p className="mt-2 text-sm text-secondary">
        你访问的鸡尾酒或原料链接可能已移动，不妨回到酒单探索重新发现今晚的一杯。
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber px-4 py-2 text-xs font-semibold text-canvas transition-colors hover:bg-amber-hover"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          返回首页
        </Link>
        <Link
          href="/cocktails"
          className="inline-flex items-center gap-1.5 rounded-xl border border-subtle bg-surface px-4 py-2 text-xs text-primary transition-colors hover:border-accent-border hover:text-amber"
        >
          浏览全部酒单
        </Link>
      </div>
    </div>
  );
}
