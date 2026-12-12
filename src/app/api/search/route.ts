import { NextResponse } from "next/server";
import { FLAVOR_TAG_MAP } from "@/lib/constants";
import { loadCocktails, loadIngredients } from "@/lib/db";
import { MAX_QUERY_LENGTH } from "@/lib/filters";
import { toIngredientMap } from "@/lib/matching";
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
  const ingredientMap = toIngredientMap(ingredients);

  const matchedCocktails = q
    ? cocktails
        .filter((c) => {
          const ingredientNames = c.recipes
            .flatMap((r) => r.ingredients)
            .map((ri) => {
              const ing = ingredientMap[ri.ingredient_id];
              return ing ? [ing.name, ing.name_zh, ...ing.aliases].join(" ") : "";
            });
          const flavorText = c.flavor_notes.map((fid) => {
            const meta = FLAVOR_TAG_MAP[fid];
            return meta ? `${meta.label} ${meta.en}` : "";
          });
          return includesQ(
            [c.name, c.name_zh, ...c.aliases, c.category, ...c.tags, ...flavorText, ...ingredientNames],
            q
          );
        })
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
