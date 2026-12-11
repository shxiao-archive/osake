"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import { CocktailCard } from "@/components/CocktailCard";
import { useUserState } from "@/context/UserStateContext";
import { COCKTAILS } from "@/data/cocktails";
import {
  DIFFICULTY_LABELS,
  FLAVOR_TAG_GROUPS,
  FLAVOR_TAG_MAP,
  FLAVOR_TAGS,
  GLASS_LABELS,
  METHOD_SHORT,
  QUICK_BASE_SPIRITS,
} from "@/lib/constants";
import { filterCocktails } from "@/lib/matching";
import type {
  CocktailFilterState,
  Difficulty,
  FlavorTagId,
  GlassType,
  Method,
} from "@/types/cocktail";

const ALL_METHODS: Method[] = ["shake", "stir", "build"];
const ALL_GLASSES: GlassType[] = [
  "rocks",
  "coupe",
  "martini",
  "highball",
  "collins",
  "copper-mug",
];
const ALL_DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"];
const POPULAR_TAGS = [
  "IBA 官方",
  "经典",
  "现代经典",
  "无酒精",
  "Tiki",
  "餐前酒",
  "餐后酒",
  "夏季",
  "清爽解腻",
  "3 原料快手",
  "烈酒主导",
  "低度易饮",
];

const INITIAL_FILTERS: CocktailFilterState = {
  query: "",
  baseSpiritIds: [],
  flavorNotes: [],
  abvRange: "all",
  methods: [],
  glasses: [],
  difficulties: [],
  tags: [],
  barFilter: "all",
  sort: "recommended",
};

