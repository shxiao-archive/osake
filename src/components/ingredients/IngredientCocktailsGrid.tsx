"use client";

import React, { useState } from "react";
import { CocktailCard } from "@/components/CocktailCard";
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
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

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
            onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
            className="rounded-xl border border-subtle bg-surface px-6 py-2.5 text-xs text-primary transition-colors hover:border-accent-border hover:text-amber"
          >
            加载更多（已显示 {visibleCount} / {entries.length}）
          </button>
        </div>
      )}
    </div>
  );
}
