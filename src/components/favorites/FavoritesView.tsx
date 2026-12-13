"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Heart, NotebookPen, Star } from "lucide-react";
import { BackupControls } from "@/components/BackupControls";
import { CocktailCard } from "@/components/CocktailCard";
import { useCatalog } from "@/context/CatalogContext";
import { useUserState } from "@/context/UserStateContext";
import { evaluateCocktailMatch } from "@/lib/matching";
import type { CocktailJournalEntry, CocktailSummary } from "@/types/cocktail";

function formatDateShort(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}`;
}

export function FavoritesView({ cocktails }: { cocktails: CocktailSummary[] }) {
  const { state, hydrated } = useUserState();
  const { bar, hasBar } = useCatalog();
  const [activeTab, setActiveTab] = useState<"favorites" | "journal">("favorites");
  const [journalFilter, setJournalFilter] = useState<"all" | "made" | "noted">("all");
  const [onlyMakeable, setOnlyMakeable] = useState(false);
  const cocktailIds = useMemo(() => cocktails.map((c) => c.id), [cocktails]);
  const cocktailMap = useMemo(
    () => new Map(cocktails.map((c) => [c.id, c])),
    [cocktails]
  );

  const favCocktails = useMemo(() => {
    if (!hydrated) return [];
    const set = new Set(state.favoriteCocktailIds);
    const list = cocktails.filter((c) => set.has(c.id));
    if (!onlyMakeable) return list;
    return list.filter((c) => evaluateCocktailMatch(c, bar).missingCount === 0);
  }, [hydrated, cocktails, state.favoriteCocktailIds, bar, onlyMakeable]);

  const allJournalItems = useMemo(() => {
    if (!hydrated) return [];
    const entries = state.journal ?? {};
    const list: { cocktail: CocktailSummary; entry: CocktailJournalEntry }[] = [];
    for (const [id, entry] of Object.entries(entries)) {
      const cocktail = cocktailMap.get(id);
      if (!cocktail) continue;
      list.push({ cocktail, entry });
    }
    return list.sort((a, b) =>
      (b.entry.updatedAt || "").localeCompare(a.entry.updatedAt || "")
    );
  }, [hydrated, state.journal, cocktailMap]);

  const visibleJournalItems = useMemo(() => {
    return allJournalItems.filter(({ cocktail, entry }) => {
      if (journalFilter === "made" && !entry.made) return false;
      if (journalFilter === "noted" && !entry.note) return false;
      if (onlyMakeable && evaluateCocktailMatch(cocktail, bar).missingCount > 0) {
        return false;
      }
      return true;
    });
  }, [allJournalItems, journalFilter, onlyMakeable, bar]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-serif-zh text-2xl font-semibold text-primary">
            收藏与调酒记录
          </h1>
          <div className="inline-flex rounded-xl border border-subtle bg-surface p-1 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab("favorites")}
              aria-pressed={activeTab === "favorites"}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors ${
                activeTab === "favorites"
                  ? "bg-amber font-semibold text-canvas"
                  : "text-secondary hover:text-primary"
              }`}
            >
              <Heart className="h-3.5 w-3.5" />
              <span>我的收藏</span>
              <span
                className={`tabular-nums rounded-full px-1.5 py-0.5 text-[10px] ${
                  activeTab === "favorites"
                    ? "bg-canvas/20 text-canvas"
                    : "bg-canvas text-muted"
                }`}
              >
                {hydrated ? state.favoriteCocktailIds.length : "–"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("journal")}
              aria-pressed={activeTab === "journal"}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors ${
                activeTab === "journal"
                  ? "bg-amber font-semibold text-canvas"
                  : "text-secondary hover:text-primary"
              }`}
            >
              <NotebookPen className="h-3.5 w-3.5" />
              <span>调酒记录</span>
              <span
                className={`tabular-nums rounded-full px-1.5 py-0.5 text-[10px] ${
                  activeTab === "journal"
                    ? "bg-canvas/20 text-canvas"
                    : "bg-canvas text-muted"
                }`}
              >
                {hydrated ? allJournalItems.length : "–"}
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasBar && (
            <label className="mr-2 flex cursor-pointer items-center gap-2 text-xs text-secondary">
              <input
                type="checkbox"
                checked={onlyMakeable}
                onChange={(e) => setOnlyMakeable(e.target.checked)}
                className="h-3.5 w-3.5 accent-amber"
              />
              <span>仅看当前酒柜可做</span>
            </label>
          )}
          <BackupControls cocktailIds={cocktailIds} />
        </div>
      </div>

      {/* Journal sub-filters */}
      {activeTab === "journal" && hydrated && allJournalItems.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(
            [
              { id: "all", label: "全部记录" },
              { id: "made", label: "已调过" },
              { id: "noted", label: "有笔记" },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setJournalFilter(f.id)}
              aria-pressed={journalFilter === f.id}
              className={`rounded-full border px-3 py-1 transition-colors ${
                journalFilter === f.id
                  ? "border-amber bg-amber/20 font-medium text-amber"
                  : "border-subtle bg-surface text-secondary hover:border-accent-border hover:text-primary"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {!hydrated ? (
        // Skeleton until localStorage is read, so returning users never see the empty state flash.
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-72 animate-pulse rounded-xl border border-subtle bg-surface" />
          ))}
        </div>
      ) : activeTab === "favorites" ? (
        favCocktails.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-subtle bg-surface py-20 text-center">
            <Heart className="h-10 w-10 text-amber/60" />
            <h2 className="font-serif-zh mt-3 text-lg font-semibold text-primary">
              {onlyMakeable ? "收藏的酒款中暂无当前可做的" : "还没有收藏任何鸡尾酒"}
            </h2>
            <Link
              href="/cocktails"
              className="mt-5 rounded-xl bg-amber px-4 py-2 text-xs font-semibold text-canvas hover:bg-amber-hover"
            >
              去酒单探索逛逛
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {favCocktails.map((c) => (
              <CocktailCard key={c.id} cocktail={c} />
            ))}
          </div>
        )
      ) : visibleJournalItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-subtle bg-surface py-20 text-center">
          <NotebookPen className="h-10 w-10 text-amber/60" />
          <h2 className="font-serif-zh mt-3 text-lg font-semibold text-primary">
            {allJournalItems.length === 0
              ? "还没有任何调酒记录"
              : "当前筛选条件下暂无调酒记录"}
          </h2>
          <p className="mt-1.5 text-xs text-secondary">
            打开任意鸡尾酒配方页，即可打卡「已调过」、打星评分并写下你的私房笔记。
          </p>
          <Link
            href="/cocktails"
            className="mt-5 rounded-xl bg-amber px-4 py-2 text-xs font-semibold text-canvas hover:bg-amber-hover"
          >
            去酒单探索逛逛
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {visibleJournalItems.map(({ cocktail, entry }) => (
            <div key={cocktail.id} className="flex flex-col gap-2">
              <CocktailCard cocktail={cocktail} />
              <Link
                href={`/cocktails/${cocktail.id}`}
                className="space-y-1.5 rounded-xl border border-subtle bg-surface/90 p-3 text-xs transition-colors hover:border-accent-border"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {entry.made ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9FE0BE]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      已调过{entry.madeAt ? ` · ${formatDateShort(entry.madeAt)}` : ""}
                    </span>
                  ) : (
                    <span className="text-[11px] text-muted">未打卡</span>
                  )}
                  {entry.rating && (
                    <span className="tabular-nums inline-flex items-center gap-0.5 font-medium text-amber">
                      <Star className="h-3.5 w-3.5 fill-amber text-amber" />
                      {entry.rating}.0
                    </span>
                  )}
                </div>
                {entry.note && (
                  <p className="line-clamp-2 text-[11.5px] leading-relaxed text-secondary">
                    {entry.note}
                  </p>
                )}
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
