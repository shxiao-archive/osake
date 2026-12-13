import Link from "next/link";

const FOOTER_LINKS = [
  { href: "/cocktails", label: "酒单探索" },
  { href: "/my-bar", label: "我的酒柜" },
  { href: "/ingredients", label: "原料百科" },
  { href: "/favorites", label: "收藏与记录" },
];

export function Footer({
  cocktailCount,
  ingredientCount,
}: {
  cocktailCount: number;
  ingredientCount: number;
}) {
  return (
    <footer className="mt-10 pb-20 md:pb-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="speakeasy-hairline" aria-hidden />
        <div className="flex flex-col gap-4 py-7 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <Link
              href="/"
              className="font-serif-en text-lg font-semibold tracking-[0.08em] text-amber/90 transition-colors hover:text-amber"
            >
              Osake
            </Link>
            <span className="text-muted/50" aria-hidden>
              ·
            </span>
            <span className="text-secondary/85">居家调酒志 & 中文鸡尾酒配方库</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <nav aria-label="页脚导航" className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {FOOTER_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="text-secondary/80 transition-colors hover:text-amber"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <span className="hidden text-muted/40 sm:inline" aria-hidden>
              |
            </span>
            <span className="tabular-nums text-[11px] text-muted">
              收录 {cocktailCount} 款配方 · {ingredientCount} 种原料
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
