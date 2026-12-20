"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Copy,
  Heart,
  Minus,
  NotebookPen,
  Plus,
  Sparkles,
  Star,
} from "lucide-react";
import { MAX_JOURNAL_NOTE_LENGTH, useUserState } from "@/context/UserStateContext";
import { useCatalog } from "@/context/CatalogContext";
import { GLASS_LABELS, ICE_LABELS, METHOD_LABELS } from "@/lib/constants";
import { formatAmount } from "@/lib/format";
import { useHistoryState, VIEW_STATE_KEY } from "@/lib/history-state";
import { evaluateRecipeMatch, getDefaultRecipe } from "@/lib/matching";
import type { Cocktail, Recipe, RecipeIngredient } from "@/types/cocktail";

type DetailCocktail = Pick<Cocktail, "id" | "name" | "name_zh" | "recipes">;

const MAX_SERVINGS = 20;
const PRESET_SERVINGS = [1, 2, 4] as const;

const RecipeVersionContext = createContext<{
  cocktail: DetailCocktail;
  recipe: Recipe;
  setRecipeId: (id: string) => void;
  servings: number;
  setServings: (servings: number) => void;
} | null>(null);

function useRecipeVersion() {
  const ctx = useContext(RecipeVersionContext);
  if (!ctx) throw new Error("useRecipeVersion must be used inside RecipeVersionProvider");
  return ctx;
}

/** Shares the selected recipe version & batch servings between the sections of the detail page. */
export function RecipeVersionProvider({
  cocktail,
  children,
}: {
  cocktail: DetailCocktail;
  children: React.ReactNode;
}) {
  const [recipeId, setRecipeId] = useHistoryState("recipe", getDefaultRecipe(cocktail).id);
  const [servings, setServings] = useHistoryState("servings", 1);

  useEffect(() => {
    // The version saved on this history entry beats ?recipe= (back already restored it; reload has not).
    const requested =
      window.history.state?.[VIEW_STATE_KEY]?.recipe ??
      new URLSearchParams(window.location.search).get("recipe");
    if (requested && cocktail.recipes.some((r) => r.id === requested)) {
      setRecipeId(requested);
    }
  }, [cocktail.id, cocktail.recipes, setRecipeId]);

  const recipe = cocktail.recipes.find((r) => r.id === recipeId) ?? getDefaultRecipe(cocktail);
  const value = useMemo(
    () => ({ cocktail, recipe, setRecipeId, servings, setServings }),
    [cocktail, recipe, setRecipeId, servings, setServings]
  );
  return <RecipeVersionContext.Provider value={value}>{children}</RecipeVersionContext.Provider>;
}

/** Renders ml and oz side by side; CSS on <html data-unit> shows one (no hydration flash). */
export function Amount({ item, servings = 1 }: { item: RecipeIngredient; servings?: number }) {
  return (
    <>
      <span className="unit-ml">{formatAmount(item, "ml", servings)}</span>
      <span className="unit-oz">{formatAmount(item, "oz", servings)}</span>
    </>
  );
}

