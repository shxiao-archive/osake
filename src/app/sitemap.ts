import type { MetadataRoute } from "next";
import { COCKTAILS } from "@/data/cocktails";
import { INGREDIENTS } from "@/data/ingredients";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const staticPages: MetadataRoute.Sitemap = [
    { url: `${BASE_URL}/`, lastModified: now, priority: 1.0 },
    { url: `${BASE_URL}/cocktails`, lastModified: now, priority: 0.9 },
    { url: `${BASE_URL}/my-bar`, lastModified: now, priority: 0.9 },
    { url: `${BASE_URL}/ingredients`, lastModified: now, priority: 0.8 },
    { url: `${BASE_URL}/favorites`, lastModified: now, priority: 0.5 },
  ];

  const cocktailPages: MetadataRoute.Sitemap = COCKTAILS.map((c) => ({
    url: `${BASE_URL}/cocktails/${c.id}`,
    lastModified: now,
    priority: 0.8,
  }));

  const ingredientPages: MetadataRoute.Sitemap = INGREDIENTS.map((i) => ({
    url: `${BASE_URL}/ingredients/${i.id}`,
    lastModified: now,
    priority: 0.6,
  }));

  return [...staticPages, ...cocktailPages, ...ingredientPages];
}
