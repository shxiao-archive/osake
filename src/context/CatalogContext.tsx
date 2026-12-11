"use client";

import React, { createContext, useContext, useMemo } from "react";
import { useUserState } from "@/context/UserStateContext";
import { createBarContext, toIngredientMap } from "@/lib/matching";
import type { BarContext, IngredientMap, IngredientSummary } from "@/types/cocktail";

interface CatalogValue {
  ingredients: IngredientSummary[];
  ingredientMap: IngredientMap;
  /** User's bar resolved once per bar change; shared by every card on the page. */
  bar: BarContext;
  hasBar: boolean;
}

const CatalogContext = createContext<CatalogValue | null>(null);

/** Receives the slim ingredient tree from the server layout (no client-side data import). */
export function CatalogProvider({
  ingredients,
  children,
}: {
  ingredients: IngredientSummary[];
  children: React.ReactNode;
}) {
  const { state, hydrated } = useUserState();
  const ingredientMap = useMemo(() => toIngredientMap(ingredients), [ingredients]);
  const bar = useMemo(
    () =>
      createBarContext(
        hydrated ? state.myBarIngredientIds : [],
        ingredientMap,
        state.ignorePantry
      ),
    [hydrated, state.myBarIngredientIds, ingredientMap, state.ignorePantry]
  );
  const hasBar = hydrated && state.myBarIngredientIds.length > 0;

  const value = useMemo(
    () => ({ ingredients, ingredientMap, bar, hasBar }),
    [ingredients, ingredientMap, bar, hasBar]
  );

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog() {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error("useCatalog must be used inside CatalogProvider");
  return ctx;
}
