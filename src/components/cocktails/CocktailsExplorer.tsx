"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronDown, ChevronRight, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import { CocktailCard } from "@/components/CocktailCard";
import { ExternalSearchSection } from "@/components/ExternalSearchSection";
import { useCatalog } from "@/context/CatalogContext";
import { useUserState } from "@/context/UserStateContext";
import {
  DIFFICULTY_LABELS,
  FLAVOR_TAG_GROUPS,
  FLAVOR_TAG_MAP,
  FLAVOR_TAGS,
  GLASS_LABELS,
  METHOD_SHORT,
  QUICK_BASE_SPIRITS,
} from "@/lib/constants";
import { INITIAL_FILTERS, parseFilters, serializeFilters } from "@/lib/filters";
import { useHistoryState, VIEW_STATE_KEY } from "@/lib/history-state";
import { filterCocktails } from "@/lib/matching";
import type {
  CocktailFilterState,
  CocktailSummary,
  Difficulty,
  GlassType,
  Method,
} from "@/types/cocktail";

const PAGE_SIZE = 24;
const ALL_METHODS = Object.keys(METHOD_SHORT) as Method[];
const ALL_GLASSES = Object.keys(GLASS_LABELS) as GlassType[];
const ALL_DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"];
const POPULAR_TAGS = [
  "IBA 官方",
  "经典",
  "现代经典",
  "无酒精",
  "提基",
  "餐前酒",
  "餐后酒",
  "夏季",
  "清爽解腻",
  "3 原料快手",
  "烈酒主导",
  "低度易饮",
];

type CollapsibleGroupKey = "glasses" | "difficulties" | "tags";

