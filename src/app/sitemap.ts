import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/constants";
import { loadCocktails, loadIngredients } from "@/lib/db";

export const revalidate = 3600;

// /favorites is per-browser localStorage state, so it is intentionally not listed.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ cocktails }, { ingredients }] = await Promise.all([
    loadCocktails(),
    loadIngredients(),
  ]);
  const now = new Date();
  return [
    { url: `${SITE_URL}/`, lastModified: now, priority: 1.0 },
    { url: `${SITE_URL}/cocktails`, lastModified: now, priority: 0.9 },
    { url: `${SITE_URL}/my-bar`, lastModified: now, priority: 0.9 },
    { url: `${SITE_URL}/ingredients`, lastModified: now, priority: 0.8 },
    ...cocktails.map((c) => ({
      url: `${SITE_URL}/cocktails/${c.id}`,
      lastModified: now,
      priority: 0.8,
    })),
    ...ingredients.map((i) => ({
      url: `${SITE_URL}/ingredients/${i.id}`,
      lastModified: now,
      priority: 0.6,
    })),
  ];
}
