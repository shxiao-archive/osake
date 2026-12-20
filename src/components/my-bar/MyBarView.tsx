"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Dices,
  Link2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wine,
  X,
} from "lucide-react";
import { BackupControls } from "@/components/BackupControls";
import { BarSyncModal } from "@/components/BarSyncModal";
import { CocktailCard } from "@/components/CocktailCard";
import { RandomPickerModal } from "@/components/RandomPickerModal";
import { useCatalog } from "@/context/CatalogContext";
import { useUserState } from "@/context/UserStateContext";
import { decodeBarSyncPayload, type DecodedBarSync } from "@/lib/bar-sync";
import { useHistoryState } from "@/lib/history-state";
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  STARTER_BAR_PRESETS,
} from "@/lib/constants";
import {
  computePurchaseRecommendations,
  evaluateCocktailMatch,
} from "@/lib/matching";
import type { CocktailMatchResult, CocktailSummary, IngredientSummary } from "@/types/cocktail";

function IngredientTreeRow({
  ingredient,
  depth,
  childrenOf,
  selectedIds,
  onToggle,
}: {
  ingredient: IngredientSummary;
  depth: number;
  childrenOf: Map<string, IngredientSummary[]>;
  selectedIds: Set<string>;
  onToggle: (id: string) => void;
}) {
  const children = childrenOf.get(ingredient.id) ?? [];
  const checked = selectedIds.has(ingredient.id);
  const meta = CATEGORY_META[ingredient.category];

  return (
    <div>
      <button
        type="button"
        onClick={() => onToggle(ingredient.id)}
        role="checkbox"
        aria-checked={checked}
        style={{ paddingLeft: `${depth * 16 + 10}px` }}
        className={`flex w-full items-center justify-between gap-2 rounded-lg py-1.5 pr-2.5 text-left text-xs transition-colors ${
          checked
            ? "bg-amber/[0.15] text-primary"
            : "text-secondary hover:bg-white/[0.045] hover:text-primary"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
              checked
                ? "border-amber bg-amber text-canvas"
                : "border-white/[0.12] bg-canvas/70"
            }`}
          >
            {checked && <Check className="h-3 w-3 stroke-[3]" />}
          </span>
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: meta.color }}
          />
          <span className="font-medium">{ingredient.name_zh}</span>
          {ingredient.name_zh !== ingredient.name && (
            <span className="font-serif-en hidden truncate text-[11px] italic text-muted sm:inline">
              {ingredient.name}
            </span>
          )}
        </div>
        {ingredient.abv > 0 && (
          <span className="tabular-nums shrink-0 text-[10.5px] text-muted">
            {ingredient.abv}%
          </span>
        )}
      </button>

      {children.length > 0 && (
        <div className="mt-0.5 ml-4 space-y-0.5 border-l border-white/[0.07]">
          {children.map((child) => (
            <IngredientTreeRow
              key={child.id}
              ingredient={child}
              depth={depth + 1}
              childrenOf={childrenOf}
              selectedIds={selectedIds}
              onToggle={onToggle}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function MyBarView({ cocktails }: { cocktails: CocktailSummary[] }) {
  const {
    state,
    hydrated,
    setIgnorePantry,
    toggleBarIngredient,
    setBarIngredients,
    clearBar,
  } = useUserState();
  const { ingredients, ingredientMap, bar, hasBar } = useCatalog();
  const cocktailIds = useMemo(() => cocktails.map((c) => c.id), [cocktails]);
  const childrenOf = useMemo(() => {
    const map = new Map<string, IngredientSummary[]>();
    for (const i of ingredients) {
      if (i.parent_id) map.set(i.parent_id, [...(map.get(i.parent_id) ?? []), i]);
    }
    return map;
  }, [ingredients]);

  const [ingQuery, setIngQuery] = useHistoryState("ingQuery", "");
  const [expandedCats, setExpandedCats] = useHistoryState<Record<string, boolean>>("expandedCats", {
    "base-spirit": true,
    liqueur: true,
    "fortified-wine": true,
    juice: true,
    syrup: false,
    bitters: false,
    mixer: false,
    pantry: false,
  });
  const [resultTab, setResultTab] = useHistoryState<"makeable" | "miss1" | "miss2">(
    "resultTab",
    "makeable"
  );
  const [mobilePane, setMobilePane] = useHistoryState<"picker" | "results">("mobilePane", "picker");
  const [expandedRecId, setExpandedRecId] = useHistoryState<string | null>("expandedRec", null);
  const [syncOpen, setSyncOpen] = useState(false);
  const [incomingSync, setIncomingSync] = useState<DecodedBarSync | null>(null);
  const [randomOpen, setRandomOpen] = useState(false);

  const validIngredientIds = useMemo(
    () => new Set(ingredients.map((i) => i.id)),
    [ingredients]
  );

  // Detect `#sync=...` hash when opening a cross-device bar sync link.
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash || !hash.includes("sync=")) return;
    const decoded = decodeBarSyncPayload(hash, validIngredientIds);
    if (decoded) {
      setIncomingSync(decoded);
      setSyncOpen(true);
    }
    window.history.replaceState(
      null,
      "",
      window.location.pathname + window.location.search
    );
  }, [validIngredientIds]);

  const selectedSet = useMemo(
    () => new Set(hydrated ? state.myBarIngredientIds : []),
    [hydrated, state.myBarIngredientIds]
  );

  const { makeable, missingOne, missingTwo } = useMemo(() => {
    const m0: CocktailMatchResult<CocktailSummary>[] = [];
    const m1: CocktailMatchResult<CocktailSummary>[] = [];
    const m2: CocktailMatchResult<CocktailSummary>[] = [];
    for (const c of cocktails) {
      const res = evaluateCocktailMatch(c, bar);
      if (res.missingCount === 0) m0.push(res);
      else if (res.missingCount === 1) m1.push(res);
      else if (res.missingCount === 2) m2.push(res);
    }
    return { makeable: m0, missingOne: m1, missingTwo: m2 };
  }, [cocktails, bar]);

  const recommendations = useMemo(
    () => (hasBar ? computePurchaseRecommendations(cocktails, bar, 5) : []),
    [hasBar, cocktails, bar]
  );

  const filteredFlatIngredients = useMemo(() => {
    const q = ingQuery.trim().toLowerCase();
    if (!q) return null;
    return ingredients.filter((i) =>
      [i.name, i.name_zh, ...i.aliases].join(" ").toLowerCase().includes(q)
    );
  }, [ingredients, ingQuery]);

  const activeResultList =
    resultTab === "makeable"
      ? makeable
      : resultTab === "miss1"
        ? missingOne
        : missingTwo;

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-zh text-2xl font-semibold text-primary">
            我的酒柜
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRandomOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-accent-border/80 bg-amber/[0.12] px-3 py-1.5 text-xs font-medium text-amber backdrop-blur-md transition-all duration-200 hover:border-amber hover:bg-amber/[0.2] hover:shadow-[0_0_18px_-6px_rgba(216,167,96,0.45)]"
          >
            <Dices className="h-3.5 w-3.5" />
            今晚喝什么
          </button>
          <button
            type="button"
            onClick={() => {
              setIncomingSync(null);
              setSyncOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-surface/65 px-3 py-1.5 text-xs text-secondary backdrop-blur-md transition-all duration-200 hover:border-accent-border hover:text-primary"
          >
            <Link2 className="h-3.5 w-3.5 text-amber" />
            跨设备同步
          </button>
        </div>

        {/* Mobile pane switcher */}
        <div className="speakeasy-panel grid w-full grid-cols-2 gap-1 rounded-xl p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobilePane("picker")}
            aria-pressed={mobilePane === "picker"}
            className={`rounded-lg py-2 text-xs font-medium transition-colors ${
              mobilePane === "picker"
                ? "bg-amber font-semibold text-canvas"
                : "text-secondary"
            }`}
          >
            挑选原料（{selectedSet.size}）
          </button>
          <button
            type="button"
            onClick={() => setMobilePane("results")}
            aria-pressed={mobilePane === "results"}
            className={`rounded-lg py-2 text-xs font-medium transition-colors ${
              mobilePane === "results"
                ? "bg-amber font-semibold text-canvas"
                : "text-secondary"
            }`}
          >
            可调酒单（{makeable.length}）
          </button>
        </div>
      </div>

      {/* Main dual-column layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Ingredient Picker (38% -> 5 cols) */}
        <section
          className={`speakeasy-panel space-y-4 rounded-2xl p-4 lg:sticky lg:top-20 lg:col-span-5 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto ${
            mobilePane === "picker" ? "block" : "hidden lg:block"
          }`}
        >
          {/* Starter presets */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-secondary">快捷预设</span>
              {selectedSet.size > 0 && (
                <button
                  type="button"
                  onClick={clearBar}
                  className="inline-flex items-center gap-1 text-[11px] text-muted transition-colors hover:text-terracotta"
                >
                  <Trash2 className="h-3 w-3" />
                  清空酒柜
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {STARTER_BAR_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setBarIngredients(preset.ingredientIds)}
                  className="rounded-xl border border-white/[0.08] bg-canvas/45 p-2.5 text-left transition-all duration-200 hover:border-accent-border hover:bg-amber/[0.09] hover:shadow-[0_0_18px_-8px_rgba(216,167,96,0.4)]"
                >
                  <div className="text-xs font-medium text-amber">
                    {preset.name}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Selected tags summary */}
          {selectedSet.size > 0 && (
            <div className="space-y-1.5 rounded-xl border border-accent-border/45 bg-canvas/45 p-3">
              <div className="text-[11px] text-secondary">
                已选原料（{selectedSet.size}）
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Array.from(selectedSet).map((id) => {
                  const ing = ingredientMap[id];
                  if (!ing) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleBarIngredient(id)}
                      aria-label={`从酒柜移除${ing.name_zh}`}
                      className="inline-flex items-center gap-1 rounded-full border border-amber/40 bg-amber/[0.15] px-2.5 py-0.5 text-[11px] text-amber transition-colors hover:bg-amber/[0.26]"
                    >
                      {ing.name_zh}
                      <X className="h-3 w-3" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Search box */}
          <div className="speakeasy-input flex items-center gap-2 rounded-xl px-3 py-2">
            <Search className="h-4 w-4 shrink-0 text-amber/80" />
            <input
              type="search"
              aria-label="搜索原料"
              maxLength={100}
              value={ingQuery}
              onChange={(e) => setIngQuery(e.target.value)}
              placeholder="搜索原料…"
              className="w-full bg-transparent text-xs text-primary placeholder:text-muted focus:outline-none"
            />
            {ingQuery && (
              <button
                type="button"
                onClick={() => setIngQuery("")}
                aria-label="清空搜索"
                className="text-muted hover:text-primary"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Tree or Search results */}
          {filteredFlatIngredients ? (
            <div className="space-y-1">
              {filteredFlatIngredients.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted">
                  未找到匹配原料
                </p>
              ) : (
                filteredFlatIngredients.map((ing) => {
                  const checked = selectedSet.has(ing.id);
                  const meta = CATEGORY_META[ing.category];
                  return (
                    <button
                      key={ing.id}
                      type="button"
                      onClick={() => toggleBarIngredient(ing.id)}
                      role="checkbox"
                      aria-checked={checked}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                        checked
                          ? "bg-amber/[0.15] text-primary"
                          : "text-secondary hover:bg-white/[0.045]"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded border ${
                            checked
                              ? "border-amber bg-amber text-canvas"
                              : "border-white/[0.12] bg-canvas/70"
                          }`}
                        >
                          {checked && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: meta.color }}
                        />
                        <span>{ing.name_zh}</span>
                        <span className="font-serif-en italic text-muted">
                          {ing.name}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {CATEGORY_ORDER.map((cat) => {
                const roots = ingredients.filter(
                  (i) => i.category === cat && i.parent_id === null
                );
                if (roots.length === 0) return null;
                const meta = CATEGORY_META[cat];
                const isOpen = expandedCats[cat];
                const catCount = ingredients.filter(
                  (i) => i.category === cat && selectedSet.has(i.id)
                ).length;

                return (
                  <div
                    key={cat}
                    className="overflow-hidden rounded-xl border border-white/[0.07] bg-canvas/35"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCats({ ...expandedCats, [cat]: !expandedCats[cat] })
                      }
                      aria-expanded={isOpen}
                      aria-controls={`bar-cat-${cat}`}
                      className="flex w-full items-center justify-between px-3 py-2.5 text-xs font-medium text-primary transition-colors hover:bg-white/[0.04]"
                    >
                      <div className="flex items-center gap-2">
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 text-muted" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-muted" />
                        )}
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: meta.color }}
                        />
                        <span>{meta.label}</span>
                      </div>
                      {catCount > 0 && (
                        <span className="tabular-nums rounded-full bg-amber/20 px-2 py-0.5 text-[10.5px] text-amber">
                          已选 {catCount}
                        </span>
                      )}
                    </button>

                    {isOpen && (
                      <div id={`bar-cat-${cat}`} className="space-y-0.5 border-t border-white/[0.06] p-1.5">
                        {roots.map((root) => (
                          <IngredientTreeRow
                            key={root.id}
                            ingredient={root}
                            depth={0}
                            childrenOf={childrenOf}
                            selectedIds={selectedSet}
                            onToggle={toggleBarIngredient}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Export / Import JSON */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3 text-xs">
            <BackupControls cocktailIds={cocktailIds} />
          </div>
        </section>

        {/* Right: Matching Results & Purchase Recommendations (62% -> 7 cols) */}
        <section
          className={`space-y-5 lg:col-span-7 ${
            mobilePane === "results" ? "block" : "hidden lg:block"
          }`}
        >
          {/* Purchase recommendation card */}
          {recommendations.length > 0 && (
            <div className="speakeasy-panel-warm rounded-2xl p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber" />
                <h2 className="font-serif-zh text-base font-semibold text-primary">
                  再入手 1 瓶可解锁
                </h2>
              </div>

              <div className="mt-3.5 space-y-2">
                {recommendations.map((rec) => {
                  const expanded = expandedRecId === rec.ingredient.id;
                  const meta = CATEGORY_META[rec.ingredient.category];
                  return (
                    <div
                      key={rec.ingredient.id}
                      className="rounded-xl border border-white/[0.07] bg-canvas/50 px-3.5 py-2.5 transition-colors hover:border-accent-border/60"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedRecId(
                              expanded ? null : rec.ingredient.id
                            )
                          }
                          aria-expanded={expanded}
                          className="flex min-w-0 flex-1 basis-full items-center gap-2 text-left sm:basis-0"
                        >
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: meta.color }}
                          />
                          <span className="text-sm font-medium text-primary">
                            {rec.ingredient.name_zh}
                          </span>
                          <span className="tabular-nums shrink-0 rounded-full bg-amber/20 px-2 py-0.5 text-[11px] font-medium text-amber">
                            +{rec.unlocksCount} 款新酒
                          </span>
                        </button>

                        <div className="ml-auto flex shrink-0 items-center gap-1.5">
                          <Link
                            href={`/ingredients/${rec.ingredient.id}`}
                            aria-label={`查看${rec.ingredient.name_zh}原料详情`}
                            className="rounded-lg border border-white/[0.08] bg-surface/65 px-2 py-1 text-[11px] text-muted transition-colors hover:border-accent-border hover:text-primary"
                          >
                            详情
                          </Link>
                          <button
                            type="button"
                            onClick={() => toggleBarIngredient(rec.ingredient.id)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/[0.08] bg-surface/65 px-2.5 py-1 text-[11px] text-secondary transition-colors hover:border-accent-border hover:text-amber"
                          >
                            <Plus className="h-3 w-3" />
                            加入酒柜
                          </button>
                        </div>
                      </div>

                      {expanded && (
                        <div className="mt-2 flex flex-wrap gap-1.5 border-t border-white/[0.07] pt-2">
                          {rec.unlockedCocktails.map((c) => (
                            <Link
                              key={c.id}
                              href={`/cocktails/${c.id}`}
                              className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[11px] text-primary transition-colors hover:bg-amber/[0.16] hover:text-amber"
                            >
                              {c.name_zh}
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Result controls: Ignore pantry switch + 3-tier tabs */}
          <div className="speakeasy-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: "makeable", label: "立即可做", count: makeable.length },
                  { id: "miss1", label: "仅缺 1 样", count: missingOne.length },
                  { id: "miss2", label: "缺 2 样", count: missingTwo.length },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setResultTab(tab.id)}
                  aria-pressed={resultTab === tab.id}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition-colors ${
                    resultTab === tab.id
                      ? "bg-amber font-semibold text-canvas shadow-[0_0_14px_-4px_rgba(216,167,96,0.5)]"
                      : "text-secondary hover:bg-white/[0.05] hover:text-primary"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`tabular-nums rounded-full px-1.5 py-0.5 text-[10px] ${
                      resultTab === tab.id
                        ? "bg-canvas/20 text-canvas"
                        : "bg-canvas/70 text-muted"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-secondary">
              <input
                type="checkbox"
                checked={state.ignorePantry}
                onChange={(e) => setIgnorePantry(e.target.checked)}
                className="h-3.5 w-3.5 accent-amber"
              />
              <span>忽略基础常备品</span>
            </label>
          </div>

          {/* Empty bar or result grid */}
          {!hydrated ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2" aria-busy="true">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="speakeasy-panel h-72 animate-pulse rounded-2xl" />
              ))}
            </div>
          ) : selectedSet.size === 0 ? (
            <div className="speakeasy-panel flex flex-col items-center justify-center rounded-2xl px-6 py-16 text-center">
              <Wine className="h-10 w-10 text-amber/75" />
              <h3 className="font-serif-zh mt-3 text-lg font-semibold text-primary">
                你的酒柜还是空的
              </h3>
              <button
                type="button"
                onClick={() =>
                  setBarIngredients(STARTER_BAR_PRESETS[0].ingredientIds)
                }
                className="speakeasy-btn-primary mt-5 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                填入「{STARTER_BAR_PRESETS[0].name}」
              </button>
            </div>
          ) : activeResultList.length === 0 ? (
            <div className="speakeasy-panel rounded-2xl py-14 text-center text-sm text-secondary">
              暂无匹配酒款
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {activeResultList.map((res) => {
                const missNames = res.missingIngredientIds
                  .map((id) => ingredientMap[id]?.name_zh ?? id)
                  .join("、");
                return (
                  <CocktailCard
                    key={res.cocktail.id}
                    cocktail={res.cocktail}
                    missingLabel={
                      res.missingCount === 1 ? `缺：${missNames}` : undefined
                    }
                  />
                );
              })}
            </div>
          )}
        </section>
      </div>

      <BarSyncModal
        open={syncOpen}
        incomingSync={incomingSync}
        onClose={() => {
          setSyncOpen(false);
          setIncomingSync(null);
        }}
      />
      <RandomPickerModal
        open={randomOpen}
        onClose={() => setRandomOpen(false)}
        cocktails={cocktails}
      />
    </div>
  );
}
