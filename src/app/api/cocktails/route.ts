import { NextResponse } from "next/server";
import { loadCocktails, loadIngredients } from "@/lib/db";
import { parseFilters } from "@/lib/filters";
import { createBarContext, filterCocktails, toIngredientMap } from "@/lib/matching";

const MAX_PAGE_SIZE = 100;

function positiveInt(value: string | null, fallback: number): number | null {
  if (value === null) return fallback;
  return /^\d{1,6}$/.test(value) && Number(value) > 0 ? Number(value) : null;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const { filters, invalid } = parseFilters(searchParams);
  const page = positiveInt(searchParams.get("page"), 1);
  const pageSize = positiveInt(searchParams.get("pageSize"), 24);
  if (page === null) invalid.push("page");
  if (pageSize === null || pageSize > MAX_PAGE_SIZE) invalid.push("pageSize");
  // The bar lives in the browser; the public API only filters the catalog.
  if (filters.barFilter !== "all") invalid.push("bar");

  if (invalid.length > 0) {
    return NextResponse.json(
      { error: "invalid_params", params: Array.from(new Set(invalid)) },
      { status: 400 }
    );
  }

  const [{ source, cocktails }, { ingredients }] = await Promise.all([
    loadCocktails(),
    loadIngredients(),
  ]);
  const bar = createBarContext([], toIngredientMap(ingredients), true);
  const results = filterCocktails(cocktails, filters, bar);
  const start = (page! - 1) * pageSize!;

  return NextResponse.json(
    {
      source,
      count: results.length,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(results.length / pageSize!)),
      cocktails: results.slice(start, start + pageSize!),
    },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" } }
  );
}
