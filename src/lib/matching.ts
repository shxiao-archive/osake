import { FLAVOR_TAG_MAP } from "@/lib/constants";
import type {
  BarContext,
  CocktailFilterState,
  CocktailMatchResult,
  CocktailSummary,
  IngredientMap,
  IngredientSummary,
  PurchaseRecommendation,
  RecipeSummary,
} from "@/types/cocktail";

export function toIngredientMap(ingredients: IngredientSummary[]): IngredientMap {
  return Object.fromEntries(ingredients.map((i) => [i.id, i]));
}

/**
 * Returns [id, parent_id, grandparent_id, ...] up to root.
 */
export function getAncestorIds(
  ingredientId: string,
  ingredientMap: IngredientMap
): string[] {
  const result: string[] = [];
  let current: IngredientSummary | undefined = ingredientMap[ingredientId];
  const visited = new Set<string>();
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    result.push(current.id);
    current = current.parent_id ? ingredientMap[current.parent_id] : undefined;
  }
  return result;
}

/**
 * Returns all descendant IDs (including self) for an ingredient.
 */
export function getDescendantIds(
  ingredientId: string,
  ingredients: IngredientSummary[]
): string[] {
  const childrenOf = new Map<string, string[]>();
  for (const ing of ingredients) {
    if (!ing.parent_id) continue;
    const list = childrenOf.get(ing.parent_id) ?? [];
    list.push(ing.id);
    childrenOf.set(ing.parent_id, list);
  }
  const result = [ingredientId];
  const seen = new Set(result);
  for (let i = 0; i < result.length; i++) {
    for (const child of childrenOf.get(result[i]) ?? []) {
      if (seen.has(child)) continue;
      seen.add(child);
      result.push(child);
    }
  }
  return result;
}

/**
 * Builds a lookup map of every ingredient ID that the user's bar satisfies
 * via upward inheritance (having London Dry Gin satisfies Dry Gin & Gin).
 * Value is the specific ingredient ID in user's bar that satisfies it.
 */
export function buildSatisfiedMap(
  userBarIds: string[],
  ingredientMap: IngredientMap
): Record<string, string> {
  const satisfied: Record<string, string> = {};
  // Direct matches first so exact match takes priority over child match
  for (const barId of userBarIds) {
    satisfied[barId] = barId;
  }
  for (const barId of userBarIds) {
    for (const ancId of getAncestorIds(barId, ingredientMap)) {
      if (!satisfied[ancId]) satisfied[ancId] = barId;
    }
  }
  return satisfied;
}

export function createBarContext(
  userBarIds: string[],
  ingredientMap: IngredientMap,
  ignorePantry: boolean
): BarContext {
  return {
    ingredientMap,
    satisfiedMap: buildSatisfiedMap(userBarIds, ingredientMap),
    ignorePantry,
  };
}

export function getDefaultRecipe<R extends { is_default: boolean }>(cocktail: {
  id: string;
  recipes: R[];
}): R {
  const recipe = cocktail.recipes.find((r) => r.is_default) ?? cocktail.recipes[0];
  // Loaders drop recipe-less cocktails; reaching this means corrupt data.
  if (!recipe) throw new Error(`Cocktail "${cocktail.id}" has no recipes`);
  return recipe;
}

export function evaluateRecipeMatch(
  recipe: Pick<RecipeSummary, "ingredients">,
  bar: BarContext
): {
  missingIngredientIds: string[];
  satisfiedByChildMap: Record<string, string>;
} {
  const missing: string[] = [];
  const satisfiedByChildMap: Record<string, string> = {};

  for (const item of recipe.ingredients) {
    if (item.is_optional) continue;
    const ing = bar.ingredientMap[item.ingredient_id];
    if (bar.ignorePantry && ing?.is_pantry) continue;

    const matchedBy = bar.satisfiedMap[item.ingredient_id];
    if (matchedBy) {
      if (matchedBy !== item.ingredient_id) {
        satisfiedByChildMap[item.ingredient_id] = matchedBy;
      }
    } else {
      missing.push(item.ingredient_id);
    }
  }

  return { missingIngredientIds: missing, satisfiedByChildMap };
}

/**
 * Evaluates a cocktail against the user's bar across all its recipe versions.
 * Picks the recipe version with the fewest missing ingredients (preferring default on tie).
 */
export function evaluateCocktailMatch<C extends CocktailSummary>(
  cocktail: C,
  bar: BarContext
): CocktailMatchResult<C> {
  const defaultRecipe = getDefaultRecipe(cocktail) as C["recipes"][number];

  let bestRecipe = defaultRecipe;
  let bestEval = evaluateRecipeMatch(defaultRecipe, bar);

  for (const recipe of cocktail.recipes) {
    if (recipe.id === defaultRecipe.id) continue;
    const ev = evaluateRecipeMatch(recipe, bar);
    if (ev.missingIngredientIds.length < bestEval.missingIngredientIds.length) {
      bestRecipe = recipe;
      bestEval = ev;
    }
  }

  return {
    cocktail,
    matchedRecipe: bestRecipe,
    missingIngredientIds: bestEval.missingIngredientIds,
    missingCount: bestEval.missingIngredientIds.length,
    satisfiedByChildMap: bestEval.satisfiedByChildMap,
  };
}

