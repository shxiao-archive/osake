import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sanitizeUserState } from "../src/context/UserStateContext";
import { COCKTAIL_MAP, COCKTAILS } from "../src/data/cocktails";
import { INGREDIENT_MAP, INGREDIENTS } from "../src/data/ingredients";
import { STARTER_BAR_PRESETS } from "../src/lib/constants";
import { INITIAL_FILTERS, parseFilters, serializeFilters } from "../src/lib/filters";
import { formatAmount, formatOz } from "../src/lib/format";
import { resolveImageUrl } from "../src/lib/images";
import {
  buildSatisfiedMap,
  computePurchaseRecommendations,
  createBarContext,
  evaluateCocktailMatch,
  filterCocktails,
  getAncestorIds,
  getDefaultRecipe,
  getDescendantIds,
} from "../src/lib/matching";
import {
  computeRecipeFingerprint,
  convertToMl,
  estimateRecipeAbv,
  validateDataset,
} from "../src/lib/pipeline";
import { toCocktailSummary } from "../src/lib/summary";

const bar = (ids: string[], ignorePantry = true) =>
  createBarContext(ids, INGREDIENT_MAP, ignorePantry);

describe("Ingredient Tree & My Bar Matching", () => {
  it("resolves upward ancestor chain (London Dry Gin -> Dry Gin -> Gin)", () => {
    const ancestors = getAncestorIds("london-dry-gin", INGREDIENT_MAP);
    assert.deepEqual(ancestors, ["london-dry-gin", "dry-gin", "gin"]);
  });

  it("satisfies parent ingredient requirements when user owns a child spirit", () => {
    const satisfied = buildSatisfiedMap(["london-dry-gin"], INGREDIENT_MAP);
    assert.equal(satisfied["gin"], "london-dry-gin");
    assert.equal(satisfied["dry-gin"], "london-dry-gin");
    assert.equal(satisfied["old-tom-gin"], undefined);
  });

  it("matches Negroni as makeable with London Dry Gin + Campari + Sweet Vermouth", () => {
    const negroni = COCKTAIL_MAP["negroni"];
    const res = evaluateCocktailMatch(
      negroni,
      bar(["london-dry-gin", "campari", "sweet-vermouth"])
    );
    assert.equal(res.missingCount, 0);
    assert.equal(res.satisfiedByChildMap["gin"], "london-dry-gin");
  });

  it("computes purchase recommendations for cocktails missing 1 ingredient", () => {
    const recs = computePurchaseRecommendations(
      COCKTAILS,
      bar(["london-dry-gin", "campari"]),
      5
    );
    const vermouthRec = recs.find((r) => r.ingredient.id === "sweet-vermouth");
    assert.ok(vermouthRec, "sweet-vermouth should be recommended to unlock Negroni");
    assert.ok(vermouthRec.unlocksCount >= 1);
  });

  it("filters cocktails by multiple industry flavor notes (intersection)", () => {
    const res = filterCocktails(
      COCKTAILS,
      {
        ...INITIAL_FILTERS,
        flavorNotes: ["bittersweet", "herbal"],
      },
      bar([])
    );
    assert.ok(res.length >= 3);
    assert.ok(
      res.every(
        (c) =>
          c.flavor_notes.includes("bittersweet") &&
          c.flavor_notes.includes("herbal")
      )
    );
  });

  it("filters zero-proof mocktails cleanly via non-alcoholic base spirit", () => {
    const res = filterCocktails(
      COCKTAILS,
      {
        ...INITIAL_FILTERS,
        baseSpiritIds: ["non-alcoholic"],
      },
      bar([])
    );
    assert.ok(res.length >= 3, `Expected at least 3 mocktails, got ${res.length}`);
  });

  it("matches ingredient keywords across alternate recipe versions", () => {
    const res = filterCocktails(
      COCKTAILS,
      {
        ...INITIAL_FILTERS,
        query: "黑麦威士忌",
      },
      bar([])
    );
    assert.ok(res.some((c) => c.id === "old-fashioned"));
  });
});

