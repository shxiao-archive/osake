import { DIFFICULTY_LABELS, FLAVOR_TAG_MAP, GLASS_LABELS, METHOD_LABELS } from "@/lib/constants";
import type { CocktailFilterState } from "@/types/cocktail";

export const INITIAL_FILTERS: CocktailFilterState = {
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

const ABV_RANGES = ["all", "non-alcoholic", "low", "medium", "high"] as const;
const BAR_FILTERS = ["all", "makeable", "missing-one"] as const;
const SORTS = ["recommended", "abv-asc", "abv-desc", "name"] as const;
const SLUG_RE = /^[a-z0-9-]{1,64}$/;
export const MAX_QUERY_LENGTH = 100;

function list(params: URLSearchParams, key: string): string[] {
  return (params.get(key) ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * URL <-> filter state. Unknown values are dropped and reported in `invalid`
 * (the UI ignores them, the public API answers 400).
 */
export function parseFilters(params: URLSearchParams): {
  filters: CocktailFilterState;
  invalid: string[];
} {
  const invalid: string[] = [];
  const pick = <T extends string>(key: string, values: string[], ok: (v: string) => boolean) => {
    const good = values.filter(ok) as T[];
    if (good.length !== values.length) invalid.push(key);
    return Array.from(new Set(good));
  };
  const one = <T extends string>(key: string, allowed: readonly T[], fallback: T): T => {
    const v = params.get(key);
    if (v === null) return fallback;
    if ((allowed as readonly string[]).includes(v)) return v as T;
    invalid.push(key);
    return fallback;
  };

  let query = params.get("q") ?? "";
  if (query.length > MAX_QUERY_LENGTH) {
    invalid.push("q");
    query = query.slice(0, MAX_QUERY_LENGTH);
  }

  return {
    filters: {
      query,
      baseSpiritIds: pick("spirit", list(params, "spirit"), (v) => SLUG_RE.test(v)),
      flavorNotes: pick("flavor", list(params, "flavor"), (v) => v in FLAVOR_TAG_MAP),
      abvRange: one("abv", ABV_RANGES, "all"),
      methods: pick("method", list(params, "method"), (v) => v in METHOD_LABELS),
      glasses: pick("glass", list(params, "glass"), (v) => v in GLASS_LABELS),
      difficulties: pick("difficulty", list(params, "difficulty"), (v) => v in DIFFICULTY_LABELS),
      tags: pick("tag", list(params, "tag"), (v) => v.length <= 32),
      barFilter: one("bar", BAR_FILTERS, "all"),
      sort: one("sort", SORTS, "recommended"),
    },
    invalid,
  };
}

/** Inverse of parseFilters; omits defaults so the URL stays short. */
export function serializeFilters(f: CocktailFilterState): string {
  const p = new URLSearchParams();
  if (f.query.trim()) p.set("q", f.query);
  const lists: [string, string[]][] = [
    ["spirit", f.baseSpiritIds],
    ["flavor", f.flavorNotes],
    ["method", f.methods],
    ["glass", f.glasses],
    ["difficulty", f.difficulties],
    ["tag", f.tags],
  ];
  for (const [key, values] of lists) {
    if (values.length > 0) p.set(key, values.join(","));
  }
  if (f.abvRange !== "all") p.set("abv", f.abvRange);
  if (f.barFilter !== "all") p.set("bar", f.barFilter);
  if (f.sort !== "recommended") p.set("sort", f.sort);
  return p.toString();
}