function CocktailsExploreContent() {
  const searchParams = useSearchParams();
  const { state, hydrated } = useUserState();
  const [filters, setFilters] = useState<CocktailFilterState>(INITIAL_FILTERS);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Sync URL query params on mount / change
  useEffect(() => {
    const q = searchParams.get("q") ?? "";
    const spirit = searchParams.get("spirit");
    const flavor = searchParams.get("flavor") as FlavorTagId | null;
    const tag = searchParams.get("tag");
    const abv = searchParams.get("abv") as CocktailFilterState["abvRange"] | null;

    setFilters((prev) => ({
      ...prev,
      query: q,
      baseSpiritIds: spirit ? [spirit] : [],
      flavorNotes: flavor && FLAVOR_TAG_MAP[flavor] ? [flavor] : [],
      tags: tag ? [tag] : [],
      abvRange:
        abv && ["non-alcoholic", "low", "medium", "high"].includes(abv)
          ? abv
          : "all",
    }));
  }, [searchParams]);

  const results = useMemo(
    () =>
      filterCocktails(
        COCKTAILS,
        filters,
        hydrated ? state.myBarIngredientIds : [],
        state.ignorePantry
      ),
    [filters, hydrated, state.myBarIngredientIds, state.ignorePantry]
  );

  const toggleArrayValue = <T extends string>(
    key:
      | "baseSpiritIds"
      | "flavorNotes"
      | "methods"
      | "glasses"
      | "difficulties"
      | "tags",
    value: T
  ) => {
    setFilters((prev) => {
      const list = prev[key] as T[];
      return {
        ...prev,
        [key]: list.includes(value)
          ? list.filter((x) => x !== value)
          : [...list, value],
      };
    });
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.query.trim()) count++;
    count += filters.baseSpiritIds.length;
    count += filters.flavorNotes.length;
    if (filters.abvRange !== "all") count++;
    count += filters.methods.length;
    count += filters.glasses.length;
    count += filters.difficulties.length;
    count += filters.tags.length;
    if (filters.barFilter !== "all") count++;
    return count;
  }, [filters]);

  const resetAll = () => setFilters(INITIAL_FILTERS);

  const filterPanelBody = (
    <div className="space-y-5 text-xs">
      {/* Search inside sidebar */}
      <div className="flex items-center gap-2 rounded-lg border border-subtle bg-canvas px-2.5 py-2 focus-within:border-accent-border">
        <Search className="h-3.5 w-3.5 shrink-0 text-muted" />
        <input
          type="text"
          value={filters.query}
          onChange={(e) =>
            setFilters((p) => ({ ...p, query: e.target.value }))
          }
          placeholder="筛选酒名、别名或原料…"
          className="w-full bg-transparent text-xs text-primary placeholder:text-muted focus:outline-none"
        />
        {filters.query && (
          <button
            type="button"
            onClick={() => setFilters((p) => ({ ...p, query: "" }))}
            className="text-muted hover:text-primary"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* My Bar toggle */}
      <div className="space-y-2">
        <div className="font-medium text-secondary">我的酒柜匹配</div>
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-canvas p-1">
          {(
            [
              { id: "all", label: "全部" },
              { id: "makeable", label: "可做" },
              { id: "missing-one", label: "缺≤1样" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilters((p) => ({ ...p, barFilter: opt.id }))}
              className={`rounded-md py-1.5 text-[11px] transition-colors ${
                filters.barFilter === opt.id
                  ? "bg-amber font-semibold text-canvas"
                  : "text-secondary hover:text-primary"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {hydrated &&
          state.myBarIngredientIds.length === 0 &&
          filters.barFilter !== "all" && (
            <p className="text-[11px] text-terracotta">
              酒柜尚未勾选原料，请先前往「我的酒柜」添加。
            </p>
          )}
      </div>

      {/* Base Spirit */}
      <div className="space-y-2">
        <div className="font-medium text-secondary">主基酒</div>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_BASE_SPIRITS.map((sp) => {
            const active = filters.baseSpiritIds.includes(sp.id);
            return (
              <button
                key={sp.id}
                type="button"
                onClick={() => toggleArrayValue("baseSpiritIds", sp.id)}
                className={`rounded-full border px-2.5 py-1 text-[11.5px] transition-colors ${
                  active
                    ? "border-amber bg-amber/20 font-medium text-amber"
                    : "border-subtle bg-canvas/60 text-secondary hover:border-accent-border hover:text-primary"
                }`}
              >
                {sp.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Industry Flavor Note Tags */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-medium text-secondary">行业风味标签</span>
          {filters.flavorNotes.length > 0 && (
            <button
              type="button"
              onClick={() => setFilters((p) => ({ ...p, flavorNotes: [] }))}
              className="text-[10.5px] text-amber hover:text-amber-hover"
            >
              清空风味
            </button>
          )}
        </div>
        {FLAVOR_TAG_GROUPS.map((group) => (
          <div key={group.id} className="space-y-1.5">
            <div className="text-[10.5px] text-muted">{group.label}</div>
            <div className="flex flex-wrap gap-1.5">
              {FLAVOR_TAGS.filter((t) => t.group === group.id).map((tag) => {
                const active = filters.flavorNotes.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleArrayValue("flavorNotes", tag.id)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                      active
                        ? "border-amber bg-amber/20 font-medium text-amber"
                        : "border-subtle bg-canvas/60 text-secondary hover:border-accent-border hover:text-primary"
                    }`}
                  >
                    {tag.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* ABV Range */}
      <div className="space-y-2">
        <div className="font-medium text-secondary">估算酒精度（ABV）</div>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              { id: "all", label: "不限" },
              { id: "low", label: "低度 <12%" },
              { id: "medium", label: "中度 12–22%" },
              { id: "high", label: "高度 >22%" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilters((p) => ({ ...p, abvRange: opt.id }))}
              className={`rounded-lg border px-2 py-1.5 text-[11px] transition-colors ${
                filters.abvRange === opt.id
                  ? "border-amber bg-amber/20 font-medium text-amber"
                  : "border-subtle bg-canvas/60 text-secondary hover:border-accent-border hover:text-primary"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Method */}
      <div className="space-y-2">
        <div className="font-medium text-secondary">制作技法</div>
        <div className="flex flex-wrap gap-1.5">
          {ALL_METHODS.map((m) => {
            const active = filters.methods.includes(m);
            return (
              <button
                key={m}
                type="button"
                onClick={() => toggleArrayValue("methods", m)}
                className={`rounded-full border px-2.5 py-1 text-[11.5px] transition-colors ${
                  active
                    ? "border-amber bg-amber/20 font-medium text-amber"
                    : "border-subtle bg-canvas/60 text-secondary hover:border-accent-border hover:text-primary"
                }`}
              >
                {METHOD_SHORT[m]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Glass */}
      <div className="space-y-2">
        <div className="font-medium text-secondary">酒杯类型</div>
        <div className="flex flex-wrap gap-1.5">
          {ALL_GLASSES.map((g) => {
            const active = filters.glasses.includes(g);
            return (
              <button
                key={g}
                type="button"
                onClick={() => toggleArrayValue("glasses", g)}
                className={`rounded-full border px-2.5 py-1 text-[11.5px] transition-colors ${
                  active
                    ? "border-amber bg-amber/20 font-medium text-amber"
                    : "border-subtle bg-canvas/60 text-secondary hover:border-accent-border hover:text-primary"
                }`}
              >
                {GLASS_LABELS[g]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Difficulty */}
      <div className="space-y-2">
        <div className="font-medium text-secondary">制作难度</div>
        <div className="flex flex-wrap gap-1.5">
          {ALL_DIFFICULTIES.map((d) => {
            const active = filters.difficulties.includes(d);
            return (
              <button
                key={d}
                type="button"
                onClick={() => toggleArrayValue("difficulties", d)}
                className={`rounded-full border px-2.5 py-1 text-[11.5px] transition-colors ${
                  active
                    ? "border-amber bg-amber/20 font-medium text-amber"
                    : "border-subtle bg-canvas/60 text-secondary hover:border-accent-border hover:text-primary"
                }`}
              >
                {DIFFICULTY_LABELS[d]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tags */}
      <div className="space-y-2">
        <div className="font-medium text-secondary">场景与风格标签</div>
        <div className="flex flex-wrap gap-1.5">
          {POPULAR_TAGS.map((tag) => {
            const active = filters.tags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleArrayValue("tags", tag)}
                className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                  active
                    ? "border-amber bg-amber/20 font-medium text-amber"
                    : "border-subtle bg-canvas/60 text-secondary hover:border-accent-border hover:text-primary"
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* Desktop persistent left filter sidebar */}
        <aside className="hidden w-[280px] shrink-0 rounded-2xl border border-subtle bg-surface p-4 lg:sticky lg:top-20 lg:block lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
          <div className="mb-4 flex items-center justify-between border-b border-subtle pb-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-amber" />
              <span className="font-serif-zh text-sm font-semibold text-primary">
                多维筛选
              </span>
              <span className="tabular-nums text-xs text-muted">
                ({results.length})
              </span>
            </div>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-1 text-[11px] text-amber hover:text-amber-hover"
              >
                <RotateCcw className="h-3 w-3" />
                重置
              </button>
            )}
          </div>
          {filterPanelBody}
        </aside>

        {/* Main right column */}
        <div className="min-w-0 flex-1 space-y-4">
          {/* Header + Mobile filter trigger + Sort */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-subtle bg-surface px-4 py-3">
            <div>
              <h1 className="font-serif-zh text-lg font-semibold text-primary">
                酒单探索
              </h1>
              <p className="text-xs text-secondary">
                当前匹配{" "}
                <strong className="tabular-nums text-amber">
                  {results.length}
                </strong>{" "}
                / {COCKTAILS.length} 款鸡尾酒
              </p>
            </div>

            <div className="flex items-center gap-2">
              {/* Mobile filter drawer trigger */}
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-subtle bg-canvas px-3 py-1.5 text-xs text-primary lg:hidden"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-amber" />
                筛选
                {activeFilterCount > 0 && (
                  <span className="tabular-nums rounded-full bg-amber px-1.5 text-[10px] font-semibold text-canvas">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              <select
                value={filters.sort}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    sort: e.target.value as CocktailFilterState["sort"],
                  }))
                }
                aria-label="排序方式"
                className="rounded-lg border border-subtle bg-canvas px-3 py-1.5 text-xs text-primary focus:border-accent-border focus:outline-none"
              >
                <option value="recommended">默认精选排序</option>
                <option value="abv-asc">酒精度：低 → 高</option>
                <option value="abv-desc">酒精度：高 → 低</option>
                <option value="name">中文名称排序</option>
              </select>
            </div>
          </div>

          {/* Grid */}
          {results.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-subtle bg-surface py-16 text-center">
              <p className="font-serif-zh text-base text-primary">
                没有完全符合当前筛选条件的鸡尾酒
              </p>
              <p className="mt-1 text-xs text-secondary">
                试试放宽风味下限或清除部分标签条件
              </p>
              <button
                type="button"
                onClick={resetAll}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-amber px-4 py-2 text-xs font-semibold text-canvas hover:bg-amber-hover"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                重置所有筛选
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {results.map((cocktail) => (
                <CocktailCard key={cocktail.id} cocktail={cocktail} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile bottom 80vh filter drawer */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/75 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <div
            className="flex h-[82vh] flex-col rounded-t-2xl border-t border-accent-border bg-surface"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-subtle px-4 py-3">
              <span className="font-serif-zh text-sm font-semibold text-primary">
                多维筛选（{results.length} 款）
              </span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="rounded-lg p-1 text-secondary hover:text-primary"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">{filterPanelBody}</div>
            <div className="flex items-center gap-2 border-t border-subtle bg-canvas/80 p-3">
              <button
                type="button"
                onClick={resetAll}
                className="rounded-xl border border-subtle px-4 py-2.5 text-xs text-secondary"
              >
                重置
              </button>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="flex-1 rounded-xl bg-amber py-2.5 text-xs font-semibold text-canvas"
              >
                查看 {results.length} 款结果
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CocktailsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-center text-sm text-secondary">
          正在加载酒单…
        </div>
      }
    >
      <CocktailsExploreContent />
    </Suspense>
  );
}
