import type {
  Ingredient,
  Method,
  RawUnit,
  Recipe,
  RecipeIngredient,
} from "../types/cocktail";

/**
 * Unit normalization layer per data.md Section 5.2:
 * 1 oz = 30 ml, 1 cl = 10 ml, 1 barspoon = 5 ml, 1 dash = 1 ml
 */
export function convertToMl(amount: number, unit: RawUnit): number | null {
  switch (unit) {
    case "ml":
      return amount;
    case "oz":
      return Math.round(amount * 30 * 100) / 100;
    case "cl":
      return Math.round(amount * 10 * 100) / 100;
    case "barspoon":
      return Math.round(amount * 5 * 100) / 100;
    case "dash":
      return Math.round(amount * 1 * 100) / 100;
    case "drop":
      return Math.round(amount * 0.05 * 100) / 100;
    case "piece":
    case "top":
      return null;
  }
}

/**
 * Empirical dilution rates by technique per data.md Section 5.4:
 * - build: 10%–15% (midpoint 12.5%)
 * - stir:  20%–25% (midpoint 22.5%)
 * - shake: 25%–30% (midpoint 27.5%)
 * - throw / roll: ~18%
 * - blend: ~35%
 */
export const METHOD_DILUTION_RATE: Record<Method, number> = {
  build: 0.125,
  stir: 0.225,
  shake: 0.275,
  throw: 0.18,
  roll: 0.18,
  blend: 0.35,
};

/**
 * Estimates finished cocktail ABV (%) per data.md Section 5.4:
 * ABV ≈ sum(amount_ml * ingredient_abv) / (sum(amount_ml) * (1 + dilution_rate))
 */
export function estimateRecipeAbv(
  ingredients: RecipeIngredient[],
  method: Method,
  ingredientMap: Record<string, Ingredient>,
  ice?: Recipe["ice"]
): number {
  let pureAlcoholMl = 0;
  let totalLiquidMl = 0;

  for (const item of ingredients) {
    if (item.is_optional) continue;
    const ml = item.amount_ml ?? convertToMl(item.amount_raw, item.unit_raw);
    if (!ml || ml <= 0) continue;

    const ing = ingredientMap[item.ingredient_id];
    const abv = ing?.abv ?? 0;
    totalLiquidMl += ml;
    pureAlcoholMl += ml * (abv / 100);
  }

  if (totalLiquidMl === 0) return 0;

  const dilution =
    ice === "neat" && method === "build" ? 0 : METHOD_DILUTION_RATE[method];
  const finalVolume = totalLiquidMl * (1 + dilution);
  return Math.round((pureAlcoholMl / finalVolume) * 1000) / 10;
}

/**
 * Generates a normalized recipe fingerprint per data.md Section 5.3:
 * Sorted(ingredient_id + bucketed amount_ml [±2ml tolerance -> nearest 2.5ml]) + method.
 * Identical fingerprints merge as one recipe record with multiple sources;
 * distinct fingerprints stay as independent recipe versions.
 */
export function computeRecipeFingerprint(
  ingredients: RecipeIngredient[],
  method: Method
): string {
  const tokens = ingredients
    .filter((i) => !i.is_optional)
    .map((item) => {
      const ml = item.amount_ml ?? convertToMl(item.amount_raw, item.unit_raw);
      // Bucket to nearest 2.5ml (~±2ml tolerance) for deduplication
      const bucket = ml !== null ? Math.round(ml / 2.5) * 2.5 : item.unit_raw;
      return `${item.ingredient_id}:${bucket}`;
    })
    .sort();

  return `${method}|${tokens.join("+")}`;
}

export function normalizeName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
