"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { Check, GitBranch, LayoutGrid, Plus, Search, X } from "lucide-react";
import { useUserState } from "@/context/UserStateContext";
import { CATEGORY_META, CATEGORY_ORDER } from "@/lib/constants";
import { useHistoryState } from "@/lib/history-state";
import type { Ingredient, IngredientCategory } from "@/types/cocktail";

interface TreeProps {
  childrenOf: Map<string, Ingredient[]>;
  usage: Record<string, number>;
  isInBar: (id: string) => boolean;
  onToggleBar: (id: string) => void;
}

function TreeNodeCard({
  ingredient,
  depth,
  ...tree
}: TreeProps & { ingredient: Ingredient; depth: number }) {
  const { childrenOf, usage, isInBar, onToggleBar } = tree;
  const children = childrenOf.get(ingredient.id) ?? [];
  const meta = CATEGORY_META[ingredient.category];
  const usageCount = usage[ingredient.id] ?? 0;
  const owned = isInBar(ingredient.id);

  return (
    <div style={{ marginLeft: depth > 0 ? `${depth * 20}px` : 0 }}>
      <div className="speakeasy-tile flex items-center justify-between gap-3 rounded-xl px-4 py-3">
        <Link
          href={`/ingredients/${ingredient.id}`}
          className="flex min-w-0 flex-1 items-center gap-3"
        >
          <span
            className="h-8 w-1 shrink-0 rounded-full"
            style={{ backgroundColor: meta.color }}
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-serif-zh text-sm font-semibold text-primary transition-colors hover:text-amber">
                {ingredient.name_zh}
              </span>
              {ingredient.name_zh !== ingredient.name && (
                <span className="font-serif-en text-xs italic text-secondary">
                  {ingredient.name}
                </span>
              )}
              {ingredient.abv > 0 && (
                <span className="tabular-nums rounded-full bg-white/[0.055] px-2 py-0.5 text-[10.5px] text-muted">
                  {ingredient.abv}% ABV
                </span>
              )}
            </div>
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-3">
          <span className="tabular-nums hidden text-xs text-secondary sm:inline">
            用于 {usageCount} 款酒
          </span>
          <button
            type="button"
            onClick={() => onToggleBar(ingredient.id)}
            aria-pressed={owned}
            aria-label={`${ingredient.name_zh}：${owned ? "已在酒柜" : "加入酒柜"}`}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
              owned
                ? "border-emerald/50 bg-emerald/22 text-[#A4E8C4]"
                : "border-white/[0.09] bg-canvas/55 text-secondary hover:border-accent-border hover:text-amber"
            }`}
          >
            {owned ? (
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
      </div>

      {children.length > 0 && (
        <div className="mt-2 space-y-2 border-l border-white/[0.08] pl-2">
          {children.map((child) => (
            <TreeNodeCard
              key={child.id}
              ingredient={child}
              depth={depth + 1}
              {...tree}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function IngredientsView({
  ingredients,
  usage,
}: {
  ingredients: Ingredient[];
  /** Cocktails using each ingredient or any of its descendants (computed on the server). */
  usage: Record<string, number>;
}) {
  const childrenOf = useMemo(() => {
    const map = new Map<string, Ingredient[]>();
    for (const i of ingredients) {
      if (i.parent_id) map.set(i.parent_id, [...(map.get(i.parent_id) ?? []), i]);
    }
    return map;
  }, [ingredients]);
  const { hydrated, isInBar, toggleBarIngredient } = useUserState();
  const [query, setQuery] = useHistoryState("query", "");
  const [selectedCategory, setSelectedCategory] = useHistoryState<
    IngredientCategory | "all"
  >("category", "all");
  const [viewMode, setViewMode] = useHistoryState<"tree" | "grid">("viewMode", "tree");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ingredients.filter((ing) => {
      if (selectedCategory !== "all" && ing.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return [ing.name, ing.name_zh, ...ing.aliases, ing.description_zh]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [ingredients, query, selectedCategory]);

  const checkInBar = (id: string) => hydrated && isInBar(id);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif-zh text-2xl font-semibold text-primary">
            原料百科
          </h1>
          <p className="mt-1 text-xs text-secondary">
            {ingredients.length} 种
          </p>
        </div>

        {/* View switcher */}
        <div className="speakeasy-panel inline-flex rounded-xl p-1 text-xs">
          <button
            type="button"
            onClick={() => setViewMode("tree")}
            aria-pressed={viewMode === "tree"}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors ${
              viewMode === "tree"
                ? "bg-amber font-semibold text-canvas shadow-[0_0_14px_-4px_rgba(216,167,96,0.5)]"
                : "text-secondary hover:text-primary"
            }`}
          >
            <GitBranch className="h-3.5 w-3.5" />
            树状谱系
          </button>
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            aria-pressed={viewMode === "grid"}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors ${
              viewMode === "grid"
                ? "bg-amber font-semibold text-canvas shadow-[0_0_14px_-4px_rgba(216,167,96,0.5)]"
                : "text-secondary hover:text-primary"
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            卡片平铺
          </button>
        </div>
      </div>

      {/* Search + Category filter bar */}
      <div className="speakeasy-panel space-y-3 rounded-2xl p-4">
        <div className="speakeasy-input flex items-center gap-2 rounded-xl px-3.5 py-2.5">
          <Search className="h-4 w-4 text-amber" />
          <input
            type="search"
            aria-label="搜索原料"
            maxLength={100}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索原料…"
            className="w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="清空搜索"
              className="text-muted hover:text-primary"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            aria-pressed={selectedCategory === "all"}
            className={`rounded-full border px-3 py-1 text-xs transition-all duration-150 ${
              selectedCategory === "all"
                ? "border-amber/70 bg-amber/[0.18] font-medium text-amber shadow-[0_0_16px_-6px_rgba(216,167,96,0.5)]"
                : "border-white/[0.08] bg-white/[0.035] text-secondary hover:border-accent-border hover:text-primary"
            }`}
          >
            全部分类
          </button>
          {CATEGORY_ORDER.map((cat) => {
            const meta = CATEGORY_META[cat];
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-all duration-150 ${
                  active
                    ? "border-amber/70 bg-amber/[0.18] font-medium text-amber shadow-[0_0_16px_-6px_rgba(216,167,96,0.5)]"
                    : "border-white/[0.08] bg-white/[0.035] text-secondary hover:border-accent-border hover:text-primary"
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                {meta.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      {query.trim() || viewMode === "grid" ? (
        filtered.length === 0 ? (
          <div className="speakeasy-panel flex flex-col items-center justify-center rounded-2xl px-4 py-14 text-center">
            <p className="font-serif-zh text-base text-primary">未找到匹配的原料</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSelectedCategory("all");
              }}
              className="speakeasy-btn-primary mt-4 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              重置筛选条件
            </button>
          </div>
        ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((ing) => {
            const meta = CATEGORY_META[ing.category];
            const owned = checkInBar(ing.id);
            const usageCount = usage[ing.id] ?? 0;
            return (
              <div
                key={ing.id}
                className="speakeasy-tile flex flex-col justify-between gap-3 rounded-2xl p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-medium"
                      style={{
                        color: meta.color,
                        backgroundColor: meta.bg,
                        border: `1px solid ${meta.border}`,
                      }}
                    >
                      {meta.label}
                    </span>
                    <span className="tabular-nums text-[11px] text-muted">
                      {ing.abv > 0 ? `${ing.abv}% ABV` : "无酒精"}
                    </span>
                  </div>
                  <Link href={`/ingredients/${ing.id}`} className="mt-2.5 block">
                    <h3 className="font-serif-zh text-base font-semibold text-primary transition-colors hover:text-amber">
                      {ing.name_zh}
                    </h3>
                    {ing.name_zh !== ing.name && (
                      <p className="font-serif-en text-xs italic text-secondary">
                        {ing.name}
                      </p>
                    )}
                  </Link>
                </div>

                <div className="flex items-center justify-between border-t border-white/[0.06] pt-2.5 text-xs">
                  <span className="tabular-nums text-muted">
                    关联 {usageCount} 款鸡尾酒
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleBarIngredient(ing.id)}
                    aria-pressed={owned}
                    aria-label={`${ing.name_zh}：${owned ? "已在酒柜" : "加入酒柜"}`}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                      owned
                        ? "border-emerald/50 bg-emerald/22 text-[#A4E8C4]"
                        : "border-white/[0.09] bg-canvas/55 text-secondary hover:border-accent-border hover:text-amber"
                    }`}
                  >
                    {owned ? (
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
              </div>
            );
          })}
        </div>
        )
      ) : (
        <div className="space-y-6">
          {CATEGORY_ORDER.filter(
            (cat) => selectedCategory === "all" || selectedCategory === cat
          ).map((cat) => {
            const roots = ingredients.filter(
              (i) => i.category === cat && i.parent_id === null
            );
            if (roots.length === 0) return null;
            const meta = CATEGORY_META[cat];
            return (
              <section key={cat} className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: meta.color }}
                  />
                  <h2 className="font-serif-zh text-base font-semibold text-primary">
                    {meta.label}
                  </h2>
                </div>
                <div className="space-y-2">
                  {roots.map((root) => (
                    <TreeNodeCard
                      key={root.id}
                      ingredient={root}
                      depth={0}
                      childrenOf={childrenOf}
                      usage={usage}
                      isInBar={checkInBar}
                      onToggleBar={toggleBarIngredient}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
