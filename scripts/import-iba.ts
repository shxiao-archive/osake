import fs from "node:fs";
import path from "node:path";
import { COCKTAIL_MAP } from "../src/data/cocktails";
import { INGREDIENT_MAP, INGREDIENTS } from "../src/data/ingredients";
import {
  computeRecipeFingerprint,
  convertToMl,
  estimateRecipeAbv,
  normalizeName,
} from "../src/lib/pipeline";
import type { Method, RawUnit, RecipeIngredient } from "../src/types/cocktail";

const CANDIDATE_URLS = [
  "https://raw.githubusercontent.com/rasmusab/iba-cocktails/main/iba-cocktails-web.json",
  "https://raw.githubusercontent.com/rasmusab/iba-cocktails/master/iba-cocktails-web.json",
  "https://raw.githubusercontent.com/teijo/iba-cocktails/master/recipes.json",
];

// Build reverse lookup map from English name / alias -> ingredient_id
const lookupMap = new Map<string, string>();
for (const ing of INGREDIENTS) {
  lookupMap.set(ing.name.toLowerCase(), ing.id);
  lookupMap.set(ing.name_zh.toLowerCase(), ing.id);
  for (const a of ing.aliases) {
    lookupMap.set(a.toLowerCase(), ing.id);
  }
}

// Common IBA phrasing aliases -> our canonical ingredient_id
const EXTRA_SYNONYMS: Record<string, string> = {
  "fresh lemon juice": "lemon-juice",
  "fresh lime juice": "lime-juice",
  "lemon juice": "lemon-juice",
  "lime juice": "lime-juice",
  "sugar syrup": "simple-syrup",
  "simple syrup": "simple-syrup",
  "red vermouth": "sweet-vermouth",
  "sweet red vermouth": "sweet-vermouth",
  "dry white vermouth": "dry-vermouth",
  "white rum": "white-rum",
  "light rum": "white-rum",
  "london dry gin": "london-dry-gin",
  "dry gin": "dry-gin",
  "gin": "gin",
  "bourbon": "bourbon",
  "bourbon whiskey": "bourbon",
  "rye whiskey": "rye-whiskey",
  "cognac": "cognac",
  "vodka": "vodka",
  "campari": "campari",
  "aperol": "aperol",
  "cointreau": "cointreau",
  "triple sec": "cointreau",
  "maraschino": "maraschino-liqueur",
  "maraschino liqueur": "maraschino-liqueur",
  "green chartreuse": "green-chartreuse",
  "angostura bitters": "angostura-bitters",
  "orange bitters": "orange-bitters",
  "soda water": "soda-water",
  "club soda": "soda-water",
  "tonic water": "tonic-water",
  "ginger beer": "ginger-beer",
  "prosecco": "prosecco",
  "espresso": "espresso",
  "coffee liqueur": "coffee-liqueur",
  "egg white": "egg-white",
  "tequila": "blanco-tequila",
  "agave": "agave-syrup",
  "orgeat": "orgeat",
};

function matchIngredientId(rawName: string): string | null {
  const clean = rawName.trim().toLowerCase();
  if (lookupMap.has(clean)) return lookupMap.get(clean)!;
  if (EXTRA_SYNONYMS[clean]) return EXTRA_SYNONYMS[clean];

  // Partial containment fallback for common prefixes like "freshly squeezed lemon juice"
  for (const [syn, id] of Object.entries(EXTRA_SYNONYMS)) {
    if (clean.includes(syn)) return id;
  }
  return null;
}

function inferMethod(preparation: string): Method {
  const p = preparation.toLowerCase();
  if (p.includes("blend")) return "blend";
  if (p.includes("shake")) return "shake";
  if (p.includes("stir")) return "stir";
  return "build";
}

function parseUnit(rawUnit?: string): RawUnit {
  const u = (rawUnit ?? "ml").trim().toLowerCase();
  if (u === "cl") return "cl";
  if (u === "oz") return "oz";
  if (u.includes("dash")) return "dash";
  if (u.includes("spoon")) return "barspoon";
  if (u.includes("drop")) return "drop";
  if (u.includes("top")) return "top";
  if (u === "ml") return "ml";
  return "piece";
}

