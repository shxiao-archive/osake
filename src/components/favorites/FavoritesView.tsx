"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { BackupControls } from "@/components/BackupControls";
import { CocktailCard } from "@/components/CocktailCard";
import { useCatalog } from "@/context/CatalogContext";
import { useUserState } from "@/context/UserStateContext";
import { evaluateCocktailMatch } from "@/lib/matching";
import type { CocktailSummary } from "@/types/cocktail";

export function FavoritesView({ cocktails }: { cocktails: CocktailSummary[] }) {
  const { state, hydrated } = useUserState();
  const { bar, hasBar } = useCatalog();
  const [onlyMakeable, setOnlyMakeable] = useState(false);
  const cocktailIds = useMemo(() => cocktails.map((c) => c.id), [cocktails]);

  const favCocktails = useMemo(() => {
    if (!hydrated) return [];
    const set = new Set(state.favoriteCocktailIds);
    const list = cocktails.filter((c) => set.has(c.id));
    if (!onlyMakeable) return list;
    return list.filter((c) => evaluateCocktailMatch(c, bar).missingCount === 0);
  }, [hydrated, cocktails, state.favoriteCocktailIds, bar, onlyMakeable]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-zh text-2xl font-semibold text-primary">
            我的收藏
          </h1>
          <p className="mt-1 text-xs text-secondary">
            本地已收藏{" "}
            <strong className="tabular-nums text-amber">
              {hydrated ? state.favoriteCocktailIds.length : "–"}
            </strong>{" "}
            款鸡尾酒，支持随时导出 JSON 备份。
          </p>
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

      {!hydrated ? (
        // Skeleton until localStorage is read, so returning users never see the empty state flash.
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-72 animate-pulse rounded-xl border border-subtle bg-surface" />
          ))}
        </div>
      ) : favCocktails.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-subtle bg-surface py-20 text-center">
          <Heart className="h-10 w-10 text-amber/60" />
          <h2 className="font-serif-zh mt-3 text-lg font-semibold text-primary">
            {onlyMakeable ? "收藏的酒款中暂无当前可做的" : "还没有收藏任何鸡尾酒"}
          </h2>
          <p className="mt-1 text-xs text-secondary">
            点击酒单卡片或详情页右上角的爱心，即可保存你的心头好。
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
          {favCocktails.map((c) => (
            <CocktailCard key={c.id} cocktail={c} />
          ))}
        </div>
      )}
    </div>
  );
}

