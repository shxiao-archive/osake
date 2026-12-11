import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { COCKTAIL_MAP, COCKTAILS } from "../src/data/cocktails";
import { INGREDIENT_MAP } from "../src/data/ingredients";
import { formatAmount } from "../src/lib/format";
import {
  buildSatisfiedMap,
  computePurchaseRecommendations,
  evaluateCocktailMatch,
  filterCocktails,
  getAncestorIds,
} from "../src/lib/matching";
import {
  computeRecipeFingerprint,
  convertToMl,
  estimateRecipeAbv,
} from "../src/lib/pipeline";

describe("Ingredient Tree & My Bar Matching", () => {
  it("resolves upward ancestor chain (London Dry Gin -> Dry Gin -> Gin)", () => {
    const ancestors = getAncestorIds("london-dry-gin");
    assert.deepEqual(ancestors, ["london-dry-gin", "dry-gin", "gin"]);
  });

  it("satisfies parent ingredient requirements when user owns a child spirit", () => {
    const satisfied = buildSatisfiedMap(["london-dry-gin"]);
    assert.equal(satisfied["gin"], "london-dry-gin");
    assert.equal(satisfied["dry-gin"], "london-dry-gin");
    assert.equal(satisfied["old-tom-gin"], undefined);
  });

  it("matches Negroni as makeable with London Dry Gin + Campari + Sweet Vermouth", () => {
    const negroni = COCKTAIL_MAP["negroni"];
    const res = evaluateCocktailMatch(
      negroni,
      ["london-dry-gin", "campari", "sweet-vermouth"],
      true
    );
    assert.equal(res.missingCount, 0);
    assert.equal(res.satisfiedByChildMap["gin"], "london-dry-gin");
  });

  it("computes purchase recommendations for cocktails missing 1 ingredient", () => {
    const recs = computePurchaseRecommendations(
      COCKTAILS,
      ["london-dry-gin", "campari"],
      true,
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
        query: "",
        baseSpiritIds: [],
        flavorNotes: ["bittersweet", "herbal"],
        abvRange: "all",
        methods: [],
        glasses: [],
        difficulties: [],
        tags: [],
        barFilter: "all",
        sort: "recommended",
      },
      [],
      true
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
        query: "",
        baseSpiritIds: ["non-alcoholic"],
        flavorNotes: [],
        abvRange: "all",
        methods: [],
        glasses: [],
        difficulties: [],
        tags: [],
        barFilter: "all",
        sort: "recommended",
      },
      [],
      true
    );
    assert.ok(res.length >= 3, `Expected at least 3 mocktails, got ${res.length}`);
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
    assert.equal(formatAmount(item, "oz"), "1.5 oz");
  });
});
