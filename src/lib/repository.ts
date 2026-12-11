import { COCKTAIL_MAP, COCKTAILS } from "@/data/cocktails";
import { INGREDIENT_MAP, INGREDIENTS } from "@/data/ingredients";
import { filterCocktails, getAncestorIds, getDescendantIds } from "@/lib/matching";
import type {
  Cocktail,
  CocktailFilterState,
  Ingredient,
} from "@/types/cocktail";

/**
 * Unified data repository interface (design.md Section 5.2).
 * Currently backed by local curated data; swap implementation to PostgreSQL
 * (using db/schema.sql + v_ingredient_ancestors recursive CTE) with zero UI changes.
 */
export interface CocktailRepository {
  getAllCocktails(): Cocktail[];
  getCocktails(
    filters: CocktailFilterState,
    userBarIds: string[],
    ignorePantry: boolean
  ): Cocktail[];
  getCocktailBySlug(slug: string): Cocktail | null;
  getAllIngredients(): Ingredient[];
  getIngredientBySlug(slug: string): Ingredient | null;
  getIngredientAncestors(id: string): Ingredient[];
  getIngredientDescendants(id: string): Ingredient[];
}

export const localCocktailRepository: CocktailRepository = {
  getAllCocktails() {
    return COCKTAILS;
  },

  getCocktails(filters, userBarIds, ignorePantry) {
    return filterCocktails(COCKTAILS, filters, userBarIds, ignorePantry);
  },

  getCocktailBySlug(slug) {
    return COCKTAIL_MAP[slug] ?? null;
  },

  getAllIngredients() {
    return INGREDIENTS;
  },

  getIngredientBySlug(slug) {
    return INGREDIENT_MAP[slug] ?? null;
  },

  getIngredientAncestors(id) {
    return getAncestorIds(id)
      .map((aid) => INGREDIENT_MAP[aid])
      .filter((x): x is Ingredient => Boolean(x));
  },

  getIngredientDescendants(id) {
    return getDescendantIds(id)
      .map((did) => INGREDIENT_MAP[did])
      .filter((x): x is Ingredient => Boolean(x));
  },
};

export const repository: CocktailRepository = localCocktailRepository;
