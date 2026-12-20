"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Dices, Search, Sparkles, Wine } from "lucide-react";
import { CocktailCard } from "@/components/CocktailCard";
import { RandomPickerModal } from "@/components/RandomPickerModal";
import { useCatalog } from "@/context/CatalogContext";
import { useUserState } from "@/context/UserStateContext";
import { fetchCocktailSummaries, getCachedCocktailSummaries } from "@/lib/client-catalog";
import { useHistoryState } from "@/lib/history-state";
import { QUICK_BASE_SPIRITS } from "@/lib/constants";
import { evaluateCocktailMatch } from "@/lib/matching";
import type { CocktailSummary } from "@/types/cocktail";

const QUICK_TAGS = [
  {
    label: "3 原料快手",
    en: "Three-Ingredient",
    href: `/cocktails?tag=${encodeURIComponent("3 原料快手")}`,
  },
  { label: "气泡清爽", en: "Effervescent", href: "/cocktails?flavor=effervescent" },
  { label: "苦甜草本", en: "Bittersweet", href: "/cocktails?flavor=bittersweet,herbal" },
  { label: "烈酒主导", en: "Spirit-Forward", href: "/cocktails?flavor=spirit-forward" },
  { label: "柑橘酸爽", en: "Bright Citrus", href: "/cocktails?flavor=citrus,tart" },
  { label: "香料辛香", en: "Warm Spiced", href: "/cocktails?flavor=spiced" },
];

