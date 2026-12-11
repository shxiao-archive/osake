import { NextResponse } from "next/server";
import { loadCocktails } from "@/lib/db";
import { filterCocktails } from "@/lib/matching";
import type { CocktailFilterState, FlavorTagId } from "@/types/cocktail";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const { source, cocktails } = await loadCocktails();

  const q = searchParams.get("q") ?? "";
  const spirit = searchParams.get("spirit");
  const flavor = searchParams.get("flavor") as FlavorTagId | null;
  const tag = searchParams.get("tag");
  const abv = searchParams.get("abv") as CocktailFilterState["abvRange"] | null;

  const filters: CocktailFilterState = {
    query: q,
    baseSpiritIds: spirit ? spirit.split(",").filter(Boolean) : [],
    flavorNotes: flavor ? (flavor.split(",").filter(Boolean) as FlavorTagId[]) : [],
    abvRange:
      abv && ["non-alcoholic", "low", "medium", "high"].includes(abv)
        ? abv
        : "all",
    methods: [],
    glasses: [],
    difficulties: [],
    tags: tag ? tag.split(",").filter(Boolean) : [],
    barFilter: "all",
    sort: "recommended",
  };

  const results = filterCocktails(cocktails, filters, [], true);

  return NextResponse.json({
    source,
    count: results.length,
    cocktails: results,
  });
}