export function CocktailActions() {
  const { cocktail, recipe, servings } = useRecipeVersion();
  const { state, hydrated, isFavorite, toggleFavorite } = useUserState();
  const { ingredientMap } = useCatalog();
  const [copied, setCopied] = useState(false);
  const fav = hydrated && isFavorite(cocktail.id);

  const handleCopyRecipe = async () => {
    const servingsSuffix = servings > 1 ? `（×${servings} 杯）` : "";
    const lines = [
      `${cocktail.name_zh === cocktail.name ? cocktail.name : `${cocktail.name_zh} (${cocktail.name})`} — ${recipe.recipe_name}${servingsSuffix}`,
      `技法：${METHOD_LABELS[recipe.method]} | 酒杯：${GLASS_LABELS[recipe.glass]} | 冰块：${ICE_LABELS[recipe.ice]}`,
      "",
      servings > 1 ? `配料（${servings} 杯份）：` : "配料：",
      ...recipe.ingredients.map((ri) => {
        const ing = ingredientMap[ri.ingredient_id];
        return `- ${ing?.name_zh ?? ri.ingredient_id}：${formatAmount(ri, state.unit, servings)}${ri.note_zh ? `（${ri.note_zh}）` : ""}`;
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
        className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-surface/65 px-3 py-1.5 text-xs text-secondary backdrop-blur-md transition-all duration-200 hover:border-accent-border hover:text-primary"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-[#A4E8C4]" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
        <span aria-live="polite">{copied ? "已复制配方" : "复制配方"}</span>
      </button>
      <button
        type="button"
        onClick={() => toggleFavorite(cocktail.id)}
        aria-pressed={fav}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs backdrop-blur-md transition-all duration-200 ${
          fav
            ? "border-amber/60 bg-amber/[0.18] text-amber shadow-[0_0_18px_-6px_rgba(216,167,96,0.45)]"
            : "border-white/[0.09] bg-surface/65 text-secondary hover:border-accent-border hover:text-primary"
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
    <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-emerald/50 bg-emerald/85 px-3 py-1 text-xs font-medium text-primary shadow-[0_4px_14px_-4px_rgba(0,0,0,0.7)] backdrop-blur-md">
      <Sparkles className="h-3.5 w-3.5 text-[#A8ECC8]" />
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
        <div key={label} className="speakeasy-panel rounded-xl px-3.5 py-2.5">
          <div className="text-[11px] text-muted">{label}</div>
          <div className="tabular-nums mt-0.5 text-sm font-medium text-primary">{value}</div>
        </div>
      ))}
    </>
  );
}

export function RecipePanel() {
  const { cocktail, recipe, setRecipeId, servings, setServings } = useRecipeVersion();
  const { state, hydrated, setUnit, toggleBarIngredient } = useUserState();
  const { ingredientMap, bar, hasBar } = useCatalog();

  const adjustServings = (delta: number) => {
    setServings(Math.min(MAX_SERVINGS, Math.max(1, servings + delta)));
  };

  return (
    <section className="speakeasy-panel rounded-2xl p-5 sm:p-6">
      {/* Version tabs + servings multiplier + ml/oz unit toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="配方版本">
          {cocktail.recipes.map((r) => {
            const active = r.id === recipe.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setRecipeId(r.id)}
                aria-pressed={active}
                className={`rounded-lg border px-3 py-1.5 text-xs transition-all duration-150 ${
                  active
                    ? "border-amber/70 bg-amber/[0.18] font-semibold text-amber shadow-[0_0_16px_-6px_rgba(216,167,96,0.5)]"
                    : "border-white/[0.07] bg-canvas/45 text-secondary hover:border-accent-border hover:text-primary"
                }`}
              >
                {r.recipe_name}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Batch scaling controls */}
          <div
            className="inline-flex items-center rounded-lg border border-white/[0.08] bg-canvas/65 p-0.5 text-xs"
            role="group"
            aria-label="杯数倍增"
          >
            {PRESET_SERVINGS.map((n) => {
              const active = servings === n;
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => setServings(n)}
                  aria-pressed={active}
                  className={`tabular-nums rounded-md px-2 py-1 font-medium transition-colors ${
                    active ? "bg-amber text-canvas" : "text-secondary hover:text-primary"
                  }`}
                >
                  {n}×
                </button>
              );
            })}
            <span className="mx-0.5 h-3.5 w-px bg-white/[0.09]" aria-hidden />
            <button
              type="button"
              onClick={() => adjustServings(-1)}
              disabled={servings <= 1}
              aria-label="减少一杯"
              className="rounded-md p-1 text-secondary transition-colors hover:text-primary disabled:opacity-35"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span
              className="tabular-nums min-w-[2.4rem] text-center text-[11px] font-medium text-primary"
              aria-live="polite"
            >
              {servings} 杯
            </span>
            <button
              type="button"
              onClick={() => adjustServings(1)}
              disabled={servings >= MAX_SERVINGS}
              aria-label="增加一杯"
              className="rounded-md p-1 text-secondary transition-colors hover:text-primary disabled:opacity-35"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>

          <div
            className="inline-flex rounded-lg border border-white/[0.08] bg-canvas/65 p-0.5 text-xs"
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
      </div>

      {/* Ingredients & Steps two columns */}
      <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-12">
        <div className="space-y-3 md:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif-zh text-base font-semibold text-primary">配料清单</h2>
          </div>

          <ul className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.07] bg-canvas/45">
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
                          ? "bg-amber/55"
                          : owned
                            ? "bg-[#65CE98] shadow-[0_0_8px_rgba(101,206,152,0.55)]"
                            : "border border-muted bg-transparent"
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-1.5">
                        <Link
                          href={`/ingredients/${item.ingredient_id}`}
                          className="text-sm font-medium text-primary transition-colors hover:text-amber"
                        >
                          {ing?.name_zh ?? item.ingredient_id}
                        </Link>
                        {item.is_optional && (
                          <span className="rounded-full bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-muted">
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
                      <Amount item={item} servings={servings} />
                    </span>
                    {hydrated && !owned && !item.is_optional && (
                      <button
                        type="button"
                        onClick={() => toggleBarIngredient(item.ingredient_id)}
                        title="加入我的酒柜"
                        aria-label={`将${ing?.name_zh ?? item.ingredient_id}加入我的酒柜`}
                        className="rounded-md border border-white/[0.08] p-1 text-muted transition-colors hover:border-accent-border hover:text-amber"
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
              <li key={idx} className="flex gap-3.5 text-[15px] leading-[1.85] text-primary/90">
                <span className="tabular-nums mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-accent-border/80 bg-amber/[0.12] text-xs font-semibold text-amber shadow-[0_0_12px_-4px_rgba(216,167,96,0.4)]">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          <div className="grid grid-cols-1 gap-3 rounded-xl border border-white/[0.07] bg-canvas/45 p-4 text-xs sm:grid-cols-2">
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

function formatDateShort(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}`;
}

/** Local personal check-in, 1-5 star rating, and tasting/tweak notes for this cocktail. */
export function PersonalJournalCard() {
  const { cocktail } = useRecipeVersion();
  const { hydrated, getJournalEntry, toggleMade, setRating, setNote } = useUserState();
  const entry = hydrated ? getJournalEntry(cocktail.id) : undefined;
  const [draft, setDraft] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraft(entry?.note ?? "");
  }, [entry?.note, cocktail.id]);

  const made = Boolean(entry?.made);
  const rating = entry?.rating ?? 0;
  const dirty = draft.trim() !== (entry?.note ?? "").trim();

  const handleSaveNote = () => {
    setNote(cocktail.id, draft);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <section className="speakeasy-panel rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-amber">
          <NotebookPen className="h-4 w-4" />
          <h2 className="font-serif-zh text-base font-semibold text-primary">我的调酒记录</h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Made check-in button */}
          <button
            type="button"
            onClick={() => toggleMade(cocktail.id)}
            disabled={!hydrated}
            aria-pressed={made}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              made
                ? "border-emerald/55 bg-emerald/22 text-[#A4E8C4]"
                : "border-white/[0.08] bg-canvas/55 text-secondary hover:border-accent-border hover:text-primary"
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>
              {made
                ? `已调过${entry?.madeAt ? ` · ${formatDateShort(entry.madeAt)}` : ""}`
                : "标记为已调过"}
            </span>
          </button>

          {/* 1-5 Star rating */}
          <div className="inline-flex items-center gap-0.5 rounded-lg border border-white/[0.08] bg-canvas/55 px-2 py-1" role="group" aria-label="个人评分">
            {[1, 2, 3, 4, 5].map((star) => {
              const filled = star <= rating;
              return (
                <button
                  key={star}
                  type="button"
                  disabled={!hydrated}
                  onClick={() => setRating(cocktail.id, rating === star ? undefined : star)}
                  aria-label={rating === star ? `取消 ${star} 星评分` : `评为 ${star} 星`}
                  aria-pressed={rating === star}
                  className="p-0.5 transition-transform hover:scale-110"
                >
                  <Star
                    className={`h-4 w-4 ${
                      filled ? "fill-amber text-amber" : "text-muted hover:text-amber/70"
                    }`}
                  />
                </button>
              );
            })}
            {rating > 0 && (
              <span className="tabular-nums ml-1 text-[11px] font-medium text-amber">
                {rating}.0
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Tasting / tweak note */}
      <div className="mt-4 space-y-2">
        <textarea
          aria-label="个人调酒笔记"
          rows={2}
          maxLength={MAX_JOURNAL_NOTE_LENGTH}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (hydrated && dirty) handleSaveNote();
          }}
          className="speakeasy-input w-full resize-y rounded-xl px-3.5 py-2.5 text-sm text-primary placeholder:text-muted focus:outline-none"
        />
        <div className="flex items-center justify-between text-[11px] text-muted">
          <span aria-live="polite" className="text-[#A4E8C4]">
            {savedNotice ? "已保存到本地调酒记录" : ""}
          </span>
          <div className="flex items-center gap-3">
            <span className="tabular-nums">
              {draft.length}/{MAX_JOURNAL_NOTE_LENGTH}
            </span>
            <button
              type="button"
              onClick={handleSaveNote}
              disabled={!hydrated || !dirty}
              className="rounded-lg border border-accent-border bg-amber/15 px-3 py-1 text-xs font-medium text-amber transition-colors hover:bg-amber/25 disabled:cursor-not-allowed disabled:opacity-40"
            >
              保存笔记
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
