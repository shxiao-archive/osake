"use client";

import React from "react";
import { CocktailCard } from "@/components/CocktailCard";
import { useHistoryState } from "@/lib/history-state";
import type { CocktailSummary } from "@/types/cocktail";

const PAGE_SIZE = 24;

export interface IngredientCocktailEntry {
  cocktail: CocktailSummary;
  recipeId?: string;
}

export function IngredientCocktailsGrid({
  entries,
  priorityIngredientIds,
}: {
  entries: IngredientCocktailEntry[];
  priorityIngredientIds?: string[];
}) {
  const [visibleCount, setVisibleCount] = useHistoryState("visibleCount", PAGE_SIZE);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {entries.slice(0, visibleCount).map(({ cocktail, recipeId }) => (
          <CocktailCard
            key={cocktail.id}
            cocktail={cocktail}
            recipeId={recipeId}
            priorityIngredientIds={priorityIngredientIds}
          />
        ))}
      </div>
      {visibleCount < entries.length && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setVisibleCount(visibleCount + PAGE_SIZE)}
            className="rounded-xl border border-white/[0.1] bg-surface/65 px-6 py-2.5 text-xs text-primary backdrop-blur-md transition-all duration-200 hover:border-accent-border hover:bg-amber/[0.1] hover:text-amber hover:shadow-[0_0_20px_-8px_rgba(216,167,96,0.4)]"
          >
            加载更多（已显示 {visibleCount} / {entries.length}）
          </button>
        </div>
      )}
    </div>
  );
}
