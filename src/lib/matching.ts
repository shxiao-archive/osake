import { INGREDIENT_MAP, INGREDIENTS } from "@/data/ingredients";
import { FLAVOR_TAG_MAP } from "@/lib/constants";
import type {
  Cocktail,
  CocktailFilterState,
  CocktailMatchResult,
  Ingredient,
  PurchaseRecommendation,
  Recipe,
} from "@/types/cocktail";

/**
 * Returns [id, parent_id, grandparent_id, ...] up to root.
 */
export function getAncestorIds(ingredientId: string): string[] {
  const result: string[] = [];
  let current: Ingredient | undefined = INGREDIENT_MAP[ingredientId];
  const visited = new Set<string>();
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    result.push(current.id);
    current = current.parent_id ? INGREDIENT_MAP[current.parent_id] : undefined;
  }
  return result;
}

/**
 * Returns all descendant IDs (including self) for an ingredient.
 */
export function getDescendantIds(ingredientId: string): string[] {
  const result: string[] = [ingredientId];
  const queue: string[] = [ingredientId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const ing of INGREDIENTS) {
      if (ing.parent_id === curr) {
        result.push(ing.id);
        queue.push(ing.id);
      }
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
  userBarIds: string[]
): Record<string, string> {
  const satisfied: Record<string, string> = {};
  // Direct matches first so exact match takes priority over child match
  for (const barId of userBarIds) {
    satisfied[barId] = barId;
  }
  // Then upward inheritance
  for (const barId of userBarIds) {
    const ancestors = getAncestorIds(barId);
    for (const ancId of ancestors) {
      if (!satisfied[ancId]) {
        satisfied[ancId] = barId;
      }
    }
  }
  return satisfied;
}

export function getDefaultRecipe(cocktail: Cocktail): Recipe {
  return cocktail.recipes.find((r) => r.is_default) ?? cocktail.recipes[0];
}

export function evaluateRecipeMatch(
  recipe: Recipe,
  satisfiedMap: Record<string, string>,
  ignorePantry: boolean
): {
  missingIngredientIds: string[];
  satisfiedByChildMap: Record<string, string>;
} {
  const missing: string[] = [];
  const satisfiedByChildMap: Record<string, string> = {};

  for (const item of recipe.ingredients) {
    if (item.is_optional) continue;
    const ing = INGREDIENT_MAP[item.ingredient_id];
    if (ignorePantry && ing?.is_pantry) continue;

    const matchedBy = satisfiedMap[item.ingredient_id];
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
export function evaluateCocktailMatch(
  cocktail: Cocktail,
  userBarIds: string[],
  ignorePantry: boolean
): CocktailMatchResult {
  const satisfiedMap = buildSatisfiedMap(userBarIds);
  const defaultRecipe = getDefaultRecipe(cocktail);

  let bestRecipe = defaultRecipe;
  let bestEval = evaluateRecipeMatch(defaultRecipe, satisfiedMap, ignorePantry);

  for (const recipe of cocktail.recipes) {
    if (recipe.id === defaultRecipe.id) continue;
    const ev = evaluateRecipeMatch(recipe, satisfiedMap, ignorePantry);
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
export function computePurchaseRecommendations(
  cocktails: Cocktail[],
  userBarIds: string[],
  ignorePantry: boolean,
  limit = 5
): PurchaseRecommendation[] {
  const unlockMap = new Map<string, Cocktail[]>();

  for (const cocktail of cocktails) {
    const res = evaluateCocktailMatch(cocktail, userBarIds, ignorePantry);
    if (res.missingCount === 1) {
      const missingId = res.missingIngredientIds[0];
      const existing = unlockMap.get(missingId) ?? [];
      existing.push(cocktail);
      unlockMap.set(missingId, existing);
    }
  }

  const recommendations: PurchaseRecommendation[] = [];
  for (const [ingId, unlockedCocktails] of unlockMap.entries()) {
    const ingredient = INGREDIENT_MAP[ingId];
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
function matchesBaseSpirit(cocktail: Cocktail, selectedBaseIds: string[]): boolean {
  if (selectedBaseIds.length === 0) return true;
  const defaultRecipe = getDefaultRecipe(cocktail);
  const isNonAlc = defaultRecipe.estimated_abv === 0;

  for (const filterId of selectedBaseIds) {
    if (filterId === "non-alcoholic" && isNonAlc) return true;
    if (!cocktail.base_spirit_id) continue;
    const ancestors = getAncestorIds(cocktail.base_spirit_id);
    if (ancestors.includes(filterId)) return true;
  }
  return false;
}

export function filterCocktails(
  cocktails: Cocktail[],
  filters: CocktailFilterState,
  userBarIds: string[],
  ignorePantry: boolean
): Cocktail[] {
  const q = filters.query.trim().toLowerCase();

  const filtered = cocktails.filter((cocktail) => {
    const defaultRecipe = getDefaultRecipe(cocktail);

    // 1. Keyword search across Chinese/English name, aliases, category, tags, and ingredient names
    if (q) {
      const ingredientNames = defaultRecipe.ingredients
        .map((ri) => {
          const ing = INGREDIENT_MAP[ri.ingredient_id];
          return ing
            ? [ing.name, ing.name_zh, ...ing.aliases].join(" ")
            : "";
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
    if (!matchesBaseSpirit(cocktail, filters.baseSpiritIds)) return false;

    // 3. Industry flavor notes (must include all selected notes)
    if (
      filters.flavorNotes.length > 0 &&
      !filters.flavorNotes.every((note) => cocktail.flavor_notes.includes(note))
    ) {
      return false;
    }

    // 4. ABV range
    const abv = defaultRecipe.estimated_abv;
    if (filters.abvRange === "non-alcoholic" && abv > 0) return false;
    if (filters.abvRange === "low" && (abv === 0 || abv >= 12)) return false;
    if (filters.abvRange === "medium" && (abv < 12 || abv > 22)) return false;
    if (filters.abvRange === "high" && abv <= 22) return false;

    // 5. Method
    if (
      filters.methods.length > 0 &&
      !filters.methods.includes(defaultRecipe.method)
    ) {
      return false;
    }

    // 6. Glass
    if (
      filters.glasses.length > 0 &&
      !filters.glasses.includes(defaultRecipe.glass)
    ) {
      return false;
    }

    // 7. Difficulty
    if (
      filters.difficulties.length > 0 &&
      !filters.difficulties.includes(cocktail.difficulty)
    ) {
      return false;
    }

    // 8. Tags
    if (
      filters.tags.length > 0 &&
      !filters.tags.every((t) => cocktail.tags.includes(t))
    ) {
      return false;
    }

    // 9. Bar filter
    if (filters.barFilter !== "all") {
      const match = evaluateCocktailMatch(cocktail, userBarIds, ignorePantry);
      if (filters.barFilter === "makeable" && match.missingCount > 0) {
        return false;
      }
      if (filters.barFilter === "missing-one" && match.missingCount > 1) {
        return false;
      }
    }

    return true;
  });

  // Sort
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
