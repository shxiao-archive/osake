import { NextResponse } from "next/server";
import { COCKTAILS } from "@/data/cocktails";
import archiveRaw from "@/data/cocktails-archive.json";
import { MAX_QUERY_LENGTH } from "@/lib/filters";

export interface ExternalCocktailResult {
  id: string;
  name: string;
  category: string;
  alcoholic: string;
  glass: string;
  thumb: string | null;
  instructions: string;
  ingredients: { name: string; measure: string }[];
  sourceName: string;
  sourceUrl: string;
  origin: "archive" | "live";
}

export interface ExternalSearchResponse {
  query: string;
  results: ExternalCocktailResult[];
  degraded: boolean;
}

interface ArchiveEntry {
  id: string;
  name: string;
  category: string;
  glass: string;
  method: string;
  garnish: string;
  instructions: string;
  ingredients: { name: string; measure: string }[];
  tags: string[];
  sourceName: string;
  sourceUrl: string;
}

interface RawCocktailDbDrink {
  idDrink?: string;
  strDrink?: string;
  strCategory?: string;
  strAlcoholic?: string;
  strGlass?: string;
  strDrinkThumb?: string;
  strInstructions?: string;
  [key: string]: string | null | undefined;
}

/** Normalize drink names for accent/punctuation-insensitive dedup (e.g. Piña vs Pina, & vs and). */
function normalizeKey(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, " ")
    .trim();
}

/** Module-level dedup set computed once (avoids per-request DB queries). */
const LOCAL_NAME_KEYS = new Set<string>(
  COCKTAILS.flatMap((c) => [c.name, c.name_zh, ...c.aliases].map(normalizeKey).filter(Boolean))
);

/** Pre-indexed offline Bar Assistant archive (355 cocktails not in main catalog). */
const ARCHIVE_INDEX = (archiveRaw as ArchiveEntry[]).map((entry) => ({
  entry,
  nameKey: normalizeKey(entry.name),
  searchHaystack: normalizeKey(
    [entry.name, entry.category, ...entry.tags, ...entry.ingredients.map((i) => i.name)].join(" ")
  ),
}));

function searchArchive(qKey: string, limit: number): ExternalCocktailResult[] {
  if (!qKey) return [];
  const nameMatches: ArchiveEntry[] = [];
  const otherMatches: ArchiveEntry[] = [];

  for (const item of ARCHIVE_INDEX) {
    if (item.nameKey.includes(qKey)) {
      nameMatches.push(item.entry);
    } else if (item.searchHaystack.includes(qKey)) {
      otherMatches.push(item.entry);
    }
  }

  return [...nameMatches, ...otherMatches].slice(0, limit).map((e) => ({
    id: `ba-${e.id}`,
    name: e.name,
    category: e.category,
    alcoholic: "Alcoholic",
    glass: e.glass,
    thumb: null,
    instructions: e.instructions,
    ingredients: e.ingredients,
    sourceName: e.sourceName,
    sourceUrl: e.sourceUrl,
    origin: "archive" as const,
  }));
}

function parseDrink(d: RawCocktailDbDrink): ExternalCocktailResult | null {
  const id = d.idDrink?.trim();
  const name = d.strDrink?.trim();
  if (!id || !name) return null;

  const ingredients: { name: string; measure: string }[] = [];
  for (let i = 1; i <= 15; i++) {
    const ing = d[`strIngredient${i}`]?.trim();
    if (!ing) continue;
    const measure = d[`strMeasure${i}`]?.trim() ?? "";
    ingredients.push({ name: ing, measure });
  }

  const rawThumb = d.strDrinkThumb?.trim() || "";
  const thumb = rawThumb.startsWith("https://www.thecocktaildb.com/") ? rawThumb : null;

  return {
    id,
    name,
    category: d.strCategory?.trim() || "Cocktail",
    alcoholic: d.strAlcoholic?.trim() || "Alcoholic",
    glass: d.strGlass?.trim() || "Cocktail glass",
    thumb,
    instructions: d.strInstructions?.trim() || "",
    ingredients,
    sourceName: "TheCocktailDB",
    sourceUrl: `https://www.thecocktaildb.com/drink/${encodeURIComponent(id)}`,
    origin: "live",
  };
}

export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim();
  if (!q || q.length < 2) {
    return NextResponse.json<ExternalSearchResponse>(
      { query: q, results: [], degraded: false },
      { status: 200 }
    );
  }
  if (q.length > MAX_QUERY_LENGTH) {
    return NextResponse.json({ error: "query_too_long" }, { status: 400 });
  }

  const qKey = normalizeKey(q);
  const archiveResults = searchArchive(qKey, 6);

  // Short-circuit upstream API for pure Chinese queries or when archive already filled 6 matches.
  const isPureChinese = /[\u4e00-\u9fff]/.test(q) && !/[a-zA-Z0-9]/.test(q);
  if (isPureChinese || archiveResults.length >= 6) {
    return NextResponse.json<ExternalSearchResponse>(
      { query: q, results: archiveResults, degraded: false },
      {
        headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=86400" },
      }
    );
  }

  const seenKeys = new Set<string>(archiveResults.map((r) => normalizeKey(r.name)));

  try {
    const endpoint = `https://www.thecocktaildb.com/api/json/v1/1/search.php?s=${encodeURIComponent(q)}`;
    const res = await fetch(endpoint, {
      signal: AbortSignal.timeout(4500),
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json<ExternalSearchResponse>(
        { query: q, results: archiveResults, degraded: archiveResults.length === 0 },
        { status: 200 }
      );
    }

    const data = (await res.json()) as { drinks?: RawCocktailDbDrink[] | null };
    const rawList = Array.isArray(data.drinks) ? data.drinks : [];

    const combined = [...archiveResults];
    for (const item of rawList) {
      const parsed = parseDrink(item);
      if (!parsed) continue;
      const key = normalizeKey(parsed.name);
      if (LOCAL_NAME_KEYS.has(key) || seenKeys.has(key)) continue;
      seenKeys.add(key);
      combined.push(parsed);
      if (combined.length >= 6) break;
    }

    return NextResponse.json<ExternalSearchResponse>(
      { query: q, results: combined, degraded: false },
      {
        headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=86400" },
      }
    );
  } catch {
    return NextResponse.json<ExternalSearchResponse>(
      { query: q, results: archiveResults, degraded: archiveResults.length === 0 },
      { status: 200 }
    );
  }
}
