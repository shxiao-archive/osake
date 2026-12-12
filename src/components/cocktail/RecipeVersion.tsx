"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, Copy, Heart, Plus, Sparkles } from "lucide-react";
import { useUserState } from "@/context/UserStateContext";
import { useCatalog } from "@/context/CatalogContext";
import { GLASS_LABELS, ICE_LABELS, METHOD_LABELS } from "@/lib/constants";
import { formatAmount } from "@/lib/format";
import { evaluateRecipeMatch, getDefaultRecipe } from "@/lib/matching";
import type { Cocktail, Recipe, RecipeIngredient } from "@/types/cocktail";

type DetailCocktail = Pick<Cocktail, "id" | "name" | "name_zh" | "recipes">;

const RecipeVersionContext = createContext<{
  cocktail: DetailCocktail;
  recipe: Recipe;
  setRecipeId: (id: string) => void;
} | null>(null);

function useRecipeVersion() {
  const ctx = useContext(RecipeVersionContext);
  if (!ctx) throw new Error("useRecipeVersion must be used inside RecipeVersionProvider");
  return ctx;
}

/** Shares the selected recipe version between the server-rendered sections of the detail page. */
export function RecipeVersionProvider({
  cocktail,
  children,
}: {
  cocktail: DetailCocktail;
  children: React.ReactNode;
}) {
  const [recipeId, setRecipeId] = useState(() => getDefaultRecipe(cocktail).id);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("recipe");
    if (requested && cocktail.recipes.some((r) => r.id === requested)) {
      setRecipeId(requested);
    }
  }, [cocktail.id, cocktail.recipes]);

  const recipe = cocktail.recipes.find((r) => r.id === recipeId) ?? getDefaultRecipe(cocktail);
  const value = useMemo(() => ({ cocktail, recipe, setRecipeId }), [cocktail, recipe]);
  return <RecipeVersionContext.Provider value={value}>{children}</RecipeVersionContext.Provider>;
}

/** Renders ml and oz side by side; CSS on <html data-unit> shows one (no hydration flash). */
export function Amount({ item }: { item: RecipeIngredient }) {
  return (
    <>
      <span className="unit-ml">{formatAmount(item, "ml")}</span>
      <span className="unit-oz">{formatAmount(item, "oz")}</span>
    </>
  );
}

export function CocktailActions() {
  const { cocktail, recipe } = useRecipeVersion();
  const { state, hydrated, isFavorite, toggleFavorite } = useUserState();
  const { ingredientMap } = useCatalog();
  const [copied, setCopied] = useState(false);
  const fav = hydrated && isFavorite(cocktail.id);

  const handleCopyRecipe = async () => {
    const lines = [
      `${cocktail.name_zh === cocktail.name ? cocktail.name : `${cocktail.name_zh} (${cocktail.name})`} — ${recipe.recipe_name}`,
      `技法：${METHOD_LABELS[recipe.method]} | 酒杯：${GLASS_LABELS[recipe.glass]} | 冰块：${ICE_LABELS[recipe.ice]}`,
      "",
      "配料：",
      ...recipe.ingredients.map((ri) => {
        const ing = ingredientMap[ri.ingredient_id];
        return `- ${ing?.name_zh ?? ri.ingredient_id}：${formatAmount(ri, state.unit)}${ri.note_zh ? `（${ri.note_zh}）` : ""}`;
      }),
      "",
      "步骤：",
      ...recipe.steps_zh.map((s, i) => `${i + 1}. ${s}`),
      "",
      `装饰：${recipe.garnish_zh}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard can be blocked (insecure context / permissions); nothing to recover.
    }
  };

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={handleCopyRecipe}
        className="inline-flex items-center gap-1.5 rounded-lg border border-subtle bg-surface px-3 py-1.5 text-xs text-secondary transition-colors hover:border-accent-border hover:text-primary"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-[#9FE0BE]" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
        <span aria-live="polite">{copied ? "已复制配方" : "复制配方"}</span>
      </button>
      <button
        type="button"
        onClick={() => toggleFavorite(cocktail.id)}
        aria-pressed={fav}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-colors ${
          fav
            ? "border-amber/60 bg-amber/20 text-amber"
            : "border-subtle bg-surface text-secondary hover:border-accent-border hover:text-primary"
        }`}
      >
        <Heart className={`h-3.5 w-3.5 ${fav ? "fill-current" : ""}`} />
        {fav ? "已收藏" : "收藏"}
      </button>
    </div>
  );
}

export function MakeableBadge() {
  const { recipe } = useRecipeVersion();
  const { bar, hasBar } = useCatalog();
  if (!hasBar || evaluateRecipeMatch(recipe, bar).missingIngredientIds.length > 0) return null;
  return (
    <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-emerald/50 bg-emerald/85 px-3 py-1 text-xs font-medium text-primary backdrop-blur-sm">
      <Sparkles className="h-3.5 w-3.5 text-[#9FE0BE]" />
      当前酒柜立即可做
    </span>
  );
}

/** The four spec cells that change with the selected recipe version. */
export function RecipeSpecs() {
  const { recipe } = useRecipeVersion();
  const cells = [
    ["制作技法", METHOD_LABELS[recipe.method]],
    ["推荐酒杯", GLASS_LABELS[recipe.glass]],
    ["冰块", ICE_LABELS[recipe.ice]],
    ["装饰物", recipe.garnish_zh || "无"],
  ];
  return (
    <>
      {cells.map(([label, value]) => (
        <div key={label} className="rounded-xl border border-subtle bg-surface px-3 py-2.5">
          <div className="text-[11px] text-muted">{label}</div>
          <div className="tabular-nums mt-0.5 text-sm font-medium text-primary">{value}</div>
        </div>
      ))}
    </>
  );
}

