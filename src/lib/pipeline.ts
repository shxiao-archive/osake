import type {
  Cocktail,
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

const MECHANICAL_ZH_SUFFIX = /(\s特调$|^[A-Za-z0-9].*（[\u4e00-\u9fff]+）$)/;
const MAX_HISTORY_YEAR = new Date().getFullYear();
const COPY_TYPOS = ["装饰装饰", "曲库"];

/**
 * Pure dataset integrity checks shared by scripts/data-pipeline.ts and tests.
 * Errors block seeding; warnings are informational.
 */
export function validateDataset(
  ingredients: Ingredient[],
  cocktails: Cocktail[]
): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const ingMap = new Map(ingredients.map((i) => [i.id, i]));

  if (ingMap.size !== ingredients.length) errors.push("Duplicate ingredient ids");
  if (new Set(cocktails.map((c) => c.id)).size !== cocktails.length) {
    errors.push("Duplicate cocktail ids");
  }

  const used = new Set<string>();
  for (const c of cocktails) {
    if (c.base_spirit_id) used.add(c.base_spirit_id);
    for (const r of c.recipes) for (const ri of r.ingredients) used.add(ri.ingredient_id);
  }
  const hasChildren = new Set(ingredients.map((i) => i.parent_id).filter(Boolean));

  for (const ing of ingredients) {
    if (!ing.name_zh.trim()) errors.push(`Ingredient "${ing.id}" has empty name_zh`);
    if (MECHANICAL_ZH_SUFFIX.test(ing.name_zh)) {
      errors.push(`Ingredient "${ing.id}" has mechanical suffix in name_zh "${ing.name_zh}"`);
    }
    if (!used.has(ing.id) && !hasChildren.has(ing.id)) {
      errors.push(`Ingredient "${ing.id}" is an orphan (unused and has no children)`);
    }
    if (ing.parent_id) {
      const parent = ingMap.get(ing.parent_id);
      if (!parent) {
        errors.push(`Ingredient "${ing.id}" references missing parent "${ing.parent_id}"`);
      } else if (parent.category !== ing.category) {
        errors.push(`Ingredient "${ing.id}" (${ing.category}) has parent "${parent.id}" in category ${parent.category}`);
      }
    }
    const visited = new Set<string>([ing.id]);
    let curr = ing.parent_id;
    while (curr) {
      if (visited.has(curr)) {
        errors.push(`Cycle detected in ingredient tree at "${ing.id}"`);
        break;
      }
      visited.add(curr);
      curr = ingMap.get(curr)?.parent_id ?? null;
    }
  }

  const fingerprints = new Map<string, string>();
  const recipeIds = new Set<string>();
  for (const c of cocktails) {
    if (!c.name_zh.trim()) errors.push(`Cocktail "${c.id}" has empty name_zh`);
    if (MECHANICAL_ZH_SUFFIX.test(c.name_zh)) {
      errors.push(`Cocktail "${c.id}" has mechanical suffix in name_zh "${c.name_zh}"`);
    }
    if (c.name.includes("\u00a0") || c.name_zh.includes("\u00a0")) {
      errors.push(`Cocktail "${c.id}" contains non-breaking space in name`);
    }
    if (c.base_spirit_id && !ingMap.has(c.base_spirit_id)) {
      errors.push(`Cocktail "${c.id}" references missing base_spirit_id "${c.base_spirit_id}"`);
    }
    if (c.recipes.length === 0) errors.push(`Cocktail "${c.id}" has no recipes`);
    if (c.recipes.filter((r) => r.is_default).length !== 1) {
      errors.push(`Cocktail "${c.id}" must have exactly 1 default recipe`);
    }
    for (const year of c.history_zh.match(/\d{4}(?= 年)/g) ?? []) {
      if (Number(year) > MAX_HISTORY_YEAR) errors.push(`Cocktail "${c.id}" history has future year ${year}`);
    }
    const texts = [c.description_zh, c.history_zh, ...c.recipes.flatMap((r) => [...r.steps_zh, r.garnish_zh])];
    for (const typo of COPY_TYPOS) {
      if (texts.some((t) => t.includes(typo))) errors.push(`Cocktail "${c.id}" copy contains "${typo}"`);
    }

    for (const r of c.recipes) {
      if (recipeIds.has(r.id)) errors.push(`Duplicate recipe id "${r.id}"`);
      recipeIds.add(r.id);
      if (r.cocktail_id !== c.id) errors.push(`Recipe "${r.id}" cocktail_id mismatch`);
      for (const ri of r.ingredients) {
        if (!ingMap.has(ri.ingredient_id)) {
          errors.push(`Recipe "${r.id}" references missing ingredient "${ri.ingredient_id}"`);
        }
      }
      const fp = computeRecipeFingerprint(r.ingredients, r.method);
      const existing = fingerprints.get(fp);
      if (existing) errors.push(`Duplicate recipe fingerprint between "${existing}" and "${r.id}"`);
      else fingerprints.set(fp, r.id);
    }
  }

  return { errors, warnings };
}

export function normalizeName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