describe("Data Pipeline (Unit Conversion, Fingerprints, ABV)", () => {
  it("converts oz, cl, barspoon, and dash to ml accurately", () => {
    assert.equal(convertToMl(1.5, "oz"), 45);
    assert.equal(convertToMl(3, "cl"), 30);
    assert.equal(convertToMl(1, "barspoon"), 5);
    assert.equal(convertToMl(2, "dash"), 2);
    assert.equal(convertToMl(1, "top"), null);
  });

  it("produces identical fingerprints within ±2ml tolerance and differs across methods", () => {
    const r1 = [
      { ingredient_id: "gin", amount_ml: 30, amount_raw: 30, unit_raw: "ml" as const, is_optional: false, note_zh: null },
      { ingredient_id: "campari", amount_ml: 30, amount_raw: 30, unit_raw: "ml" as const, is_optional: false, note_zh: null },
    ];
    const r2 = [
      { ingredient_id: "campari", amount_ml: 30.5, amount_raw: 30.5, unit_raw: "ml" as const, is_optional: false, note_zh: null },
      { ingredient_id: "gin", amount_ml: 29.5, amount_raw: 29.5, unit_raw: "ml" as const, is_optional: false, note_zh: null },
    ];
    assert.equal(
      computeRecipeFingerprint(r1, "stir"),
      computeRecipeFingerprint(r2, "stir")
    );
    assert.notEqual(
      computeRecipeFingerprint(r1, "stir"),
      computeRecipeFingerprint(r1, "shake")
    );
  });

  it("estimates finished ABV accurately with dilution factor", () => {
    const negroni = COCKTAIL_MAP["negroni"].recipes[0];
    const abv = estimateRecipeAbv(
      negroni.ingredients,
      negroni.method,
      INGREDIENT_MAP,
      negroni.ice
    );
    assert.ok(abv > 20 && abv < 26, `Expected Negroni ABV ~22%, got ${abv}%`);
  });

  it("formats ml and oz amounts cleanly", () => {
    const item = {
      ingredient_id: "gin",
      amount_ml: 45,
      amount_raw: 45,
      unit_raw: "ml" as const,
      is_optional: false,
      note_zh: null,
    };
    assert.equal(formatAmount(item, "ml"), "45 ml");
    assert.equal(formatAmount(item, "oz"), "1½ oz");
  });
});

describe("Matching edge cases", () => {
  it("works on slim CocktailSummary objects (what pages ship to the client)", () => {
    const summary = toCocktailSummary(COCKTAIL_MAP["negroni"]);
    const res = evaluateCocktailMatch(summary, bar(["gin", "campari", "sweet-vermouth"]));
    assert.equal(res.missingCount, 0);
  });

  it("does not satisfy a child requirement with a parent ingredient", () => {
    const satisfied = buildSatisfiedMap(["gin"], INGREDIENT_MAP);
    assert.equal(satisfied["london-dry-gin"], undefined);
  });

  it("returns descendants including self, without duplicates", () => {
    const ids = getDescendantIds("gin", INGREDIENTS);
    assert.equal(ids[0], "gin");
    assert.ok(ids.includes("london-dry-gin"));
    assert.equal(new Set(ids).size, ids.length);
  });

  it("throws a clear error for a cocktail without recipes", () => {
    assert.throws(() => getDefaultRecipe({ id: "empty", recipes: [] }), /empty/);
  });

  it("handles an unknown bar id without crashing", () => {
    const res = evaluateCocktailMatch(COCKTAIL_MAP["negroni"], bar(["does-not-exist"]));
    assert.ok(res.missingCount > 0);
  });
});

describe("Dataset integrity", () => {
  it("passes validateDataset with zero errors", () => {
    const { errors } = validateDataset(INGREDIENTS, COCKTAILS);
    assert.deepEqual(errors, []);
  });

  it("has an acyclic ingredient tree whose children share the parent category", () => {
    for (const ing of INGREDIENTS) {
      const chain = getAncestorIds(ing.id, INGREDIENT_MAP);
      const root = INGREDIENT_MAP[chain[chain.length - 1]];
      assert.equal(root.parent_id, null, `${ing.id} does not reach a root`);
      if (ing.parent_id) {
        assert.equal(INGREDIENT_MAP[ing.parent_id].category, ing.category, ing.id);
      }
    }
  });

  it("has no duplicate recipe fingerprints across the catalog", () => {
    const fps = COCKTAILS.flatMap((c) =>
      c.recipes.map((r) => computeRecipeFingerprint(r.ingredients, r.method))
    );
    assert.equal(new Set(fps).size, fps.length);
  });

  it("gives every cocktail and ingredient a clean display name without mechanical AI suffixes", () => {
    const mechanical = /(\s特调$|^[A-Za-z0-9].*（[\u4e00-\u9fff]+）$)/;
    for (const c of COCKTAILS) {
      assert.ok(c.name_zh.trim().length > 0, c.id);
      assert.doesNotMatch(c.name_zh, mechanical, `${c.id}: ${c.name_zh}`);
      assert.ok(!c.name.includes("\u00a0") && !c.name_zh.includes("\u00a0"), c.id);
    }
    for (const i of INGREDIENTS) {
      assert.ok(i.name_zh.trim().length > 0, i.id);
      assert.doesNotMatch(i.name_zh, mechanical, `${i.id}: ${i.name_zh}`);
    }
    // Regression checks for previously mistranslated terms
    assert.equal(INGREDIENT_MAP["batter"].name_zh, "香料黄油基底");
    assert.equal(INGREDIENT_MAP["pimms-1"].name_zh, "飘仙一号");
    assert.equal(INGREDIENT_MAP["cocchi-aperitivo-americano"].name_zh, "Cocchi Americano");
    assert.equal(COCKTAIL_MAP["hugo-spritz"].name_zh, "雨果气泡酒");
    assert.equal(COCKTAIL_MAP["mulled-wine"].name_zh, "热红酒");
    assert.equal(COCKTAIL_MAP["sangria"].name_zh, "桑格利亚");
  });

  it("names starter presets with their real ingredient count", () => {
    for (const preset of STARTER_BAR_PRESETS) {
      const n = Number(preset.name.match(/(\d+) 样/)?.[1]);
      assert.equal(n, preset.ingredientIds.length, preset.name);
      for (const id of preset.ingredientIds) assert.ok(INGREDIENT_MAP[id], id);
    }
  });
});

