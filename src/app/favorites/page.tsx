"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Download, Heart, Upload } from "lucide-react";
import { CocktailCard } from "@/components/CocktailCard";
import { useUserState } from "@/context/UserStateContext";
import { COCKTAILS } from "@/data/cocktails";
import { evaluateCocktailMatch } from "@/lib/matching";

export default function FavoritesPage() {
  const { state, hydrated, exportJson, importJson } = useUserState();
  const [onlyMakeable, setOnlyMakeable] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const favCocktails = useMemo(() => {
    if (!hydrated) return [];
    const set = new Set(state.favoriteCocktailIds);
    const list = COCKTAILS.filter((c) => set.has(c.id));
    if (!onlyMakeable) return list;
    return list.filter(
      (c) =>
        evaluateCocktailMatch(c, state.myBarIngredientIds, state.ignorePantry)
          .missingCount === 0
    );
  }, [
    hydrated,
    state.favoriteCocktailIds,
    state.myBarIngredientIds,
    state.ignorePantry,
    onlyMakeable,
  ]);

  const handleExport = () => {
    const blob = new Blob([exportJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `osake-backup-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = importJson(await file.text());
    setNotice(res.ok ? "数据已导入恢复！" : res.error ?? "导入失败");
    setTimeout(() => setNotice(null), 3000);
    e.target.value = "";
  };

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
              {hydrated ? state.favoriteCocktailIds.length : 0}
            </strong>{" "}
            款鸡尾酒，支持随时导出 JSON 备份。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hydrated && state.myBarIngredientIds.length > 0 && (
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
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-subtle bg-surface px-3 py-1.5 text-xs text-secondary hover:border-accent-border hover:text-primary"
          >
            <Download className="h-3.5 w-3.5" />
            导出备份
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-subtle bg-surface px-3 py-1.5 text-xs text-secondary hover:border-accent-border hover:text-primary"
          >
            <Upload className="h-3.5 w-3.5" />
            导入恢复
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            onChange={handleImport}
            className="hidden"
          />
          {notice && <span className="text-xs text-amber">{notice}</span>}
        </div>
      </div>

      {favCocktails.length === 0 ? (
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
