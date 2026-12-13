import type { CocktailSummary } from "@/types/cocktail";

let cachedSummaries: CocktailSummary[] | null = null;
let pendingPromise: Promise<CocktailSummary[]> | null = null;

/**
 * Fetches and caches the slim cocktail summaries list on the client.
 * Deduplicates concurrent requests so HomeView and RandomPickerModal share one fetch.
 */
export function fetchCocktailSummaries(): Promise<CocktailSummary[]> {
  if (cachedSummaries) {
    return Promise.resolve(cachedSummaries);
  }
  if (!pendingPromise) {
    pendingPromise = fetch("/api/cocktails/summaries")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<{ cocktails?: CocktailSummary[] }>;
      })
      .then((data) => {
        const list = Array.isArray(data.cocktails) ? data.cocktails : [];
        cachedSummaries = list;
        return list;
      })
      .finally(() => {
        pendingPromise = null;
      });
  }
  return pendingPromise;
}

export function getCachedCocktailSummaries(): CocktailSummary[] | null {
  return cachedSummaries;
}
