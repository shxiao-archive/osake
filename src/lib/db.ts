import { Pool } from "pg";
import { COCKTAILS } from "@/data/cocktails";
import { INGREDIENTS } from "@/data/ingredients";
import type {
  Cocktail,
  Difficulty,
  FlavorTagId,
  GlassType,
  IceType,
  Ingredient,
  IngredientCategory,
  Method,
  RawUnit,
  Recipe,
  RecipeIngredient,
  VerificationStatus,
} from "@/types/cocktail";

declare global {
  var __osakePgPool: Pool | undefined;
}

export function getPgPool(): Pool | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!globalThis.__osakePgPool) {
    globalThis.__osakePgPool = new Pool({
      connectionString: url,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 3_000,
    });
  }
  return globalThis.__osakePgPool;
}

export async function loadIngredients(): Promise<{
  source: "postgres" | "local";
  ingredients: Ingredient[];
}> {
  const pool = getPgPool();
  if (!pool) {
    return { source: "local", ingredients: INGREDIENTS };
  }

  try {
    const res = await pool.query(`
      SELECT id, parent_id, name, name_zh, aliases, category, abv, is_alcoholic, is_pantry, description_zh
      FROM ingredients
      ORDER BY category, name_zh
    `);
    const ingredients: Ingredient[] = res.rows.map((r) => ({
      id: r.id,
      parent_id: r.parent_id,
      name: r.name,
      name_zh: r.name_zh,
      aliases: r.aliases ?? [],
      category: r.category as IngredientCategory,
      abv: Number(r.abv),
      is_alcoholic: Boolean(r.is_alcoholic),
      is_pantry: Boolean(r.is_pantry),
      description_zh: r.description_zh ?? "",
    }));
    return { source: "postgres", ingredients };
  } catch {
    return { source: "local", ingredients: INGREDIENTS };
  }
}

export async function loadCocktails(): Promise<{
  source: "postgres" | "local";
  cocktails: Cocktail[];
}> {
  const pool = getPgPool();
  if (!pool) {
    return { source: "local", cocktails: COCKTAILS };
  }

  try {
    const [cRes, rRes, riRes] = await Promise.all([
      pool.query(`
        SELECT c.*, i.url AS image_url, i.author AS image_author, i.license AS image_license, i.source_url AS image_source_url
        FROM cocktails c
        LEFT JOIN images i ON i.id = c.image_id
        WHERE c.verification_status = 'verified'
        ORDER BY c.featured DESC, c.name_zh ASC
      `),
      pool.query(`
        SELECT * FROM recipes
        WHERE verification_status = 'verified'
        ORDER BY is_default DESC, id ASC
      `),
      pool.query(`
        SELECT * FROM recipe_ingredients
        ORDER BY recipe_id, sort_order ASC
      `),
    ]);

    const riByRecipe = new Map<string, RecipeIngredient[]>();
    for (const row of riRes.rows) {
      const list = riByRecipe.get(row.recipe_id) ?? [];
      list.push({
        ingredient_id: row.ingredient_id,
        amount_ml: row.amount_ml !== null ? Number(row.amount_ml) : null,
        amount_raw: Number(row.amount_raw),
        unit_raw: row.unit_raw as RawUnit,
        is_optional: Boolean(row.is_optional),
        note_zh: row.note_zh ?? null,
      });
      riByRecipe.set(row.recipe_id, list);
    }

    const recipesByCocktail = new Map<string, Recipe[]>();
    for (const row of rRes.rows) {
      const list = recipesByCocktail.get(row.cocktail_id) ?? [];
      list.push({
        id: row.id,
        cocktail_id: row.cocktail_id,
        recipe_name: row.recipe_name,
        is_default: Boolean(row.is_default),
        creator: row.creator ?? null,
        source_name: "PostgreSQL Archive",
        method: row.method as Method,
        steps_zh: row.steps_zh ?? [],
        glass: row.glass as GlassType,
        ice: row.ice as IceType,
        garnish_zh: row.garnish_zh ?? "",
        estimated_abv: Number(row.estimated_abv ?? 0),
        ingredients: riByRecipe.get(row.id) ?? [],
        verification_status: row.verification_status as VerificationStatus,
      });
      recipesByCocktail.set(row.cocktail_id, list);
    }

    const cocktails: Cocktail[] = cRes.rows.map((row) => ({
      id: row.id,
      name: row.name,
      name_zh: row.name_zh,
      aliases: row.aliases ?? [],
      category: row.category,
      base_spirit_id: row.base_spirit_id ?? null,
      description_zh: row.description_zh ?? "",
      history_zh: row.history_zh ?? "",
      flavor_notes: (row.flavor_notes ?? []) as FlavorTagId[],
      tags: row.tags ?? [],
      difficulty: row.difficulty as Difficulty,
      image: {
        url: row.image_url ?? `/images/cocktails/${row.id}.jpg`,
        author: row.image_author ?? "Wikimedia Commons",
        license: row.image_license ?? "CC BY-SA",
        source_url: row.image_source_url ?? undefined,
      },
      recipes: recipesByCocktail.get(row.id) ?? [],
      verification_status: row.verification_status as VerificationStatus,
      featured: Boolean(row.featured),
    }));

    return { source: "postgres", cocktails };
  } catch {
    return { source: "local", cocktails: COCKTAILS };
  }
}

/**
 * Recursive CTE query against v_ingredient_ancestors to resolve all satisfied
 * ancestor ingredient IDs for a given set of bar ingredient IDs.
 */
export async function querySatisfiedIngredientIdsFromDb(
  barIngredientIds: string[]
): Promise<string[] | null> {
  const pool = getPgPool();
  if (!pool || barIngredientIds.length === 0) return null;
  try {
    const res = await pool.query(
      `SELECT DISTINCT ancestor_id FROM v_ingredient_ancestors WHERE ingredient_id = ANY($1::text[])`,
      [barIngredientIds]
    );
    return res.rows.map((r) => r.ancestor_id as string);
  } catch {
    return null;
  }
}
