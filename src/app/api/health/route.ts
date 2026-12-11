import { NextResponse } from "next/server";
import { loadCocktails, loadIngredients, pingDatabase } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * 200 "ok"/postgres  – database configured and reachable
 * 200 "ok"/local     – no DATABASE_URL, serving bundled data by design
 * 503 "degraded"     – DATABASE_URL set but unreachable (pages fall back to bundled data)
 */
export async function GET() {
  const db = await pingDatabase();
  const [{ cocktails }, { ingredients }] = await Promise.all([
    loadCocktails(),
    loadIngredients(),
  ]);
  const degraded = db === false;

  return NextResponse.json(
    {
      status: degraded ? "degraded" : "ok",
      app: "osake",
      dataSource: db === null ? "local" : degraded ? "fallback" : "postgres",
      counts: { cocktails: cocktails.length, ingredients: ingredients.length },
      timestamp: new Date().toISOString(),
    },
    { status: degraded ? 503 : 200, headers: { "Cache-Control": "no-store" } }
  );
}