export function RecipePanel() {
  const { cocktail, recipe, setRecipeId } = useRecipeVersion();
  const { state, hydrated, setUnit, toggleBarIngredient } = useUserState();
  const { ingredientMap, bar, hasBar } = useCatalog();

  return (
    <section className="rounded-2xl border border-subtle bg-surface p-5 sm:p-6">
      {/* Version tabs + ml/oz unit toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-subtle pb-4">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="配方版本">
          {cocktail.recipes.map((r) => {
            const active = r.id === recipe.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setRecipeId(r.id)}
                aria-pressed={active}
                className={`rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                  active
                    ? "border-amber bg-amber/20 font-semibold text-amber"
                    : "border-subtle bg-canvas/50 text-secondary hover:border-accent-border hover:text-primary"
                }`}
              >
                {r.recipe_name}
              </button>
            );
          })}
        </div>

        <div
          className="inline-flex rounded-lg border border-subtle bg-canvas p-0.5 text-xs"
          role="group"
          aria-label="单位切换"
        >
          {(["ml", "oz"] as const).map((u) => {
            // Before hydration neither button is highlighted, so a saved "oz" never flashes "ml".
            const active = hydrated && state.unit === u;
            return (
              <button
                key={u}
                type="button"
                onClick={() => setUnit(u)}
                aria-pressed={active}
                className={`rounded-md px-3 py-1 font-medium transition-colors ${
                  active ? "bg-amber text-canvas" : "text-secondary hover:text-primary"
                }`}
              >
                {u}
              </button>
            );
          })}
        </div>
      </div>

      {/* Ingredients & Steps two columns */}
      <div className="mt-6 grid gap-8 md:grid-cols-12">
        <div className="space-y-3 md:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif-zh text-base font-semibold text-primary">配料清单</h2>
          </div>

          <ul className="divide-y divide-subtle rounded-xl border border-subtle bg-canvas/40">
            {recipe.ingredients.map((item) => {
              const ing = ingredientMap[item.ingredient_id];
              const satisfiedBy = hasBar ? bar.satisfiedMap[item.ingredient_id] : undefined;
              const owned = Boolean(satisfiedBy) || (hasBar && bar.ignorePantry && ing?.is_pantry);
              const satisfiedChild =
                satisfiedBy && satisfiedBy !== item.ingredient_id
                  ? ingredientMap[satisfiedBy]
                  : null;

              return (
                <li
                  key={`${item.ingredient_id}-${item.amount_raw}`}
                  className="flex items-center justify-between gap-3 px-3.5 py-3"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span
                      aria-hidden
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        !hasBar
                          ? "bg-amber/50"
                          : owned
                            ? "bg-[#5BC28E]"
                            : "border border-muted bg-transparent"
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-1.5">
                        <Link
                          href={`/ingredients/${item.ingredient_id}`}
                          className="text-sm font-medium text-primary hover:text-amber"
                        >
                          {ing?.name_zh ?? item.ingredient_id}
                        </Link>
                        {item.is_optional && (
                          <span className="rounded bg-elevated px-1.5 py-0.5 text-[10px] text-muted">
                            可选
                          </span>
                        )}
                        {hasBar && (
                          <span className="sr-only">{owned ? "（酒柜已有）" : "（酒柜缺少）"}</span>
                        )}
                      </div>
                      {item.note_zh && <p className="text-[11px] text-secondary">{item.note_zh}</p>}
                      {satisfiedChild && (
                        <p className="text-[11px] text-[#8CD9B2]">
                          由酒柜中的「{satisfiedChild.name_zh}」满足
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="tabular-nums text-sm font-medium text-amber">
                      <Amount item={item} />
                    </span>
                    {hydrated && !owned && !item.is_optional && (
                      <button
                        type="button"
                        onClick={() => toggleBarIngredient(item.ingredient_id)}
                        title="加入我的酒柜"
                        aria-label={`将${ing?.name_zh ?? item.ingredient_id}加入我的酒柜`}
                        className="rounded-md border border-subtle p-1 text-muted transition-colors hover:border-accent-border hover:text-amber"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="space-y-5 md:col-span-7">
          <h2 className="font-serif-zh text-base font-semibold text-primary">制作步骤</h2>

          <ol className="space-y-3.5">
            {recipe.steps_zh.map((step, idx) => (
              <li key={idx} className="flex gap-3.5 text-[15px] leading-[1.8] text-primary/90">
                <span className="tabular-nums mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-accent-border bg-amber/10 text-xs font-semibold text-amber">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          <div className="grid gap-3 rounded-xl border border-subtle bg-canvas/50 p-4 text-xs sm:grid-cols-2">
            <div>
              <span className="text-muted">装饰物</span>
              <p className="mt-1 text-sm text-primary">{recipe.garnish_zh}</p>
            </div>
            <div>
              <span className="text-muted">出处</span>
              <p className="mt-1 text-sm text-primary">
                {recipe.source_name}
                {recipe.creator ? ` · ${recipe.creator}` : ""}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