/**
 * Computes "Which 1 bottle unlocks the most new cocktails?"
 * Scans all cocktails that are currently missing exactly 1 ingredient.
 */
export function computePurchaseRecommendations<C extends CocktailSummary>(
  cocktails: C[],
  bar: BarContext,
  limit = 5
): PurchaseRecommendation<C>[] {
  const unlockMap = new Map<string, C[]>();

  for (const cocktail of cocktails) {
    const res = evaluateCocktailMatch(cocktail, bar);
    if (res.missingCount === 1) {
      const missingId = res.missingIngredientIds[0];
      const existing = unlockMap.get(missingId) ?? [];
      existing.push(cocktail);
      unlockMap.set(missingId, existing);
    }
  }

  const recommendations: PurchaseRecommendation<C>[] = [];
  for (const [ingId, unlockedCocktails] of unlockMap.entries()) {
    const ingredient = bar.ingredientMap[ingId];
    if (!ingredient) continue;
    recommendations.push({
      ingredient,
      unlocksCount: unlockedCocktails.length,
      unlockedCocktails,
    });
  }

  return recommendations
    .sort((a, b) => b.unlocksCount - a.unlocksCount)
    .slice(0, limit);
}

/**
 * Checks if a cocktail matches a base spirit filter (including tree inheritance).
 */
function matchesBaseSpirit(
  cocktail: CocktailSummary,
  selectedBaseIds: string[],
  ingredientMap: IngredientMap
): boolean {
  if (selectedBaseIds.length === 0) return true;
  const isNonAlc = getDefaultRecipe(cocktail).estimated_abv === 0;

  for (const filterId of selectedBaseIds) {
    if (filterId === "non-alcoholic" && isNonAlc) return true;
    if (!cocktail.base_spirit_id) continue;
    if (getAncestorIds(cocktail.base_spirit_id, ingredientMap).includes(filterId)) {
      return true;
    }
  }
  return false;
}

export function filterCocktails<C extends CocktailSummary>(
  cocktails: C[],
  filters: CocktailFilterState,
  bar: BarContext
): C[] {
  const q = filters.query.trim().toLowerCase();
  const { ingredientMap } = bar;

  const filtered = cocktails.filter((cocktail) => {
    const defaultRecipe = getDefaultRecipe(cocktail);

    // 1. Keyword search across Chinese/English name, aliases, category, tags, and ingredient names
    if (q) {
      const ingredientNames = defaultRecipe.ingredients
        .map((ri) => {
          const ing = ingredientMap[ri.ingredient_id];
          return ing ? [ing.name, ing.name_zh, ...ing.aliases].join(" ") : "";
        })
        .join(" ");

      const flavorText = cocktail.flavor_notes
        .map((fid) => {
          const meta = FLAVOR_TAG_MAP[fid];
          return meta ? `${meta.label} ${meta.en}` : "";
        })
        .join(" ");

      const haystack = [
        cocktail.name,
        cocktail.name_zh,
        ...cocktail.aliases,
        cocktail.category,
        ...cocktail.tags,
        flavorText,
        ingredientNames,
      ]
        .join(" ")
        .toLowerCase();

      if (!haystack.includes(q)) return false;
    }

    // 2. Base spirit
    if (!matchesBaseSpirit(cocktail, filters.baseSpiritIds, ingredientMap)) {
      return false;
    }

    // 3. Industry flavor notes (must include all selected notes)
    if (!filters.flavorNotes.every((note) => cocktail.flavor_notes.includes(note))) {
      return false;
    }

    // 4. ABV range
    const abv = defaultRecipe.estimated_abv;
    if (filters.abvRange === "non-alcoholic" && abv > 0) return false;
    if (filters.abvRange === "low" && (abv === 0 || abv >= 12)) return false;
    if (filters.abvRange === "medium" && (abv < 12 || abv > 22)) return false;
    if (filters.abvRange === "high" && abv <= 22) return false;

    // 5–7. Method / Glass / Difficulty (any of selected)
    if (filters.methods.length > 0 && !filters.methods.includes(defaultRecipe.method)) {
      return false;
    }
    if (filters.glasses.length > 0 && !filters.glasses.includes(defaultRecipe.glass)) {
      return false;
    }
    if (
      filters.difficulties.length > 0 &&
      !filters.difficulties.includes(cocktail.difficulty)
    ) {
      return false;
    }

    // 8. Tags (must include all selected)
    if (!filters.tags.every((t) => cocktail.tags.includes(t))) return false;

    // 9. Bar filter
    if (filters.barFilter !== "all") {
      const match = evaluateCocktailMatch(cocktail, bar);
      if (filters.barFilter === "makeable" && match.missingCount > 0) return false;
      if (filters.barFilter === "missing-one" && match.missingCount > 1) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    const ra = getDefaultRecipe(a);
    const rb = getDefaultRecipe(b);
    switch (filters.sort) {
      case "abv-asc":
        return ra.estimated_abv - rb.estimated_abv;
      case "abv-desc":
        return rb.estimated_abv - ra.estimated_abv;
      case "name":
        return a.name_zh.localeCompare(b.name_zh, "zh-CN");
      case "recommended":
      default:
        return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
    }
  });
}
