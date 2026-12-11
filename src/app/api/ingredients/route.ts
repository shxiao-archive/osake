import { NextResponse } from "next/server";
import { loadIngredients } from "@/lib/db";

export const revalidate = 300;

export async function GET() {
  const { source, ingredients } = await loadIngredients();
  return NextResponse.json(
    { source, count: ingredients.length, ingredients },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" } }
  );
}
