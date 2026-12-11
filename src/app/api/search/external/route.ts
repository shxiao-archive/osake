import { NextResponse } from "next/server";
import { loadCocktails } from "@/lib/db";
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
}

export interface ExternalSearchResponse {
  query: string;
  results: ExternalCocktailResult[];
  degraded: boolean;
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

  return {
    id,
    name,
    category: d.strCategory?.trim() || "Cocktail",
    alcoholic: d.strAlcoholic?.trim() || "Alcoholic",
    glass: d.strGlass?.trim() || "Cocktail glass",
    thumb: d.strDrinkThumb?.trim() || null,
    instructions: d.strInstructions?.trim() || "",
    ingredients,
    sourceName: "TheCocktailDB",
    sourceUrl: `https://www.thecocktaildb.com/drink/${encodeURIComponent(id)}`,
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

  const [{ cocktails }] = await Promise.all([loadCocktails()]);
  const localNames = new Set(
    cocktails.flatMap((c) => [c.name.toLowerCase(), c.name_zh.toLowerCase(), ...c.aliases.map((a) => a.toLowerCase())])
  );

  try {
    const endpoint = `https://www.thecocktaildb.com/api/json/v1/1/search.php?s=${encodeURIComponent(q)}`;
    const res = await fetch(endpoint, {
      signal: AbortSignal.timeout(4500),
      headers: { Accept: "application/json" },
      next: { revalidate: 1800 },
    });

    if (!res.ok) {
      return NextResponse.json<ExternalSearchResponse>(
        { query: q, results: [], degraded: true },
        { status: 200 }
      );
    }

    const data = (await res.json()) as { drinks?: RawCocktailDbDrink[] | null };
    const rawList = Array.isArray(data.drinks) ? data.drinks : [];

    const results: ExternalCocktailResult[] = [];
    for (const item of rawList) {
      const parsed = parseDrink(item);
      if (!parsed) continue;
      // Skip cocktails already present in Osake's curated catalog
      if (localNames.has(parsed.name.toLowerCase())) continue;
      results.push(parsed);
      if (results.length >= 6) break;
    }

    return NextResponse.json<ExternalSearchResponse>(
      { query: q, results, degraded: false },
      {
        headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=86400" },
      }
    );
  } catch {
    return NextResponse.json<ExternalSearchResponse>(
      { query: q, results: [], degraded: true },
      { status: 200 }
    );
  }
}
