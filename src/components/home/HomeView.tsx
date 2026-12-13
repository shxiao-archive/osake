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
import { QUICK_BASE_SPIRITS } from "@/lib/constants";
import { evaluateCocktailMatch } from "@/lib/matching";
import type { CocktailSummary } from "@/types/cocktail";

const QUICK_TAGS = [
  { label: "3 原料快手", href: `/cocktails?tag=${encodeURIComponent("3 原料快手")}` },
  { label: "气泡清爽", href: "/cocktails?flavor=effervescent" },
  { label: "苦甜草本", href: "/cocktails?flavor=bittersweet,herbal" },
  { label: "烈酒主导", href: "/cocktails?flavor=spirit-forward" },
  { label: "柑橘酸爽", href: "/cocktails?flavor=citrus,tart" },
  { label: "香料辛香", href: "/cocktails?flavor=spiced" },
];

export function HomeView({
  totalCount,
  featuredCocktails,
}: {
  totalCount: number;
  featuredCocktails: CocktailSummary[];
}) {
  const router = useRouter();
  const [searchText, setSearchText] = useState("");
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
      <section className="grid gap-4 lg:grid-cols-12">
        {/* Left: Compact Search & Positioning */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-subtle bg-surface p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="font-serif-zh text-2xl font-semibold text-primary sm:text-[28px]">
              今晚想调一杯什么？
            </h1>
            <button
              type="button"
              onClick={() => setRandomOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-accent-border bg-amber/12 px-3 py-1.5 text-xs font-medium text-amber transition-colors hover:bg-amber/22"
            >
              <Dices className="h-3.5 w-3.5" />
              随机来一杯
            </button>
          </div>

          <form onSubmit={handleSearchSubmit} className="space-y-2.5">
            <div className="flex items-center gap-2 rounded-xl border border-subtle bg-canvas px-3.5 py-2.5 focus-within:border-accent-border">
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
                className="shrink-0 rounded-lg bg-amber px-3.5 py-1.5 text-xs font-semibold text-canvas transition-colors hover:bg-amber-hover"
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
                    className="rounded-full border border-subtle bg-elevated/60 px-2.5 py-0.5 text-secondary transition-colors hover:border-accent-border hover:text-primary"
                  >
                    {term}
                  </Link>
                )
              )}
            </div>
          </form>
        </div>

        {/* Right: My Bar status summary card */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-accent-border/60 bg-gradient-to-br from-surface via-surface to-[#1B2420] p-5 lg:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber">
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
                      <span className="tabular-nums text-amber">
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
                <div className="mt-2">
                  <div className="font-serif-zh text-xl font-semibold text-primary">
                    勾选现有原料
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/my-bar"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber px-4 py-2 text-xs font-semibold text-canvas transition-colors hover:bg-amber-hover"
            >
              {hasBar ? "查看可调酒单" : "打开我的酒柜"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/ingredients"
              className="inline-flex items-center gap-1.5 rounded-xl border border-subtle bg-canvas/50 px-3.5 py-2 text-xs text-secondary transition-colors hover:border-accent-border hover:text-primary"
            >
              原料百科
            </Link>
          </div>
        </div>
      </section>

      {/* Quick base spirits & flavor entries */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-muted">按基酒：</span>
          {QUICK_BASE_SPIRITS.map((sp) => (
            <Link
              key={sp.id}
              href={`/cocktails?spirit=${sp.id}`}
              className="inline-flex items-baseline gap-1.5 rounded-full border border-subtle bg-surface px-3.5 py-1.5 text-xs transition-colors hover:border-accent-border hover:bg-elevated"
            >
              <span className="font-medium text-primary">{sp.label}</span>
              <span className="font-serif-en text-[11px] italic text-muted">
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
              className="group rounded-xl border border-subtle bg-surface/80 p-3 transition-colors hover:border-accent-border hover:bg-elevated"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-primary group-hover:text-amber">
                  {item.label}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-amber" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Conditional: Makeable tonight strip */}
      {hasBar && makeableList.length > 0 && (
        <section className="space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#9FE0BE]" />
              <h2 className="font-serif-zh text-lg font-semibold text-primary">
                今晚立即可做
              </h2>
              <span className="tabular-nums rounded-full bg-emerald/20 px-2 py-0.5 text-xs text-[#9FE0BE]">
                {makeableList.length} 款
              </span>
            </div>
            <Link
              href="/my-bar"
              className="inline-flex items-center gap-1 text-xs text-amber hover:text-amber-hover"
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
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="font-serif-zh text-lg font-semibold text-primary">
            精选经典酒单
          </h2>
          <Link
            href="/cocktails"
            className="inline-flex items-center gap-1 rounded-lg border border-subtle bg-surface px-3 py-1.5 text-xs text-primary transition-colors hover:border-accent-border hover:text-amber"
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
