import type { Metadata } from "next";
import { FavoritesView } from "@/components/favorites/FavoritesView";
import { loadCocktails } from "@/lib/db";
import { toCocktailSummary } from "@/lib/summary";

export const revalidate = 3600;

// Per-browser localStorage content: nothing worth indexing.
export const metadata: Metadata = {
  title: "我的收藏",
  robots: { index: false, follow: true },
};

export default async function FavoritesPage() {
  const { cocktails } = await loadCocktails();
  return <FavoritesView cocktails={cocktails.map(toCocktailSummary)} />;
}
