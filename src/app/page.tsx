import { HomeView } from "@/components/home/HomeView";
import { loadCocktails } from "@/lib/db";
import { toCocktailSummary } from "@/lib/summary";

export const revalidate = 3600;

export default async function HomePage() {
  const { cocktails } = await loadCocktails();
  const featuredCocktails = cocktails
    .filter((c) => c.featured)
    .slice(0, 8)
    .map(toCocktailSummary);
  return (
    <HomeView
      totalCount={cocktails.length}
      featuredCocktails={featuredCocktails}
    />
  );
}