describe("Display formatting", () => {
  it("formats small and large oz amounts as bar fractions", () => {
    assert.equal(formatOz(22.5), "¾ oz");
    assert.equal(formatOz(7.5), "¼ oz");
    assert.equal(formatOz(3.75), "⅛ oz");
    assert.equal(formatOz(30), "1 oz");
    assert.equal(formatOz(60), "2 oz");
    assert.equal(formatOz(52.5), "1¾ oz");
    assert.equal(formatOz(0.5), "<⅛ oz");
  });

  it("labels dash and drop differently", () => {
    const base = { amount_ml: 1, amount_raw: 2 };
    assert.equal(formatAmount({ ...base, unit_raw: "dash" }, "ml"), "2 抖 (dash)");
    assert.equal(formatAmount({ ...base, unit_raw: "drop" }, "oz"), "2 滴 (drop)");
  });
});

describe("URL filter state", () => {
  it("round-trips filters through the query string", () => {
    const filters = {
      ...INITIAL_FILTERS,
      query: "金酒 sour",
      baseSpiritIds: ["gin", "mezcal"],
      flavorNotes: ["citrus", "herbal"] as typeof INITIAL_FILTERS.flavorNotes,
      methods: ["blend", "roll"] as typeof INITIAL_FILTERS.methods,
      glasses: ["nick-and-nora", "tiki"] as typeof INITIAL_FILTERS.glasses,
      tags: ["3 原料快手"],
      sort: "name" as const,
    };
    const parsed = parseFilters(new URLSearchParams(serializeFilters(filters)));
    assert.deepEqual(parsed.filters, filters);
    assert.deepEqual(parsed.invalid, []);
  });

  it("serializes defaults to an empty string", () => {
    assert.equal(serializeFilters(INITIAL_FILTERS), "");
  });

  it("drops and reports invalid values", () => {
    const { filters, invalid } = parseFilters(
      new URLSearchParams("glass=bucket&sort=abv-desc&spirit=Gin!&method=shake&q=" + "x".repeat(200))
    );
    assert.deepEqual(filters.glasses, []);
    assert.equal(filters.sort, "recommended");
    assert.deepEqual(filters.baseSpiritIds, []);
    assert.deepEqual(filters.methods, ["shake"]);
    assert.equal(filters.query.length, 100);
    assert.deepEqual(invalid.sort(), ["glass", "q", "sort", "spirit"]);
  });
});

describe("Backup import sanitizing", () => {
  it("keeps only well-formed, known, unique ids and a valid unit", () => {
    const state = sanitizeUserState(
      {
        version: 1,
        myBarIngredientIds: ["gin", "gin", "<script>", 42, "ghost-spirit"],
        favoriteCocktailIds: ["negroni", "../etc/passwd"],
        unit: "gallon",
        ignorePantry: "yes",
      },
      {
        ingredientIds: new Set(INGREDIENTS.map((i) => i.id)),
        cocktailIds: new Set(COCKTAILS.map((c) => c.id)),
      }
    );
    assert.ok(state);
    assert.deepEqual(state.myBarIngredientIds, ["gin"]);
    assert.deepEqual(state.favoriteCocktailIds, ["negroni"]);
    assert.equal(state.unit, "ml");
  });

  it("rejects non-object payloads", () => {
    assert.equal(sanitizeUserState(null), null);
    assert.equal(sanitizeUserState([1, 2]), null);
    assert.equal(sanitizeUserState("x"), null);
  });
});

describe("Image URL resolution (local vs R2)", () => {
  it("keeps relative paths when no CDN base is configured", () => {
    assert.equal(
      resolveImageUrl("/images/cocktails/negroni.webp", ""),
      "/images/cocktails/negroni.webp"
    );
  });

  it("prepends R2 base URL and strips trailing slashes", () => {
    assert.equal(
      resolveImageUrl("/images/cocktails/negroni.webp", "https://img.osake.bar/"),
      "https://img.osake.bar/images/cocktails/negroni.webp"
    );
  });

  it("preserves already-absolute URLs unchanged", () => {
    assert.equal(
      resolveImageUrl("https://other.cdn.example/a.webp", "https://img.osake.bar"),
      "https://other.cdn.example/a.webp"
    );
  });
});
