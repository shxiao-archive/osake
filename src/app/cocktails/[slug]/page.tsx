"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Copy,
  Heart,
  Plus,
  Sparkles,
  Wine,
} from "lucide-react";
import { CocktailCard } from "@/components/CocktailCard";
import { useUserState } from "@/context/UserStateContext";
import { COCKTAIL_MAP, COCKTAILS } from "@/data/cocktails";
import { INGREDIENT_MAP } from "@/data/ingredients";
import {
  DIFFICULTY_LABELS,
  FLAVOR_TAG_MAP,
  GLASS_LABELS,
  ICE_LABELS,
  METHOD_LABELS,
} from "@/lib/constants";
import { formatAmount } from "@/lib/format";
import {
  buildSatisfiedMap,
  evaluateRecipeMatch,
  getDefaultRecipe,
} from "@/lib/matching";

export default function CocktailDetailPage() {
  const params = useParams<{ slug: string }>();
  const cocktail = COCKTAIL_MAP[params.slug];
  const {
    state,
    hydrated,
    setUnit,
    isFavorite,
    toggleFavorite,
    toggleBarIngredient,
  } = useUserState();

  const defaultRecipe = cocktail ? getDefaultRecipe(cocktail) : null;
  const [activeRecipeId, setActiveRecipeId] = useState<string>(
    defaultRecipe?.id ?? ""
  );
  const [copied, setCopied] = useState(false);

  const activeRecipe = useMemo(() => {
    if (!cocktail) return null;
    return (
      cocktail.recipes.find((r) => r.id === activeRecipeId) ??
      getDefaultRecipe(cocktail)
    );
  }, [cocktail, activeRecipeId]);

  const relatedCocktails = useMemo(() => {
    if (!cocktail) return [];
    return COCKTAILS.filter(
      (c) =>
        c.id !== cocktail.id &&
        (c.base_spirit_id === cocktail.base_spirit_id ||
          c.category === cocktail.category)
    ).slice(0, 4);
  }, [cocktail]);

  if (!cocktail || !activeRecipe) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-serif-zh text-2xl text-primary">未找到该款鸡尾酒</h1>
        <p className="mt-2 text-sm text-secondary">
          该酒款可能尚未收录或链接有误。
        </p>
        <Link
          href="/cocktails"
          className="mt-6 inline-flex items-center gap-1.5 rounded-xl bg-amber px-4 py-2 text-xs font-semibold text-canvas"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          返回酒单探索
        </Link>
      </div>
    );
  }

  const fav = hydrated && isFavorite(cocktail.id);
  const hasBar = hydrated && state.myBarIngredientIds.length > 0;
  const satisfiedMap = hasBar
    ? buildSatisfiedMap(state.myBarIngredientIds)
    : {};
  const recipeEval = hasBar
    ? evaluateRecipeMatch(activeRecipe, satisfiedMap, state.ignorePantry)
    : null;

  const baseSpiritName = cocktail.base_spirit_id
    ? INGREDIENT_MAP[cocktail.base_spirit_id]?.name_zh ?? "复合基酒"
    : "无酒精";

  const handleCopyRecipe = async () => {
    const lines = [
      `${cocktail.name_zh} (${cocktail.name}) — ${activeRecipe.recipe_name}`,
      `技法：${METHOD_LABELS[activeRecipe.method]} | 酒杯：${GLASS_LABELS[activeRecipe.glass]} | 估算 ABV：~${activeRecipe.estimated_abv}%`,
      "",
      "配料：",
      ...activeRecipe.ingredients.map((ri) => {
        const ing = INGREDIENT_MAP[ri.ingredient_id];
        return `- ${ing?.name_zh ?? ri.ingredient_id}：${formatAmount(ri, state.unit)}${ri.note_zh ? `（${ri.note_zh}）` : ""}`;
      }),
      "",
      "步骤：",
      ...activeRecipe.steps_zh.map((s, i) => `${i + 1}. ${s}`),
      "",
      `装饰：${activeRecipe.garnish_zh}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      {/* Breadcrumb */}
      <div className="flex items-center justify-between text-xs text-secondary">
        <div className="flex items-center gap-2">
          <Link
            href="/cocktails"
            className="inline-flex items-center gap-1 hover:text-amber"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            酒单探索
          </Link>
          <span className="text-muted">/</span>
          <span>{cocktail.category}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyRecipe}
            className="inline-flex items-center gap-1.5 rounded-lg border border-subtle bg-surface px-3 py-1.5 text-xs text-secondary transition-colors hover:border-accent-border hover:text-primary"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#9FE0BE]" />
                已复制配方
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                复制配方
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => toggleFavorite(cocktail.id)}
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
      </div>

      {/* Hero: Photo + Overview & Radar */}
      <section className="grid gap-6 md:grid-cols-12 md:items-start">
        {/* Left: Real photograph with subtle dark framing + attribution */}
        <div className="space-y-2 md:col-span-5">
          <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-subtle bg-surface">
            <img
              src={cocktail.image.url}
              alt={`${cocktail.name_zh} ${cocktail.name}`}
              className="h-full w-full object-cover"
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(to top, rgba(14,17,16,0.6) 0%, transparent 32%)",
              }}
            />
            {recipeEval && recipeEval.missingIngredientIds.length === 0 && (
              <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-emerald/50 bg-emerald/85 px-3 py-1 text-xs font-medium text-primary backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5 text-[#9FE0BE]" />
                当前酒柜立即可做
              </span>
            )}
          </div>
          <p className="text-[11px] leading-snug text-muted">
            图片署名：{cocktail.image.author} · {cocktail.image.license}
          </p>
        </div>

        {/* Right: Title, Specs, Description, Flavor Radar */}
        <div className="flex flex-col gap-5 md:col-span-7">
          <div>
            <h1 className="font-serif-zh text-3xl font-semibold text-primary sm:text-4xl">
              {cocktail.name_zh}
            </h1>
            <p className="font-serif-en mt-1 text-xl italic text-secondary">
              {cocktail.name}
            </p>
            {cocktail.aliases.length > 0 && (
              <p className="mt-1 text-xs text-muted">
                别名：{cocktail.aliases.join(" / ")}
              </p>
            )}
          </div>

          <p className="text-sm leading-relaxed text-primary/90">
            {cocktail.description_zh}
          </p>

          {/* Spec grid */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <div className="rounded-xl border border-subtle bg-surface px-3 py-2.5">
              <div className="text-[11px] text-muted">主基酒</div>
              <div className="mt-0.5 text-sm font-medium text-amber">
                {baseSpiritName}
              </div>
            </div>
            <div className="rounded-xl border border-subtle bg-surface px-3 py-2.5">
              <div className="text-[11px] text-muted">估算酒精度</div>
              <div className="tabular-nums mt-0.5 text-sm font-medium text-primary">
                ~{activeRecipe.estimated_abv}% ABV
              </div>
            </div>
            <div className="rounded-xl border border-subtle bg-surface px-3 py-2.5">
              <div className="text-[11px] text-muted">制作技法</div>
              <div className="mt-0.5 text-sm font-medium text-primary">
                {METHOD_LABELS[activeRecipe.method]}
              </div>
            </div>
            <div className="rounded-xl border border-subtle bg-surface px-3 py-2.5">
              <div className="text-[11px] text-muted">推荐酒杯</div>
              <div className="mt-0.5 text-sm font-medium text-primary">
                {GLASS_LABELS[activeRecipe.glass]}
              </div>
            </div>
            <div className="rounded-xl border border-subtle bg-surface px-3 py-2.5">
              <div className="text-[11px] text-muted">冰块</div>
              <div className="mt-0.5 text-sm font-medium text-primary">
                {ICE_LABELS[activeRecipe.ice]}
              </div>
            </div>
            <div className="rounded-xl border border-subtle bg-surface px-3 py-2.5">
              <div className="text-[11px] text-muted">难度</div>
              <div className="mt-0.5 text-sm font-medium text-primary">
                {DIFFICULTY_LABELS[cocktail.difficulty]}
              </div>
            </div>
          </div>

          {/* Industry Flavor Notes + Occasion Tags */}
          <div className="space-y-4 rounded-2xl border border-subtle bg-surface/70 p-4">
            <div className="space-y-2">
              <div className="text-xs font-medium text-secondary">
                风味特征（点击查找同风味酒款）
              </div>
              <div className="flex flex-wrap gap-2">
                {cocktail.flavor_notes.map((fid) => {
                  const meta = FLAVOR_TAG_MAP[fid];
                  if (!meta) return null;
                  return (
                    <Link
                      key={fid}
                      href={`/cocktails?flavor=${fid}`}
                      className="inline-flex items-baseline gap-1.5 rounded-full border border-accent-border bg-amber/12 px-3 py-1 text-xs transition-colors hover:bg-amber/22"
                    >
                      <span className="font-medium text-amber">
                        {meta.label}
                      </span>
                      <span className="font-serif-en text-[11px] italic text-amber/75">
                        {meta.en}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 border-t border-subtle pt-3">
              <div className="text-xs font-medium text-secondary">
                流派与饮用场景
              </div>
              <div className="flex flex-wrap gap-1.5">
                {cocktail.tags.map((tag) => (
                  <Link
                    key={tag}
                    href={`/cocktails?tag=${encodeURIComponent(tag)}`}
                    className="rounded-full border border-subtle bg-canvas/70 px-2.5 py-1 text-xs text-secondary transition-colors hover:border-accent-border hover:text-amber"
                  >
                    {tag}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Recipe Section (Reading-focused, clean) */}
      <section className="rounded-2xl border border-subtle bg-surface p-5 sm:p-6">
        {/* Version tabs + ml/oz unit toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-subtle pb-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {cocktail.recipes.map((recipe) => {
              const active = recipe.id === activeRecipe.id;
              return (
                <button
                  key={recipe.id}
                  type="button"
                  onClick={() => setActiveRecipeId(recipe.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                    active
                      ? "border-amber bg-amber/20 font-semibold text-amber"
                      : "border-subtle bg-canvas/50 text-secondary hover:border-accent-border hover:text-primary"
                  }`}
                >
                  {recipe.recipe_name}
                </button>
              );
            })}
          </div>

          <div
            className="inline-flex rounded-lg border border-subtle bg-canvas p-0.5 text-xs"
            role="group"
            aria-label="单位切换"
          >
            {(["ml", "oz"] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUnit(u)}
                className={`rounded-md px-3 py-1 font-medium transition-colors ${
                  state.unit === u
                    ? "bg-amber text-canvas"
                    : "text-secondary hover:text-primary"
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        {/* Ingredients & Steps two columns */}
        <div className="mt-6 grid gap-8 md:grid-cols-12">
          {/* Left: Ingredients list */}
          <div className="space-y-3 md:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="font-serif-zh text-base font-semibold text-primary">
                配料清单
              </h2>
              {hasBar && (
                <span className="text-[11px] text-muted">
                  绿点 = 酒柜已有
                </span>
              )}
            </div>

            <ul className="divide-y divide-subtle rounded-xl border border-subtle bg-canvas/40">
              {activeRecipe.ingredients.map((item) => {
                const ing = INGREDIENT_MAP[item.ingredient_id];
                const satisfiedBy = hasBar
                  ? satisfiedMap[item.ingredient_id]
                  : undefined;
                const isPantryIgnored =
                  hasBar && state.ignorePantry && ing?.is_pantry;
                const owned = Boolean(satisfiedBy) || isPantryIgnored;
                const satisfiedChild =
                  satisfiedBy && satisfiedBy !== item.ingredient_id
                    ? INGREDIENT_MAP[satisfiedBy]
                    : null;

                return (
                  <li
                    key={`${item.ingredient_id}-${item.amount_raw}`}
                    className="flex items-center justify-between gap-3 px-3.5 py-3"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span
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
                        </div>
                        {item.note_zh && (
                          <p className="text-[11px] text-secondary">
                            {item.note_zh}
                          </p>
                        )}
                        {satisfiedChild && (
                          <p className="text-[11px] text-[#8CD9B2]">
                            由酒柜中的「{satisfiedChild.name_zh}」满足
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="tabular-nums text-sm font-medium text-amber">
                        {formatAmount(item, state.unit)}
                      </span>
                      {hydrated && !owned && !item.is_optional && (
                        <button
                          type="button"
                          onClick={() =>
                            toggleBarIngredient(item.ingredient_id)
                          }
                          title="加入我的酒柜"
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

          {/* Right: Steps & Garnish */}
          <div className="space-y-5 md:col-span-7">
            <h2 className="font-serif-zh text-base font-semibold text-primary">
              制作步骤
            </h2>

            <ol className="space-y-3.5">
              {activeRecipe.steps_zh.map((step, idx) => (
                <li
                  key={idx}
                  className="flex gap-3.5 text-[15px] leading-[1.8] text-primary/90"
                >
                  <span className="tabular-nums mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-accent-border bg-amber/10 text-xs font-semibold text-amber">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>

            <div className="grid gap-3 rounded-xl border border-subtle bg-canvas/50 p-4 text-xs sm:grid-cols-2">
              <div>
                <span className="text-muted">装饰物（Garnish）</span>
                <p className="mt-1 text-sm text-primary">
                  {activeRecipe.garnish_zh}
                </p>
              </div>
              <div>
                <span className="text-muted">版本出处与溯源</span>
                <p className="mt-1 text-sm text-primary">
                  {activeRecipe.source_name}
                  {activeRecipe.creator ? ` · ${activeRecipe.creator}` : ""}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* History & Culture */}
      <section className="rounded-2xl border border-subtle bg-surface/60 p-5 sm:p-6">
        <div className="flex items-center gap-2 text-amber">
          <Wine className="h-4 w-4" />
          <h2 className="font-serif-zh text-base font-semibold text-primary">
            历史与文化背景
          </h2>
        </div>
        <p className="mt-3 text-sm leading-[1.85] text-secondary">
          {cocktail.history_zh}
        </p>
      </section>

      {/* Related cocktails */}
      {relatedCocktails.length > 0 && (
        <section className="space-y-3.5">
          <h2 className="font-serif-zh text-lg font-semibold text-primary">
            同基酒 / 相似风格推荐
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {relatedCocktails.map((c) => (
              <CocktailCard key={c.id} cocktail={c} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