export function CocktailsExplorer({ cocktails }: { cocktails: CocktailSummary[] }) {
  const searchParams = useSearchParams();
  const urlKey = searchParams.toString();
  const { state, hydrated } = useUserState();
  const { bar, ingredientMap } = useCatalog();
  const [filters, setFilters] = useState<CocktailFilterState>(
    () => parseFilters(new URLSearchParams(urlKey)).filters
  );
  const [openGroups, setOpenGroups] = useHistoryState<Record<CollapsibleGroupKey, boolean>>(
    "openGroups",
    {
      glasses: filters.glasses.length > 0,
      difficulties: filters.difficulties.length > 0,
      tags: filters.tags.length > 0,
    }
  );
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  // Stable identity: FilterDrawer's focus/scroll effect must run once per open.
  const closeDrawer = useCallback(() => setMobileDrawerOpen(false), []);
  const filterKey = serializeFilters(filters);
  // Page size belongs to one filter set: a new filter set starts again at PAGE_SIZE.
  const [paging, setPaging] = useHistoryState("paging", { filterKey, count: PAGE_SIZE });
  const visibleCount = paging.filterKey === filterKey ? paging.count : PAGE_SIZE;

  // URL -> state (back/forward, links to /cocktails?…). Ignore stale keys from our own
  // replaceState calls: by then window.location already holds a newer query.
  useEffect(() => {
    const currentUrlKey = new URLSearchParams(window.location.search).toString();
    if (urlKey !== currentUrlKey) return;
    const next = parseFilters(new URLSearchParams(urlKey)).filters;
    // Unchanged on mount (state came from this URL): leave groups the user closed alone.
    if (serializeFilters(next) === filterKey) return;
    setFilters(next);
    setOpenGroups({
      glasses: openGroups.glasses || next.glasses.length > 0,
      difficulties: openGroups.difficulties || next.difficulties.length > 0,
      tags: openGroups.tags || next.tags.length > 0,
    });
    // Runs only when the URL changes; filterKey/openGroups are read from that render.
  }, [urlKey]);

  // state -> URL (replace, so typing doesn't spam the history stack)
  useEffect(() => {
    const currentUrlKey = new URLSearchParams(window.location.search).toString();
    if (filterKey === currentUrlKey) return;
    // Carry our view state over: Next.js only copies its own keys into the replaced entry.
    window.history.replaceState(
      { [VIEW_STATE_KEY]: window.history.state?.[VIEW_STATE_KEY] },
      "",
      filterKey ? `?${filterKey}` : window.location.pathname
    );
  }, [filterKey]);

  const results = useMemo(
    () => filterCocktails(cocktails, filters, bar),
    [cocktails, filters, bar]
  );

  const toggleGroup = (key: CollapsibleGroupKey) => {
    setOpenGroups({ ...openGroups, [key]: !openGroups[key] });
  };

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
    count += filters.methods.length;
    count += filters.glasses.length;
    count += filters.difficulties.length;
    count += filters.tags.length;
    if (filters.barFilter !== "all") count++;
    return count;
  }, [filters]);

  const activeChips = useMemo(() => {
    const chips: { key: string; label: string; onRemove: () => void }[] = [];
    if (filters.query.trim()) {
      chips.push({
        key: "q",
        label: `关键词：${filters.query.trim()}`,
        onRemove: () => setFilters((p) => ({ ...p, query: "" })),
      });
    }
    if (filters.barFilter !== "all") {
      chips.push({
        key: "bar",
        label: `酒柜：${filters.barFilter === "makeable" ? "可做" : "缺≤1样"}`,
        onRemove: () => setFilters((p) => ({ ...p, barFilter: "all" })),
      });
    }
    for (const id of filters.baseSpiritIds) {
      const name =
        QUICK_BASE_SPIRITS.find((s) => s.id === id)?.label ??
        ingredientMap[id]?.name_zh ??
        id;
      chips.push({
        key: `spirit-${id}`,
        label: `基酒：${name}`,
        onRemove: () => toggleArrayValue("baseSpiritIds", id),
      });
    }
    for (const id of filters.flavorNotes) {
      chips.push({
        key: `flavor-${id}`,
        label: `风味：${FLAVOR_TAG_MAP[id]?.label ?? id}`,
        onRemove: () => toggleArrayValue("flavorNotes", id),
      });
    }
    for (const m of filters.methods) {
      chips.push({
        key: `method-${m}`,
        label: `技法：${METHOD_SHORT[m]}`,
        onRemove: () => toggleArrayValue("methods", m),
      });
    }
    for (const g of filters.glasses) {
      chips.push({
        key: `glass-${g}`,
        label: `酒杯：${GLASS_LABELS[g]}`,
        onRemove: () => toggleArrayValue("glasses", g),
      });
    }
    for (const d of filters.difficulties) {
      chips.push({
        key: `difficulty-${d}`,
        label: `难度：${DIFFICULTY_LABELS[d]}`,
        onRemove: () => toggleArrayValue("difficulties", d),
      });
    }
    for (const t of filters.tags) {
      chips.push({
        key: `tag-${t}`,
        label: `标签：${t}`,
        onRemove: () => toggleArrayValue("tags", t),
      });
    }
    return chips;
  }, [filters, ingredientMap]);

  const resetAll = () => setFilters(INITIAL_FILTERS);

  const chipClass = (active: boolean) =>
    `rounded-full border px-2.5 py-1 text-[11.5px] transition-all duration-150 ${
      active
        ? "border-amber/70 bg-amber/[0.18] font-medium text-amber shadow-[0_0_16px_-6px_rgba(216,167,96,0.5)]"
        : "border-white/[0.07] bg-white/[0.035] text-secondary hover:border-accent-border hover:bg-white/[0.06] hover:text-primary"
    }`;

  const filterPanelBody = (
    <div className="space-y-5 text-xs">
      {/* Search inside sidebar */}
      <div className="speakeasy-input flex items-center gap-2 rounded-xl px-3 py-2">
        <Search className="h-3.5 w-3.5 shrink-0 text-amber/80" />
        <input
          type="search"
          aria-label="筛选酒名、别名或原料"
          maxLength={100}
          value={filters.query}
          onChange={(e) =>
            setFilters((p) => ({ ...p, query: e.target.value }))
          }
          placeholder="筛选关键词…"
          className="w-full bg-transparent text-xs text-primary placeholder:text-muted focus:outline-none"
        />
        {filters.query && (
          <button
            type="button"
            onClick={() => setFilters((p) => ({ ...p, query: "" }))}
            aria-label="清空关键词"
            className="text-muted hover:text-primary"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* My Bar toggle */}
      <div className="space-y-2">
        <div className="font-medium text-secondary">我的酒柜匹配</div>
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/[0.07] bg-canvas/65 p-1">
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
              aria-pressed={filters.barFilter === opt.id}
              className={`rounded-lg py-1.5 text-[11px] transition-colors ${
                filters.barFilter === opt.id
                  ? "bg-amber font-semibold text-canvas shadow-[0_0_14px_-4px_rgba(216,167,96,0.55)]"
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
              酒柜暂无原料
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
                aria-pressed={active}
                className={chipClass(active)}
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
                    aria-pressed={active}
                    className={`rounded-full border px-2.5 py-1 text-[11px] transition-all duration-150 ${
                      active
                        ? "border-amber/70 bg-amber/[0.18] font-medium text-amber shadow-[0_0_16px_-6px_rgba(216,167,96,0.5)]"
                        : "border-white/[0.07] bg-white/[0.035] text-secondary hover:border-accent-border hover:bg-white/[0.06] hover:text-primary"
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
                aria-pressed={active}
                className={chipClass(active)}
              >
                {METHOD_SHORT[m]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Lower-frequency collapsible filter groups */}
      <div className="space-y-2 border-t border-white/[0.07] pt-3.5">
        {/* Glass */}
        <div className="rounded-xl border border-white/[0.06] bg-canvas/35">
          <button
            type="button"
            onClick={() => toggleGroup("glasses")}
            aria-expanded={openGroups.glasses}
            aria-controls="filter-group-glasses"
            className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-secondary transition-colors hover:text-primary"
          >
            <span className="flex items-center gap-1.5">
              {openGroups.glasses ? (
                <ChevronDown className="h-3.5 w-3.5 text-muted" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-muted" />
              )}
              <span>酒杯类型</span>
            </span>
            {filters.glasses.length > 0 && (
              <span className="tabular-nums rounded-full bg-amber/20 px-1.5 py-0.5 text-[10px] text-amber">
                {filters.glasses.length}
              </span>
            )}
          </button>
          {openGroups.glasses && (
            <div id="filter-group-glasses" className="flex flex-wrap gap-1.5 border-t border-white/[0.06] p-2.5">
              {ALL_GLASSES.map((g) => {
                const active = filters.glasses.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => toggleArrayValue("glasses", g)}
                    aria-pressed={active}
                    className={chipClass(active)}
                  >
                    {GLASS_LABELS[g]}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Difficulty */}
        <div className="rounded-xl border border-white/[0.06] bg-canvas/35">
          <button
            type="button"
            onClick={() => toggleGroup("difficulties")}
            aria-expanded={openGroups.difficulties}
            aria-controls="filter-group-difficulties"
            className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-secondary transition-colors hover:text-primary"
          >
            <span className="flex items-center gap-1.5">
              {openGroups.difficulties ? (
                <ChevronDown className="h-3.5 w-3.5 text-muted" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-muted" />
              )}
              <span>制作难度</span>
            </span>
            {filters.difficulties.length > 0 && (
              <span className="tabular-nums rounded-full bg-amber/20 px-1.5 py-0.5 text-[10px] text-amber">
                {filters.difficulties.length}
              </span>
            )}
          </button>
          {openGroups.difficulties && (
            <div id="filter-group-difficulties" className="flex flex-wrap gap-1.5 border-t border-white/[0.06] p-2.5">
              {ALL_DIFFICULTIES.map((d) => {
                const active = filters.difficulties.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleArrayValue("difficulties", d)}
                    aria-pressed={active}
                    className={chipClass(active)}
                  >
                    {DIFFICULTY_LABELS[d]}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Tags */}
        <div className="rounded-xl border border-white/[0.06] bg-canvas/35">
          <button
            type="button"
            onClick={() => toggleGroup("tags")}
            aria-expanded={openGroups.tags}
            aria-controls="filter-group-tags"
            className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-secondary transition-colors hover:text-primary"
          >
            <span className="flex items-center gap-1.5">
              {openGroups.tags ? (
                <ChevronDown className="h-3.5 w-3.5 text-muted" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-muted" />
              )}
              <span>场景与风格标签</span>
            </span>
            {filters.tags.length > 0 && (
              <span className="tabular-nums rounded-full bg-amber/20 px-1.5 py-0.5 text-[10px] text-amber">
                {filters.tags.length}
              </span>
            )}
          </button>
          {openGroups.tags && (
            <div id="filter-group-tags" className="flex flex-wrap gap-1.5 border-t border-white/[0.06] p-2.5">
              {POPULAR_TAGS.map((tag) => {
                const active = filters.tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleArrayValue("tags", tag)}
                    aria-pressed={active}
                    className={`rounded-full border px-2.5 py-1 text-[11px] transition-all duration-150 ${
                      active
                        ? "border-amber/70 bg-amber/[0.18] font-medium text-amber shadow-[0_0_16px_-6px_rgba(216,167,96,0.5)]"
                        : "border-white/[0.07] bg-white/[0.035] text-secondary hover:border-accent-border hover:bg-white/[0.06] hover:text-primary"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* Desktop persistent left filter sidebar */}
        <aside className="speakeasy-panel hidden w-[280px] shrink-0 rounded-2xl p-4 lg:sticky lg:top-20 lg:block lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
          <div className="mb-4 flex items-center justify-between border-b border-white/[0.07] pb-3">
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
          <div className="speakeasy-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
            <div>
              <h1 className="font-serif-zh text-lg font-semibold text-primary">
                酒单探索
              </h1>
              <p className="text-xs text-secondary">
                <strong className="tabular-nums text-amber">
                  {results.length}
                </strong>{" "}
                / {cocktails.length} 款
              </p>
            </div>

            <div className="flex items-center gap-2">
              {/* Mobile filter drawer trigger */}
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-expanded={mobileDrawerOpen}
                aria-controls="filter-drawer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-canvas/65 px-3 py-1.5 text-xs text-primary transition-colors hover:border-accent-border lg:hidden"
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
                className="rounded-lg border border-white/[0.09] bg-canvas/70 px-3 py-1.5 text-xs text-primary transition-colors hover:border-accent-border focus:border-accent-border focus:outline-none"
              >
                <option value="recommended" className="bg-surface text-primary">
                  默认精选排序
                </option>
                <option value="name" className="bg-surface text-primary">
                  中文名称排序
                </option>
              </select>
            </div>
          </div>

          {/* Active filter chips */}
          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  aria-label={`移除筛选 ${chip.label}`}
                  className="inline-flex items-center gap-1 rounded-full border border-accent-border bg-amber/[0.14] px-2.5 py-1 text-[11px] text-amber backdrop-blur-md transition-colors hover:bg-amber/[0.24]"
                >
                  <span>{chip.label}</span>
                  <X className="h-3 w-3" aria-hidden />
                </button>
              ))}
              {activeChips.length > 1 && (
                <button
                  type="button"
                  onClick={resetAll}
                  className="px-2 py-1 text-[11px] text-secondary hover:text-primary"
                >
                  清空全部
                </button>
              )}
            </div>
          )}

          {/* Grid */}
          {filters.barFilter !== "all" && !hydrated ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="speakeasy-panel h-72 animate-pulse rounded-2xl" />
              ))}
            </div>
          ) : results.length === 0 ? (
            <div className="speakeasy-panel flex flex-col items-center justify-center rounded-2xl px-4 py-14 text-center">
              <p className="font-serif-zh text-base text-primary">
                未找到匹配的鸡尾酒
              </p>
              <button
                type="button"
                onClick={resetAll}
                className="speakeasy-btn-primary mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                重置所有筛选
              </button>
              {filters.query.trim().length >= 2 && (
                <div className="w-full max-w-xl">
                  <ExternalSearchSection
                    query={filters.query}
                    autoFetch={activeFilterCount <= 1}
                  />
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {results.slice(0, visibleCount).map((cocktail) => (
                  <CocktailCard key={cocktail.id} cocktail={cocktail} />
                ))}
              </div>
              {visibleCount < results.length && (
                <div className="flex justify-center pt-3">
                  <button
                    type="button"
                    onClick={() => setPaging({ filterKey, count: visibleCount + PAGE_SIZE })}
                    className="rounded-xl border border-white/[0.1] bg-surface/65 px-6 py-2.5 text-xs text-primary backdrop-blur-md transition-all duration-200 hover:border-accent-border hover:bg-amber/[0.1] hover:text-amber hover:shadow-[0_0_20px_-8px_rgba(216,167,96,0.4)]"
                  >
                    加载更多（已显示 {visibleCount} / {results.length}）
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile bottom 80vh filter drawer */}
      {mobileDrawerOpen && (
        <FilterDrawer onClose={closeDrawer}>
          <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3.5">
            <h2 id="filter-drawer-title" className="font-serif-zh text-sm font-semibold text-primary">
              多维筛选（{results.length} 款）
            </h2>
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="关闭筛选"
              data-autofocus
              className="rounded-lg p-1 text-secondary hover:bg-white/[0.06] hover:text-primary"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4">{filterPanelBody}</div>
          <div className="flex items-center gap-2 border-t border-white/[0.08] bg-canvas/80 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={resetAll}
              className="rounded-xl border border-white/[0.09] px-4 py-2.5 text-xs text-secondary hover:text-primary"
            >
              重置
            </button>
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              className="speakeasy-btn-primary flex-1 rounded-xl py-2.5 text-xs font-semibold"
            >
              查看 {results.length} 款结果
            </button>
          </div>
        </FilterDrawer>
      )}
    </div>
  );
}

/** Mobile filter sheet: modal dialog with ESC to close, scroll lock and focus return. */
function FilterDrawer({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      opener?.focus?.();
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-end bg-black/75 backdrop-blur-md lg:hidden"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        id="filter-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="filter-drawer-title"
        className="speakeasy-modal flex h-[82vh] flex-col rounded-t-2xl border-b-0"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
