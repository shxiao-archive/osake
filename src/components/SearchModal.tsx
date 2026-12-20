"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Loader2, Plus, Search, X } from "lucide-react";
import { useUserState } from "@/context/UserStateContext";
import { useCatalog } from "@/context/CatalogContext";
import { CATEGORY_META } from "@/lib/constants";
import { evaluateCocktailMatch } from "@/lib/matching";
import { ExternalSearchSection } from "@/components/ExternalSearchSection";
import type { SearchResponse } from "@/app/api/search/route";
import type { IngredientCategory } from "@/types/cocktail";

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
}

const EMPTY: SearchResponse = { cocktails: [], ingredients: [] };

export function SearchModal({ open, onClose }: SearchModalProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResponse>(EMPTY);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const { hydrated, isInBar, toggleBarIngredient } = useUserState();
  const { bar, hasBar } = useCatalog();

  // Reset, lock background scroll and restore focus to the opener on close.
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    setQuery("");
    setActive(0);
    const t = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => {
      window.clearTimeout(t);
      document.body.style.overflow = prevOverflow;
      opener?.focus?.();
    };
  }, [open]);

  // Debounced server search; stale responses are aborted.
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const t = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`, {
          signal: controller.signal,
        });
        setResults(res.ok ? ((await res.json()) as SearchResponse) : EMPTY);
        setActive(0);
      } catch (err) {
        if ((err as Error).name !== "AbortError") setResults(EMPTY);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 150);
    return () => {
      window.clearTimeout(t);
      controller.abort();
    };
  }, [open, query]);

  if (!open) return null;

  const trimmedQuery = query.trim();
  const hasQuery = trimmedQuery.length > 0;
  const exploreHref = hasQuery ? `/cocktails?q=${encodeURIComponent(trimmedQuery)}` : "";

  const options = [
    ...results.cocktails.map((c) => ({ id: `search-c-${c.id}`, href: `/cocktails/${c.id}` })),
    ...results.ingredients.map((i) => ({ id: `search-i-${i.id}`, href: `/ingredients/${i.id}` })),
    ...(hasQuery ? [{ id: "search-explore-all", href: exploreHref }] : []),
  ];
  const activeIndex = Math.min(active, Math.max(options.length - 1, 0));

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  const move = (delta: number) => {
    if (options.length === 0) return;
    const next = (activeIndex + delta + options.length) % options.length;
    setActive(next);
    listRef.current
      ?.querySelector(`#${CSS.escape(options[next].id)}`)
      ?.scrollIntoView({ block: "nearest" });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      move(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      move(-1);
    } else if (e.key === "Enter" && e.target === inputRef.current && options[activeIndex]) {
      e.preventDefault();
      go(options[activeIndex].href);
    }
  };

  const optionClass = (index: number) =>
    `flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-white/[0.06] ${
      index === activeIndex ? "bg-amber/[0.1] ring-1 ring-accent-border" : ""
    }`;
  const nCocktails = results.cocktails.length;
  const nResultOptions = nCocktails + results.ingredients.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-16 backdrop-blur-md sm:pt-24"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="全局搜索"
        data-search-modal
        className="speakeasy-modal w-full max-w-2xl overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        {/* Search input header */}
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3.5">
          {loading ? (
            <Loader2 className="h-4.5 w-4.5 shrink-0 animate-spin text-amber" aria-hidden />
          ) : (
            <Search className="h-4.5 w-4.5 shrink-0 text-amber" aria-hidden />
          )}
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={options.length > 0}
            aria-controls="search-listbox"
            aria-autocomplete="list"
            aria-activedescendant={options[activeIndex]?.id}
            aria-label="搜索鸡尾酒或原料"
            maxLength={100}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索鸡尾酒或原料…"
            className="w-full bg-transparent text-[15px] text-primary placeholder:text-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-secondary hover:bg-white/[0.07] hover:text-primary"
            aria-label="关闭搜索"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results container (listbox only wraps selectable options; external section stays outside) */}
        <div ref={listRef} className="max-h-[65vh] overflow-y-auto p-3">
          {nResultOptions === 0 ? (
            <div className="py-6 text-center text-sm text-secondary">
              <p role="status">
                {loading ? "搜索中…" : `站内未找到与「${query}」相关的鸡尾酒或原料`}
              </p>
            </div>
          ) : (
            <div
              id="search-listbox"
              role="listbox"
              aria-label="搜索结果"
              className="space-y-4"
            >
              {nCocktails > 0 && (
                <div role="group" aria-labelledby="search-group-c">
                  <div
                    id="search-group-c"
                    className="px-2.5 pb-1.5 text-[11px] font-medium tracking-wider text-muted uppercase"
                  >
                    {hasQuery ? "匹配鸡尾酒" : "热门经典"}
                  </div>
                  <div className="space-y-1">
                    {results.cocktails.map((c, i) => {
                      const match = hasBar ? evaluateCocktailMatch(c, bar) : null;
                      return (
                        <div
                          key={c.id}
                          id={options[i].id}
                          role="option"
                          aria-selected={i === activeIndex}
                          onClick={() => go(options[i].href)}
                          onMouseMove={() => setActive(i)}
                          className={optionClass(i)}
                        >
                          <img
                            src={c.image.url}
                            alt=""
                            className="h-10 w-10 shrink-0 rounded-lg object-cover ring-1 ring-white/[0.08]"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2">
                              <span className="font-serif-zh truncate text-sm font-medium text-primary">
                                {c.name_zh}
                              </span>
                              {c.name_zh !== c.name && (
                                <span className="font-serif-en truncate text-xs italic text-secondary">
                                  {c.name}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-muted">{c.category}</div>
                          </div>
                          {match && match.missingCount === 0 && (
                            <span className="shrink-0 rounded-full bg-emerald/25 px-2 py-0.5 text-[11px] text-[#A4E8C4]">
                              可做
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {results.ingredients.length > 0 && (
                <div role="group" aria-labelledby="search-group-i">
                  <div
                    id="search-group-i"
                    className="px-2.5 pb-1.5 text-[11px] font-medium tracking-wider text-muted uppercase"
                  >
                    {hasQuery ? "匹配原料" : "常用原料"}
                  </div>
                  <div className="space-y-1">
                    {results.ingredients.map((ing, j) => {
                      const i = nCocktails + j;
                      const meta = CATEGORY_META[ing.category as IngredientCategory];
                      const inBar = hydrated && isInBar(ing.id);
                      return (
                        <div key={ing.id} className="flex items-center gap-2">
                          <div
                            id={options[i].id}
                            role="option"
                            aria-selected={i === activeIndex}
                            onClick={() => go(options[i].href)}
                            onMouseMove={() => setActive(i)}
                            className={`${optionClass(i)} min-w-0 flex-1`}
                          >
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: meta?.color }}
                            />
                            <div className="flex min-w-0 flex-col sm:flex-row sm:items-baseline sm:gap-2">
                              <span className="truncate text-sm text-primary">
                                {ing.name_zh}
                              </span>
                              {ing.name_zh !== ing.name && (
                                <span className="font-serif-en truncate text-xs italic text-secondary">
                                  {ing.name}
                                </span>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleBarIngredient(ing.id)}
                            aria-pressed={inBar}
                            aria-label={`${ing.name_zh}：${inBar ? "已在酒柜" : "加入酒柜"}`}
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                              inBar
                                ? "border-emerald/50 bg-emerald/22 text-[#A4E8C4]"
                                : "border-white/[0.09] bg-canvas/55 text-secondary hover:border-accent-border hover:text-primary"
                            }`}
                          >
                            {inBar ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                            {inBar ? "已在酒柜" : "加入酒柜"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {hasQuery && !loading && (
            <>
              <div
                id="search-explore-all"
                role="option"
                aria-selected={options.length - 1 === activeIndex}
                onClick={() => go(exploreHref)}
                onMouseMove={() => setActive(options.length - 1)}
                className={`mt-2 flex w-full cursor-pointer items-center justify-between rounded-xl border border-white/[0.08] bg-canvas/50 px-3 py-2 text-xs text-amber transition-colors hover:border-accent-border hover:bg-amber/[0.1] ${
                  options.length - 1 === activeIndex ? "border-accent-border bg-amber/[0.12] ring-1 ring-accent-border" : ""
                }`}
              >
                <span>在酒单探索中筛选「{trimmedQuery}」的全部结果</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
              </div>
              <ExternalSearchSection
                query={query}
                autoFetch={nResultOptions === 0}
                compact
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