interface RawIbaItem {
  name: string;
  category?: string;
  glass?: string;
  preparation?: string;
  garnish?: string;
  ingredients?: Array<{
    ingredient?: string;
    label?: string;
    amount?: number;
    unit?: string;
    special?: string;
  }>;
}

async function fetchIbaDataset(): Promise<{ url: string; data: RawIbaItem[] }> {
  for (const url of CANDIDATE_URLS) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "OsakeCocktailApp/1.0" },
      });
      if (!res.ok) continue;
      const json = (await res.json()) as RawIbaItem[];
      if (Array.isArray(json) && json.length > 0) {
        return { url, data: json };
      }
    } catch {
      // Try next mirror
    }
  }
  throw new Error("Unable to fetch IBA cocktail dataset from GitHub mirrors.");
}

async function main() {
  const { url, data } = await fetchIbaDataset();
  console.log(`[IBA Import] Fetched ${data.length} IBA recipes from ${url}`);

  const unmappedCounts = new Map<string, number>();
  const candidates = [];
  let alreadyVerified = 0;

  for (const item of data) {
    const slug = normalizeName(item.name);
    if (COCKTAIL_MAP[slug]) {
      alreadyVerified++;
      continue;
    }

    const method = inferMethod(item.preparation ?? "");
    const mappedIngredients: RecipeIngredient[] = [];
    const unmappedIngredients: string[] = [];

    for (const rawIng of item.ingredients ?? []) {
      const label = rawIng.ingredient ?? rawIng.label ?? rawIng.special ?? "";
      if (!label) continue;

      const matchedId = matchIngredientId(label);
      if (!matchedId) {
        unmappedIngredients.push(label);
        const key = label.trim().toLowerCase();
        unmappedCounts.set(key, (unmappedCounts.get(key) ?? 0) + 1);
        continue;
      }

      const unitRaw = parseUnit(rawIng.unit);
      const amountRaw = typeof rawIng.amount === "number" ? rawIng.amount : 1;
      const amountMl = convertToMl(amountRaw, unitRaw);

      mappedIngredients.push({
        ingredient_id: matchedId,
        amount_ml: amountMl,
        amount_raw: amountRaw,
        unit_raw: unitRaw,
        is_optional: false,
        note_zh: null,
      });
    }

    const fingerprint = computeRecipeFingerprint(mappedIngredients, method);
    const estimatedAbv = estimateRecipeAbv(
      mappedIngredients,
      method,
      INGREDIENT_MAP
    );

    candidates.push({
      id: slug,
      name: item.name,
      category: item.category ?? "IBA Official",
      glass_raw: item.glass ?? null,
      method,
      estimated_abv: estimatedAbv,
      recipe_fingerprint: fingerprint,
      ingredients: mappedIngredients,
      unmapped_ingredients: unmappedIngredients,
      garnish_raw: item.garnish ?? null,
      source_url: url,
      verification_status: "pending",
    });
  }

  const outPath = path.join(process.cwd(), "data", "iba-candidates.json");
  fs.writeFileSync(outPath, JSON.stringify(candidates, null, 2), "utf8");

  const topUnmapped = [...unmappedCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12);

  console.log(`Already verified in curated catalog: ${alreadyVerified}`);
  console.log(`New pending candidates written: ${candidates.length} -> ${outPath}`);
  console.log(`Fully mapped (0 unmapped ingredients): ${candidates.filter((c) => c.unmapped_ingredients.length === 0).length}`);
  if (topUnmapped.length > 0) {
    console.log("\nTop unmapped IBA ingredients to add to src/data/ingredients.ts:");
    for (const [name, cnt] of topUnmapped) {
      console.log(`  - ${name} (used in ${cnt} cocktails)`);
    }
  }
}

main().catch((err) => {
  console.error("[IBA Import] Failed:", err);
  process.exit(1);
});
