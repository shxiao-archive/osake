"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus, Search, Wine, X } from "lucide-react";
import { useUserState } from "@/context/UserStateContext";
import { COCKTAILS } from "@/data/cocktails";
import { INGREDIENTS } from "@/data/ingredients";
import { CATEGORY_META } from "@/lib/constants";
import { evaluateCocktailMatch, getDefaultRecipe } from "@/lib/matching";

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
}

export function SearchModal({ open, onClose }: SearchModalProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const { state, hydrated, isInBar, toggleBarIngredient } = useUserState();

  useEffect(() => {
    if (open) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const { matchedCocktails, matchedIngredients } = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return {
        matchedCocktails: COCKTAILS.slice(0, 6),
        matchedIngredients: INGREDIENTS.filter(
          (i) => i.category === "base-spirit" || i.category === "liqueur"
        ).slice(0, 5),
      };
    }

    const cocktails = COCKTAILS.filter((c) => {
      const hay = [c.name, c.name_zh, ...c.aliases, c.category, ...c.tags]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    }).slice(0, 7);

    const ingredients = INGREDIENTS.filter((i) => {
      const hay = [i.name, i.name_zh, ...i.aliases].join(" ").toLowerCase();
      return hay.includes(q);
    }).slice(0, 6);

    return { matchedCocktails: cocktails, matchedIngredients: ingredients };
  }, [query]);

  if (!open) return null;

  const hasBar = hydrated && state.myBarIngredientIds.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-16 backdrop-blur-sm sm:pt-24"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="全局搜索"
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-accent-border bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search input header */}
        <div className="flex items-center gap-3 border-b border-subtle px-4 py-3.5">
          <Search className="h-4.5 w-4.5 shrink-0 text-amber" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索鸡尾酒中文名、英文名、别名或原料（如 内格罗尼、Negroni、金巴利）…"
            className="w-full bg-transparent text-[15px] text-primary placeholder:text-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-secondary hover:bg-elevated hover:text-primary"
            aria-label="关闭搜索"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[65vh] overflow-y-auto p-3">
          {matchedCocktails.length === 0 && matchedIngredients.length === 0 ? (
            <div className="py-12 text-center text-sm text-secondary">
              未找到与「{query}」相关的鸡尾酒或原料
            </div>
          ) : (
            <div className="space-y-4">
              {matchedCocktails.length > 0 && (
                <div>
                  <div className="px-2.5 pb-1.5 text-[11px] font-medium tracking-wider text-muted uppercase">
                    {query ? "匹配鸡尾酒" : "热门经典"}
                  </div>
                  <div className="space-y-1">
                    {matchedCocktails.map((c) => {
                      const def = getDefaultRecipe(c);
                      const match = hasBar
                        ? evaluateCocktailMatch(
                            c,
                            state.myBarIngredientIds,
                            state.ignorePantry
                          )
                        : null;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            router.push(`/cocktails/${c.id}`);
                            onClose();
                          }}
                          className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-elevated"
                        >
                          <img
                            src={c.image.url}
                            alt={c.name_zh}
                            className="h-10 w-10 shrink-0 rounded-lg object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline gap-2">
                              <span className="font-serif-zh truncate text-sm font-medium text-primary">
                                {c.name_zh}
                              </span>
                              <span className="font-serif-en truncate text-xs italic text-secondary">
                                {c.name}
                              </span>
                            </div>
                            <div className="text-xs text-muted">
                              {c.category} · ~{def.estimated_abv}% ABV
                            </div>
                          </div>
                          {match && match.missingCount === 0 && (
                            <span className="shrink-0 rounded-full bg-emerald/25 px-2 py-0.5 text-[11px] text-[#9FE0BE]">
                              可做
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {matchedIngredients.length > 0 && (
                <div>
                  <div className="px-2.5 pb-1.5 text-[11px] font-medium tracking-wider text-muted uppercase">
                    {query ? "匹配原料" : "常用原料"}
                  </div>
                  <div className="space-y-1">
                    {matchedIngredients.map((ing) => {
                      const meta = CATEGORY_META[ing.category];
                      const inBar = hydrated && isInBar(ing.id);
                      return (
                        <div
                          key={ing.id}
                          className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition-colors hover:bg-elevated"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              router.push(`/ingredients/${ing.id}`);
                              onClose();
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                          >
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: meta.color }}
                            />
                            <div className="min-w-0">
                              <div className="flex items-baseline gap-2">
                                <span className="truncate text-sm text-primary">
                                  {ing.name_zh}
                                </span>
                                <span className="font-serif-en truncate text-xs italic text-secondary">
                                  {ing.name}
                                </span>
                              </div>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleBarIngredient(ing.id)}
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                              inBar
                                ? "border-emerald/50 bg-emerald/20 text-[#9FE0BE]"
                                : "border-subtle bg-canvas/60 text-secondary hover:border-accent-border hover:text-primary"
                            }`}
                          >
                            {inBar ? (
                              <>
                                <Check className="h-3 w-3" />
                                已在酒柜
                              </>
                            ) : (
                              <>
                                <Plus className="h-3 w-3" />
                                加入酒柜
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer hint */}
        <div className="flex items-center justify-between border-t border-subtle bg-canvas/50 px-4 py-2 text-[11px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Wine className="h-3 w-3 text-amber" />
            支持中英文酒名、别名与原料检索
          </span>
          <span>ESC 关闭</span>
        </div>
      </div>
    </div>
  );
}
