import { NextResponse } from "next/server";
import { loadCocktails, loadIngredients } from "@/lib/db";
import { MAX_QUERY_LENGTH } from "@/lib/filters";
import { toCocktailSummary } from "@/lib/summary";
import type { CocktailSummary } from "@/types/cocktail";

export interface SearchResponse {
  cocktails: CocktailSummary[];
  ingredients: { id: string; name: string; name_zh: string; category: string }[];
}

const includesQ = (fields: string[], q: string) =>
  fields.join(" ").toLowerCase().includes(q);

export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().toLowerCase();
  if (q.length > MAX_QUERY_LENGTH) {
    return NextResponse.json({ error: "query_too_long" }, { status: 400 });
  }

  const [{ cocktails }, { ingredients }] = await Promise.all([
    loadCocktails(),
    loadIngredients(),
  ]);

  const matchedCocktails = q
    ? cocktails
        .filter((c) => includesQ([c.name, c.name_zh, ...c.aliases, c.category, ...c.tags], q))
        .slice(0, 7)
    : cocktails.filter((c) => c.featured).slice(0, 6);
  const matchedIngredients = q
    ? ingredients.filter((i) => includesQ([i.name, i.name_zh, ...i.aliases], q)).slice(0, 6)
    : ingredients
        .filter((i) => i.parent_id === null && (i.category === "base-spirit" || i.category === "liqueur"))
        .slice(0, 5);

  const body: SearchResponse = {
    cocktails: matchedCocktails.map(toCocktailSummary),
    ingredients: matchedIngredients.map(({ id, name, name_zh, category }) => ({
      id,
      name,
      name_zh,
      category,
    })),
  };

  return NextResponse.json(body, {
    headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" },
  });
}