export function HomeView({
  totalCount,
  featuredCocktails,
}: {
  totalCount: number;
  featuredCocktails: CocktailSummary[];
}) {
  const router = useRouter();
  const [searchText, setSearchText] = useHistoryState("search", "");
  const [randomOpen, setRandomOpen] = useState(false);
  const [allCocktails, setAllCocktails] = useState<CocktailSummary[] | null>(
    () => getCachedCocktailSummaries()
  );
  const { state } = useUserState();
  const { bar, hasBar } = useCatalog();

  // Only fetch the full slim summaries list on demand when the user actually has a bar.
  useEffect(() => {
    if (!hasBar || allCocktails !== null) return;
    let active = true;
    fetchCocktailSummaries()
      .then((list) => {
        if (active) setAllCocktails(list);
      })
      .catch(() => {
        // Fallback silently; My Bar page still computes the full list server-side.
      });
    return () => {
      active = false;
    };
  }, [hasBar, allCocktails]);

  const { makeableList, missingOneCount } = useMemo(() => {
    if (!hasBar || !allCocktails) return { makeableList: [], missingOneCount: 0 };
    const makeable: CocktailSummary[] = [];
    let miss1 = 0;
    for (const c of allCocktails) {
      const res = evaluateCocktailMatch(c, bar);
      if (res.missingCount === 0) makeable.push(c);
      else if (res.missingCount === 1) miss1 += 1;
    }
    return { makeableList: makeable, missingOneCount: miss1 };
  }, [hasBar, allCocktails, bar]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim();
    router.push(q ? `/cocktails?q=${encodeURIComponent(q)}` : "/cocktails");
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      {/* Compact top utility strip */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Compact Search & Positioning */}
        <div className="speakeasy-panel relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl p-5 sm:p-6 lg:col-span-7">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-20 -left-16 h-48 w-72 rounded-full bg-amber/[0.08] blur-3xl"
          />
          <div className="relative flex flex-wrap items-center justify-between gap-2">
            <h1 className="font-serif-zh text-2xl font-semibold text-primary sm:text-[28px]">
              今晚想调一杯什么？
            </h1>
            <button
              type="button"
              onClick={() => setRandomOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-accent-border/80 bg-amber/[0.11] px-3 py-1.5 text-xs font-medium text-amber backdrop-blur-md transition-all duration-200 hover:border-amber/70 hover:bg-amber/[0.2] hover:shadow-[0_0_20px_-6px_rgba(216,167,96,0.45)]"
            >
              <Dices className="h-3.5 w-3.5" />
              随机来一杯
            </button>
          </div>

          <form onSubmit={handleSearchSubmit} className="relative space-y-3">
            <div className="speakeasy-input flex items-center gap-2 rounded-xl px-3.5 py-2.5">
              <Search className="h-4.5 w-4.5 shrink-0 text-amber" />
              <input
                type="search"
                aria-label="搜索鸡尾酒或原料"
                maxLength={100}
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="搜索鸡尾酒或原料…"
                className="w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
              />
              <button
                type="submit"
                className="speakeasy-btn-primary shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold"
              >
                搜索
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-muted">热搜：</span>
              {["内格罗尼", "威士忌酸", "金巴利", "干马天尼", "青霉素"].map(
                (term) => (
                  <Link
                    key={term}
                    href={`/cocktails?q=${encodeURIComponent(term)}`}
                    className="rounded-full bg-white/[0.05] px-2.5 py-0.5 text-secondary transition-colors duration-200 hover:bg-amber/[0.14] hover:text-amber"
                  >
                    {term}
                  </Link>
                )
              )}
            </div>
          </form>
        </div>

        {/* Right: My Bar status summary card */}
        <div className="speakeasy-panel-warm relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-amber">
                <Wine className="h-3.5 w-3.5" />
                我的酒柜
              </span>
              {hasBar ? (
                <div className="mt-2 space-y-1">
                  {allCocktails === null ? (
                    <div className="font-serif-zh text-xl font-semibold text-primary">
                      正在匹配可调酒单…
                    </div>
                  ) : (
                    <div className="font-serif-zh text-xl font-semibold text-primary">
                      立即可调{" "}
                      <span className="tabular-nums text-amber drop-shadow-[0_0_12px_rgba(216,167,96,0.35)]">
                        {makeableList.length}
                      </span>{" "}
                      款鸡尾酒
                    </div>
                  )}
                  <p className="text-xs text-secondary">
                    已选{" "}
                    <strong className="tabular-nums text-primary">
                      {state.myBarIngredientIds.length}
                    </strong>{" "}
                    样
                    {allCocktails !== null && (
                      <>
                        {" "}
                        · 缺 1 样可调{" "}
                        <strong className="tabular-nums text-primary">
                          {missingOneCount}
                        </strong>{" "}
                        款
                      </>
                    )}
                  </p>
                </div>
              ) : (
                <div className="mt-2 space-y-1">
                  <div className="font-serif-zh text-xl font-semibold text-primary">
                    勾选现有原料
                  </div>
                  <p className="text-xs text-secondary/90">
                    按家里瓶瓶罐罐实时匹配今晚可调酒单
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/my-bar"
              className="speakeasy-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              {hasBar ? "查看可调酒单" : "打开我的酒柜"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/ingredients"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-canvas/45 px-3.5 py-2 text-xs text-secondary backdrop-blur-md transition-all duration-200 hover:border-accent-border hover:bg-canvas/70 hover:text-primary"
            >
              原料百科
            </Link>
          </div>
        </div>
      </section>

      {/* Quick base spirits & flavor entries */}
      <section className="space-y-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-muted">按基酒：</span>
          {QUICK_BASE_SPIRITS.map((sp) => (
            <Link
              key={sp.id}
              href={`/cocktails?spirit=${sp.id}`}
              className="group inline-flex items-baseline gap-1.5 rounded-full border border-white/[0.08] bg-surface/55 px-3.5 py-1.5 text-xs backdrop-blur-md transition-all duration-200 hover:border-accent-border hover:bg-amber/[0.1] hover:shadow-[0_0_20px_-8px_rgba(216,167,96,0.45)]"
            >
              <span className="font-medium text-primary transition-colors group-hover:text-amber">
                {sp.label}
              </span>
              <span className="font-serif-en text-[11.5px] italic text-muted transition-colors group-hover:text-amber/75">
                {sp.en}
              </span>
            </Link>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {QUICK_TAGS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="speakeasy-tile group rounded-xl px-3.5 py-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-primary transition-colors group-hover:text-amber">
                  {item.label}
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-amber" />
              </div>
              <p className="font-serif-en mt-0.5 truncate text-[12px] italic text-muted transition-colors group-hover:text-amber/75">
                {item.en}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Conditional: Makeable tonight strip */}
      {hasBar && makeableList.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#A4E8C4]" />
              <h2 className="font-serif-zh text-lg font-semibold text-primary">
                今晚立即可做
              </h2>
              <span className="tabular-nums rounded-full bg-emerald/20 px-2.5 py-0.5 text-xs text-[#A4E8C4] ring-1 ring-emerald/35">
                {makeableList.length} 款
              </span>
            </div>
            <Link
              href="/my-bar"
              className="inline-flex items-center gap-1 text-xs text-amber transition-colors hover:text-amber-hover"
            >
              全部可做清单
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {makeableList.slice(0, 4).map((cocktail) => (
              <CocktailCard key={cocktail.id} cocktail={cocktail} />
            ))}
          </div>
        </section>
      )}

      {/* Curated classics */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-serif-zh text-lg font-semibold text-primary">
              精选经典酒单
            </h2>
            <span className="font-serif-en hidden text-sm italic text-muted sm:inline">
              House Selection
            </span>
          </div>
          <Link
            href="/cocktails"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-surface/60 px-3 py-1.5 text-xs text-primary backdrop-blur-md transition-all duration-200 hover:border-accent-border hover:bg-amber/[0.1] hover:text-amber hover:shadow-[0_0_20px_-8px_rgba(216,167,96,0.4)]"
          >
            浏览全部 {totalCount} 款
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {featuredCocktails.map((cocktail) => (
            <CocktailCard key={cocktail.id} cocktail={cocktail} />
          ))}
        </div>
      </section>

      <RandomPickerModal
        open={randomOpen}
        onClose={() => setRandomOpen(false)}
        cocktails={allCocktails ?? undefined}
      />
    </div>
  );
}
