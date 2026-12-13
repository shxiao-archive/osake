"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Dices, Loader2, RefreshCw, Sparkles, X } from "lucide-react";
import { useCatalog } from "@/context/CatalogContext";
import { fetchCocktailSummaries, getCachedCocktailSummaries } from "@/lib/client-catalog";
import { FLAVOR_TAG_MAP, GLASS_LABELS, METHOD_SHORT, QUICK_BASE_SPIRITS } from "@/lib/constants";
import {
  evaluateCocktailMatch,
  getAncestorIds,
  getDefaultRecipe,
  pickRandomCocktail,
} from "@/lib/matching";
import type { CocktailSummary } from "@/types/cocktail";

interface RandomPickerModalProps {
  open: boolean;
  onClose: () => void;
  /** Optional already-loaded summaries (e.g. from MyBarView); fetched on demand when omitted. */
  cocktails?: CocktailSummary[];
}

export function RandomPickerModal({ open, onClose, cocktails }: RandomPickerModalProps) {
  const { bar, hasBar, ingredientMap } = useCatalog();
  const [loadedCocktails, setLoadedCocktails] = useState<CocktailSummary[]>(
    () => cocktails ?? getCachedCocktailSummaries() ?? []
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scope, setScope] = useState<"makeable" | "all">("all");
  const [spiritId, setSpiritId] = useState<string>("all");
  const [picked, setPicked] = useState<CocktailSummary | null>(null);

  const catalog = cocktails ?? loadedCocktails;

  // Load summaries on demand when opened without preloaded cocktails (e.g. Home page).
  useEffect(() => {
    if (!open || cocktails || loadedCocktails.length > 0) return;
    let active = true;
    setLoading(true);
    setError(null);
    fetchCocktailSummaries()
      .then((list) => {
        if (active) setLoadedCocktails(list);
      })
      .catch(() => {
        if (active) setError("加载酒单失败，请稍后重试。");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, cocktails, loadedCocktails.length]);

  const makeableList = useMemo(() => {
    if (!hasBar || catalog.length === 0) return [];
    return catalog.filter((c) => evaluateCocktailMatch(c, bar).missingCount === 0);
  }, [hasBar, catalog, bar]);

  // Default to "makeable" when opening if the user's bar can make at least one drink.
  useEffect(() => {
    if (!open) return;
    setScope(hasBar && makeableList.length > 0 ? "makeable" : "all");
    setSpiritId("all");
  }, [open, hasBar, makeableList.length]);

  const candidates = useMemo(() => {
    const basePool = scope === "makeable" ? makeableList : catalog;
    if (spiritId === "all") return basePool;
    return basePool.filter((c) => {
      if (spiritId === "non-alcoholic") {
        return getDefaultRecipe(c).estimated_abv === 0 || c.base_spirit_id === "non-alcoholic";
      }
      if (!c.base_spirit_id) return false;
      return getAncestorIds(c.base_spirit_id, ingredientMap).includes(spiritId);
    });
  }, [scope, makeableList, catalog, spiritId, ingredientMap]);

  const roll = useCallback(
    (excludeId?: string) => {
      setPicked(pickRandomCocktail(candidates, excludeId));
    },
    [candidates]
  );

  // Pick automatically when modal opens or filter criteria change.
  useEffect(() => {
    if (!open || loading) return;
    setPicked(pickRandomCocktail(candidates));
  }, [open, loading, candidates]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const pickedMatch = picked && hasBar ? evaluateCocktailMatch(picked, bar) : null;
  const pickedRecipe = picked
    ? pickedMatch
      ? pickedMatch.matchedRecipe
      : getDefaultRecipe(picked)
    : null;
  const baseSpiritName = picked?.base_spirit_id
    ? ingredientMap[picked.base_spirit_id]?.name_zh ?? "复合基酒"
    : "无酒精";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="random-picker-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="speakeasy-modal w-full max-w-md overflow-hidden rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-2">
            <Dices className="h-4.5 w-4.5 text-amber" />
            <h2 id="random-picker-title" className="font-serif-zh text-lg font-semibold text-primary">
              今晚喝什么
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="rounded-lg p-1.5 text-muted transition-colors hover:bg-white/[0.07] hover:text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scope & Spirit Filters */}
        <div className="space-y-2.5 border-b border-white/[0.08] bg-canvas/35 px-5 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-white/[0.08] bg-canvas/70 p-0.5 text-xs">
              <button
                type="button"
                disabled={makeableList.length === 0}
                onClick={() => setScope("makeable")}
                aria-pressed={scope === "makeable"}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                  scope === "makeable"
                    ? "bg-amber text-canvas"
                    : "text-secondary hover:text-primary"
                }`}
              >
                酒柜可做（{makeableList.length}）
              </button>
              <button
                type="button"
                onClick={() => setScope("all")}
                aria-pressed={scope === "all"}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  scope === "all"
                    ? "bg-amber text-canvas"
                    : "text-secondary hover:text-primary"
                }`}
              >
                全站随机
              </button>
            </div>
            <span className="tabular-nums text-[11px] text-muted">
              候选 {candidates.length} 款
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSpiritId("all")}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] transition-colors ${
                spiritId === "all"
                  ? "border-amber/70 bg-amber/[0.18] font-medium text-amber"
                  : "border-white/[0.08] bg-white/[0.035] text-secondary hover:border-accent-border hover:text-primary"
              }`}
            >
              不限基酒
            </button>
            {QUICK_BASE_SPIRITS.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => setSpiritId(sp.id)}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] transition-colors ${
                  spiritId === sp.id
                    ? "border-amber/70 bg-amber/[0.18] font-medium text-amber"
                    : "border-white/[0.08] bg-white/[0.035] text-secondary hover:border-accent-border hover:text-primary"
                }`}
              >
                {sp.label}
              </button>
            ))}
          </div>
        </div>

        {/* Result Body */}
        <div className="p-5">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-14 text-xs text-secondary">
              <Loader2 className="h-6 w-6 animate-spin text-amber" />
              <span className="mt-2">正在挑酒…</span>
            </div>
          ) : error ? (
            <p className="py-12 text-center text-xs text-terracotta">{error}</p>
          ) : !picked || !pickedRecipe ? (
            <div className="py-12 text-center text-xs text-secondary">
              当前筛选条件下暂无符合的鸡尾酒，试试切换「全站随机」或「不限基酒」。
            </div>
          ) : (
            <div className="space-y-4">
              <div className="overflow-hidden rounded-xl border border-white/[0.09] bg-canvas/55">
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-canvas">
                  <img
                    src={picked.image.url}
                    alt={picked.name_zh}
                    className="h-full w-full object-cover brightness-[0.92] contrast-[1.04]"
                  />
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(to top, rgba(11,14,13,0.9) 0%, rgba(11,14,13,0.22) 50%, rgba(8,11,10,0.25) 100%)",
                    }}
                  />
                  {pickedMatch && pickedMatch.missingCount === 0 && (
                    <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full border border-emerald/50 bg-emerald/85 px-2.5 py-0.5 text-[11px] font-medium text-primary backdrop-blur-md">
                      <Sparkles className="h-3 w-3 text-[#A8ECC8]" />
                      酒柜立即可做
                    </span>
                  )}
                  <div className="absolute right-3.5 bottom-3 left-3.5">
                    <h3 className="font-serif-zh text-xl font-semibold text-primary">
                      {picked.name_zh}
                    </h3>
                    {picked.name_zh !== picked.name && (
                      <p className="font-serif-en text-sm italic text-secondary">
                        {picked.name}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2.5 p-3.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-secondary">
                    <span className="font-medium text-amber">{baseSpiritName}</span>
                    <span className="text-muted/60">·</span>
                    <span>{METHOD_SHORT[pickedRecipe.method]}</span>
                    <span className="text-muted/60">·</span>
                    <span>{GLASS_LABELS[pickedRecipe.glass]}</span>
                  </div>

                  {picked.flavor_notes.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {picked.flavor_notes.slice(0, 4).map((fid) => {
                        const meta = FLAVOR_TAG_MAP[fid];
                        if (!meta) return null;
                        return (
                          <span
                            key={fid}
                            className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[10.5px] text-secondary"
                          >
                            {meta.label}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  <p className="text-xs text-muted">
                    原料：
                    {pickedRecipe.ingredients
                      .filter((ri) => !ri.is_optional)
                      .slice(0, 5)
                      .map((ri) => ingredientMap[ri.ingredient_id]?.name_zh ?? ri.ingredient_id)
                      .join(" · ")}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => roll(picked.id)}
                  disabled={candidates.length <= 1}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.09] bg-canvas/65 px-4 py-2.5 text-xs font-medium text-primary transition-all duration-200 hover:border-accent-border hover:bg-white/[0.06] disabled:opacity-40"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  换一杯
                </button>
                <Link
                  href={`/cocktails/${picked.id}`}
                  onClick={onClose}
                  className="speakeasy-btn-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold"
                >
                  查看配方
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
