import { NextResponse } from "next/server";
import { loadIngredients } from "@/lib/db";

export async function GET() {
  const { source, ingredients } = await loadIngredients();
  return NextResponse.json({
    source,
    count: ingredients.length,
    ingredients,
  });
}
