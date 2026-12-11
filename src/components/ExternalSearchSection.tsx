"use client";

import React, { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, ExternalLink, Globe, Loader2 } from "lucide-react";
import type {
  ExternalCocktailResult,
  ExternalSearchResponse,
} from "@/app/api/search/external/route";

interface ExternalSearchSectionProps {
  query: string;
  /** When true (e.g. local search returned 0 matches), auto-fetch external API. */
  autoFetch: boolean;
  /** Compact mode for SearchModal vs spacious mode for /cocktails empty state. */
  compact?: boolean;
}

const AUTHORITY_SITES = [
  {
    name: "Difford's Guide",
    buildUrl: (q: string) =>
      `https://www.diffordsguide.com/cocktails/search?keyword=${encodeURIComponent(q)}`,
  },
  {
    name: "Kindred Cocktails",
    buildUrl: (q: string) =>
      `https://kindredcocktails.com/cocktail?name=${encodeURIComponent(q)}`,
  },
  {
    name: "Liquor.com",
    buildUrl: (q: string) => `https://www.liquor.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    name: "PUNCH",
    buildUrl: (q: string) => `https://punchdrink.com/?s=${encodeURIComponent(q)}`,
  },
];

export function ExternalSearchSection({
  query,
  autoFetch,
  compact = false,
}: ExternalSearchSectionProps) {
  const trimmed = query.trim();
  const [triggered, setTriggered] = useState(autoFetch);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<ExternalCocktailResult[]>([]);
  const [errorKind, setErrorKind] = useState<"none" | "timeout" | "invalid">("none");
  const [fetchedFor, setFetchedFor] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Clear stale results immediately when query changes so old matches never flash.
  useEffect(() => {
    setTriggered(autoFetch);
    setExpandedId(null);
    setResults([]);
    setFetchedFor("");
    setErrorKind("none");
  }, [trimmed, autoFetch]);

  useEffect(() => {
    if (!triggered || trimmed.length < 2) return;
    if (fetchedFor === trimmed) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search/external?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as ExternalSearchResponse;
          setResults(data.results);
          setErrorKind(data.degraded ? "timeout" : "none");
          setFetchedFor(trimmed);
        } else if (res.status === 400) {
          setResults([]);
          setErrorKind("invalid");
        } else {
          setResults([]);
          setErrorKind("timeout");
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setResults([]);
          setErrorKind("timeout");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, autoFetch ? 220 : 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [triggered, trimmed, autoFetch, fetchedFor]);

  if (trimmed.length < 2) return null;

  const isChineseOnly = /[\u4e00-\u9fff]/.test(trimmed) && !/[a-zA-Z0-9]/.test(trimmed);

  return (
    <section
      aria-label="在线扩展检索"
      className={`rounded-xl border border-subtle bg-canvas/60 ${
        compact ? "mt-3 p-3" : "mt-5 p-4 text-left"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-secondary">
          <Globe className="h-3.5 w-3.5 text-amber" aria-hidden />
          <span>扩展归档与站外检索（355 款 Bar Assistant 归档 + TheCocktailDB）</span>
        </div>
        {!triggered && (
          <button
            type="button"
            onClick={() => setTriggered(true)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-accent-border bg-amber/10 px-2.5 py-1 text-[11px] font-medium text-amber transition-colors hover:bg-amber/20"
          >
            搜索扩展归档与站外
          </button>
        )}
      </div>

      {triggered && (
        <div className="mt-2.5">
          {loading ? (
            <div className="flex items-center gap-2 py-3 text-xs text-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-amber" aria-hidden />
              正在查询扩展归档与 TheCocktailDB…
            </div>
          ) : results.length > 0 ? (
            <div className="space-y-1.5">
              {results.map((item) => {
                const isOpen = expandedId === item.id;
                const panelId = `ext-recipe-${item.id}`;
                return (
                  <div
                    key={item.id}
                    className="overflow-hidden rounded-lg border border-subtle bg-surface/80"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setExpandedId(isOpen ? null : item.id)}
                      className="flex w-full cursor-pointer items-center gap-3 px-2.5 py-2 text-left transition-colors hover:bg-elevated"
                    >
                      {item.thumb ? (
                        <img
                          src={item.thumb}
                          alt=""
                          loading="lazy"
                          className="h-9 w-9 shrink-0 rounded-md object-cover"
                        />
                      ) : (
                        <div className="h-9 w-9 shrink-0 rounded-md bg-elevated" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-serif-en truncate text-sm font-medium text-primary">
                            {item.name}
                          </span>
                          <span
                            className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] ${
                              item.origin === "archive"
                                ? "border-accent-border bg-amber/10 text-amber"
                                : "border-subtle text-muted"
                            }`}
                          >
                            {item.origin === "archive" ? "扩展归档" : "站外实时"}
                          </span>
                        </div>
                        <div className="truncate text-[11px] text-muted">
                          {item.category} · {item.glass} · {item.ingredients.length} 种原料
                        </div>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 shrink-0 text-muted" aria-hidden />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0 text-muted" aria-hidden />
                      )}
                    </button>

                    {isOpen && (
                      <div
                        id={panelId}
                        className="border-t border-subtle bg-canvas/70 px-3 py-2.5 text-xs"
                      >
                        <div className="mb-2 flex flex-wrap gap-1.5">
                          {item.ingredients.map((ing, idx) => (
                            <span
                              key={`${ing.name}-${idx}`}
                              className="rounded-md border border-subtle bg-surface px-2 py-0.5 text-secondary"
                            >
                              <span className="text-primary">{ing.name}</span>
                              {ing.measure && (
                                <span className="ml-1 text-amber">{ing.measure}</span>
                              )}
                            </span>
                          ))}
                        </div>
                        {item.instructions && (
                          <p className="leading-relaxed text-secondary">{item.instructions}</p>
                        )}
                        <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                          <span>来源：{item.sourceName}</span>
                          <a
                            href={item.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`在新标签页查看 ${item.name} 原页`}
                            className="inline-flex items-center gap-1 text-amber hover:underline"
                          >
                            查看原页 <ExternalLink className="h-3 w-3" aria-hidden />
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="py-1.5 text-xs text-muted">
              {errorKind === "invalid"
                ? "搜索词过长，请精简后再试。"
                : errorKind === "timeout"
                  ? "TheCocktailDB 暂时响应超时，可直接通过下方权威酒谱站检索。"
                  : isChineseOnly
                    ? "TheCocktailDB 仅支持英文酒名检索，建议输入英文名或直接点下方权威站查询。"
                    : `TheCocktailDB 中未找到更多名为「${trimmed}」的未收录酒款。`}
            </p>
          )}
        </div>
      )}

      {/* Deep-links to authoritative cocktail databases */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-subtle/60 pt-2.5">
        <span className="text-[11px] text-muted">权威站直达：</span>
        {AUTHORITY_SITES.map((site) => (
          <a
            key={site.name}
            href={site.buildUrl(trimmed)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`在新标签页打开 ${site.name} 搜索「${trimmed}」`}
            className="inline-flex items-center gap-1 rounded-full border border-subtle bg-surface px-2.5 py-0.5 text-[11px] text-secondary transition-colors hover:border-accent-border hover:text-amber"
          >
            {site.name}
            <ExternalLink className="h-2.5 w-2.5" aria-hidden />
          </a>
        ))}
      </div>
    </section>
  );
}
