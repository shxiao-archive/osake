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

const ingredientMapCache = new WeakMap<IngredientSummary[], IngredientMap>();

export function toIngredientMap(ingredients: IngredientSummary[]): IngredientMap {
  const cached = ingredientMapCache.get(ingredients);
  if (cached) return cached;
  const map = Object.fromEntries(ingredients.map((i) => [i.id, i]));
  ingredientMapCache.set(ingredients, map);
  return map;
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

    // 1. Keyword search across Chinese/English name, aliases, category, tags, flavor notes, and ingredient names (across all recipes)
    if (q) {
      const ingredientNames = cocktail.recipes
        .flatMap((r) => r.ingredients)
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

    // 4–6. Method / Glass / Difficulty (any of selected)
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

    // 7. Tags (must include all selected)
    if (!filters.tags.every((t) => cocktail.tags.includes(t))) return false;

    // 8. Bar filter
    if (filters.barFilter !== "all") {
      const match = evaluateCocktailMatch(cocktail, bar);
      if (filters.barFilter === "makeable" && match.missingCount > 0) return false;
      if (filters.barFilter === "missing-one" && match.missingCount > 1) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (filters.sort) {
      case "name":
        return a.name_zh.localeCompare(b.name_zh, "zh-CN");
      case "recommended":
      default:
        return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
    }
  });
}

const GENERIC_TAGS = new Set(["经典", "IBA 官方", "现代经典"]);

function getRootIngredientId(
  ingredientId: string,
  ingredientMap: IngredientMap
): string {
  let current = ingredientMap[ingredientId];
  let root = ingredientId;
  for (let depth = 0; depth < 16 && current?.parent_id; depth++) {
    root = current.parent_id;
    current = ingredientMap[root];
  }
  return root;
}

function compareRelatedEntry<C extends CocktailSummary>(
  a: { cocktail: C; score: number },
  b: { cocktail: C; score: number }
): number {
  if (Math.abs(b.score - a.score) > 1e-6) return b.score - a.score;
  const featDiff = Number(Boolean(b.cocktail.featured)) - Number(Boolean(a.cocktail.featured));
  if (featDiff !== 0) return featDiff;
  return a.cocktail.id.localeCompare(b.cocktail.id);
}

/**
 * Ranks related cocktails by weighted similarity across non-pantry ingredients,
 * ingredient ancestry, flavor notes, base spirit, method, category, and tags.
 * Uses zero per-candidate Set/Array allocations so static generation stays fast on low-memory hosts.
 */
export function findRelatedCocktails<C extends CocktailSummary>(
  target: C,
  allCocktails: C[],
  ingredientMap: IngredientMap,
  limit = 4
): C[] {
  if (limit <= 0) return [];
  const targetRecipe = getDefaultRecipe(target);

  const targetIngIds = new Set<string>();
  const targetParents = new Set<string>();
  for (const ri of targetRecipe.ingredients) {
    if (ri.is_optional) continue;
    const ing = ingredientMap[ri.ingredient_id];
    if (ing?.is_pantry) continue;
    targetIngIds.add(ri.ingredient_id);
    if (ing?.parent_id) targetParents.add(ing.parent_id);
  }

  const targetFlavors = new Set(target.flavor_notes);
  const targetTags = new Set(target.tags.filter((t) => !GENERIC_TAGS.has(t)));
  const targetBaseRoot = target.base_spirit_id
    ? getRootIngredientId(target.base_spirit_id, ingredientMap)
    : null;

  const top: { cocktail: C; score: number }[] = [];

  for (let i = 0; i < allCocktails.length; i++) {
    const candidate = allCocktails[i];
    if (candidate.id === target.id) continue;
    const candRecipe = getDefaultRecipe(candidate);

    let score = 0;
    let candCoreCount = 0;
    let exactIngMatches = 0;

    // 1. Exact shared core ingredients (+3.0) and shared parent lineage (+1.2)
    for (let j = 0; j < candRecipe.ingredients.length; j++) {
      const ri = candRecipe.ingredients[j];
      if (ri.is_optional) continue;
      const ing = ingredientMap[ri.ingredient_id];
      if (ing?.is_pantry) continue;
      candCoreCount += 1;

      if (targetIngIds.has(ri.ingredient_id)) {
        score += 3.0;
        exactIngMatches += 1;
      } else {
        const parentId = ing?.parent_id;
        if (
          (parentId && (targetIngIds.has(parentId) || targetParents.has(parentId))) ||
          targetParents.has(ri.ingredient_id)
        ) {
          score += 1.2;
        }
      }
    }

    // 2. Shared flavor notes (+2.0 each)
    for (let j = 0; j < candidate.flavor_notes.length; j++) {
      if (targetFlavors.has(candidate.flavor_notes[j])) score += 2.0;
    }

    // 3. Base spirit (+2.5 exact, +1.5 same root spirit)
    if (target.base_spirit_id && candidate.base_spirit_id) {
      if (candidate.base_spirit_id === target.base_spirit_id) {
        score += 2.5;
      } else if (
        getRootIngredientId(candidate.base_spirit_id, ingredientMap) === targetBaseRoot
      ) {
        score += 1.5;
      }
    } else if (!target.base_spirit_id && !candidate.base_spirit_id) {
      score += 2.5;
    }

    // 4. Same method (+1.0) & same category (+1.0)
    if (candRecipe.method === targetRecipe.method) score += 1.0;
    if (candidate.category === target.category) score += 1.0;

    // 5. Shared specific tags (+0.4 each)
    for (let j = 0; j < candidate.tags.length; j++) {
      if (targetTags.has(candidate.tags[j])) score += 0.4;
    }

    // Jaccard bonus on core ingredients so tight matches rank ahead of sprawling recipes
    const unionSize = targetIngIds.size + candCoreCount - exactIngMatches;
    if (unionSize > 0 && exactIngMatches > 0) {
      score += (exactIngMatches / unionSize) * 1.5;
    }

    if (score <= 0) continue;

    const entry = { cocktail: candidate, score };
    if (top.length < limit) {
      top.push(entry);
      top.sort(compareRelatedEntry);
    } else if (compareRelatedEntry(entry, top[limit - 1]) < 0) {
      top[limit - 1] = entry;
      top.sort(compareRelatedEntry);
    }
  }

  return top.map((s) => s.cocktail);
}

/**
 * Picks a random cocktail from candidates, avoiding immediate repeat when >= 2 candidates exist.
 */
export function pickRandomCocktail<C extends CocktailSummary>(
  candidates: C[],
  excludeId?: string,
  rng: () => number = Math.random
): C | null {
  if (candidates.length === 0) return null;
  const pool =
    excludeId && candidates.length > 1
      ? candidates.filter((c) => c.id !== excludeId)
      : candidates;
  const effectivePool = pool.length > 0 ? pool : candidates;
  const raw = rng();
  const idx = Math.min(
    effectivePool.length - 1,
    Math.max(0, Math.floor(raw * effectivePool.length))
  );
  return effectivePool[idx];
}
