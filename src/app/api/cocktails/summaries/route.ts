import { NextResponse } from "next/server";
import { loadCocktails } from "@/lib/db";
import { toCocktailSummary } from "@/lib/summary";

export const revalidate = 3600;

export async function GET() {
  const { source, cocktails } = await loadCocktails();
  const summaries = cocktails.map(toCocktailSummary);

  return NextResponse.json(
    {
      source,
      count: summaries.length,
      cocktails: summaries,
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
      },
    }
  );
}
