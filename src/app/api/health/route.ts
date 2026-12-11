import { NextResponse } from "next/server";
import { loadCocktails, loadIngredients } from "@/lib/db";

export async function GET() {
  const [{ source, cocktails }, { ingredients }] = await Promise.all([
    loadCocktails(),
    loadIngredients(),
  ]);

  return NextResponse.json({
    status: "ok",
    app: "osake",
    dataSource: source,
    counts: {
      cocktails: cocktails.length,
      ingredients: ingredients.length,
    },
    timestamp: new Date().toISOString(),
  });
}
