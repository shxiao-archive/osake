import type { Metadata } from "next";
import { Suspense } from "react";
import { CocktailsExplorer } from "@/components/cocktails/CocktailsExplorer";
import { loadCocktails } from "@/lib/db";
import { toCocktailSummary } from "@/lib/summary";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "酒单探索",
  description: "按基酒、行业风味标签、酒精度、技法、酒杯与场景多维筛选经典与现代鸡尾酒配方。",
  alternates: { canonical: "/cocktails" },
};

export default async function CocktailsPage() {
  const { cocktails } = await loadCocktails();
  return (
    // useSearchParams needs a Suspense boundary for the static shell.
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-center text-sm text-secondary">
          正在加载酒单…
        </div>
      }
    >
      <CocktailsExplorer cocktails={cocktails.map(toCocktailSummary)} />
    </Suspense>
  );
}
