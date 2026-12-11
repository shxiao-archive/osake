import type {
  Cocktail,
  CocktailSummary,
  Ingredient,
  IngredientSummary,
} from "@/types/cocktail";

/** Strips long texts so server pages only serialize what cards, filters and matching need. */
export function toCocktailSummary(c: Cocktail): CocktailSummary {
  return {
    id: c.id,
    name: c.name,
    name_zh: c.name_zh,
    aliases: c.aliases,
    category: c.category,
    base_spirit_id: c.base_spirit_id,
    flavor_notes: c.flavor_notes,
    tags: c.tags,
    difficulty: c.difficulty,
    featured: c.featured,
    image: { url: c.image.url },
    recipes: c.recipes.map((r) => ({
      id: r.id,
      is_default: r.is_default,
      method: r.method,
      glass: r.glass,
      estimated_abv: r.estimated_abv,
      ingredients: r.ingredients.map((ri) => ({
        ingredient_id: ri.ingredient_id,
        is_optional: ri.is_optional,
      })),
    })),
  };
}

export function toIngredientSummary(i: Ingredient): IngredientSummary {
  return {
    id: i.id,
    parent_id: i.parent_id,
    name: i.name,
    name_zh: i.name_zh,
    aliases: i.aliases,
    category: i.category,
    abv: i.abv,
    is_alcoholic: i.is_alcoholic,
    is_pantry: i.is_pantry,
  };
}
