"use client";

import React from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useUserState } from "@/context/UserStateContext";
import { INGREDIENT_MAP } from "@/data/ingredients";
import { FLAVOR_TAG_MAP, GLASS_LABELS, METHOD_SHORT } from "@/lib/constants";
import {
  buildSatisfiedMap,
  evaluateCocktailMatch,
  getDefaultRecipe,
} from "@/lib/matching";
import type { Cocktail } from "@/types/cocktail";

interface CocktailCardProps {
  cocktail: Cocktail;
  missingLabel?: string;
}

export function CocktailCard({ cocktail, missingLabel }: CocktailCardProps) {
  const { state, hydrated, isFavorite, toggleFavorite } = useUserState();
  const defaultRecipe = getDefaultRecipe(cocktail);
  const fav = hydrated && isFavorite(cocktail.id);

  const hasBar = hydrated && state.myBarIngredientIds.length > 0;
  const match = hasBar
    ? evaluateCocktailMatch(
        cocktail,
        state.myBarIngredientIds,
        state.ignorePantry
      )
    : null;
  const satisfiedMap = hasBar
    ? buildSatisfiedMap(state.myBarIngredientIds)
    : null;

  const baseSpirit = cocktail.base_spirit_id
    ? INGREDIENT_MAP[cocktail.base_spirit_id]?.name_zh ?? "复合基酒"
    : "无酒精";

  const previewFlavors = cocktail.flavor_notes.slice(0, 4);

  const previewIngredients = defaultRecipe.ingredients
    .filter((ri) => !ri.is_optional)
    .slice(0, 4);

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-subtle bg-surface transition-all duration-200 hover:border-accent-border hover:bg-elevated/70">
      {/* Photo container */}
      <Link
        href={`/cocktails/${cocktail.id}`}
        className="relative block aspect-[4/3] w-full overflow-hidden bg-canvas"
      >
        <img
          src={cocktail.image.url}
          alt={`${cocktail.name_zh} ${cocktail.name}`}
          loading="lazy"
          className="h-full w-full object-cover brightness-[0.9] contrast-[1.04] transition-all duration-500 group-hover:scale-[1.04] group-hover:brightness-100"
        />
        {/* Subtle dark vignette/gradient to blend real photography into dark card */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(to top, rgba(22,27,25,0.92) 0%, rgba(22,27,25,0.18) 42%, rgba(14,17,16,0.28) 100%)",
          }}
        />

        {/* Top-left bar match badge */}
        {match && match.missingCount === 0 && (
          <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full border border-emerald/50 bg-emerald/85 px-2.5 py-0.5 text-[11px] font-medium text-primary backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-[#9FE0BE]" />
            立即可做
          </span>
        )}
        {match && match.missingCount === 1 && (
          <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full border border-terracotta/50 bg-canvas/85 px-2.5 py-0.5 text-[11px] font-medium text-[#F0A484] backdrop-blur-sm">
            {missingLabel ?? "缺 1 样"}
          </span>
        )}

        {/* Bottom-right ABV capsule */}
        <span className="tabular-nums absolute right-2.5 bottom-2.5 rounded-full border border-subtle bg-canvas/80 px-2 py-0.5 text-[11px] font-medium text-primary/90 backdrop-blur-sm">
          {defaultRecipe.estimated_abv === 0
            ? "0% 无酒精"
            : `~${defaultRecipe.estimated_abv}% ABV`}
        </span>
      </Link>

      {/* Favorite button (top-right, outside Link so click doesn't navigate) */}
      <button
        type="button"
        onClick={() => toggleFavorite(cocktail.id)}
        aria-label={fav ? "取消收藏" : "加入收藏"}
        className={`absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-sm transition-colors ${
          fav
            ? "border-amber/60 bg-amber/25 text-amber"
            : "border-subtle bg-canvas/70 text-secondary hover:border-accent-border hover:text-primary"
        }`}
      >
        <Heart className={`h-3.5 w-3.5 ${fav ? "fill-current" : ""}`} />
      </button>

      {/* Compact info body */}
      <div className="flex flex-1 flex-col gap-2.5 p-3.5">
        <Link href={`/cocktails/${cocktail.id}`} className="block">
          <h3 className="font-serif-zh truncate text-[16px] font-semibold text-primary transition-colors group-hover:text-amber">
            {cocktail.name_zh}
          </h3>
          <p className="font-serif-en truncate text-[13px] italic text-secondary">
            {cocktail.name}
          </p>
        </Link>

        {/* Metadata line */}
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11.5px] text-secondary">
          <span className="text-amber/90">{baseSpirit}</span>
          <span className="text-muted">·</span>
          <span>{METHOD_SHORT[defaultRecipe.method]}</span>
          <span className="text-muted">·</span>
          <span>{GLASS_LABELS[defaultRecipe.glass]}</span>
        </div>

        {/* Industry flavor note tags */}
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {previewFlavors.map((fid) => {
            const meta = FLAVOR_TAG_MAP[fid];
            if (!meta) return null;
            return (
              <span
                key={fid}
                className="rounded-md border border-subtle bg-canvas/75 px-2 py-0.5 text-[10.5px] text-secondary"
              >
                {meta.label}
              </span>
            );
          })}
        </div>

        {/* Key ingredients preview */}
        <div className="mt-auto border-t border-subtle pt-2 text-[11.5px] leading-relaxed">
          <div className="flex flex-wrap gap-x-1.5 gap-y-0.5">
            {previewIngredients.map((ri, idx) => {
              const ing = INGREDIENT_MAP[ri.ingredient_id];
              if (!ing) return null;
              const owned =
                satisfiedMap &&
                (Boolean(satisfiedMap[ri.ingredient_id]) ||
                  (state.ignorePantry && ing.is_pantry));
              return (
                <span key={ri.ingredient_id} className="inline-flex items-center">
                  <span
                    className={
                      hasBar
                        ? owned
                          ? "text-primary/90"
                          : "italic text-muted"
                        : "text-secondary"
                    }
                  >
                    {ing.name_zh}
                  </span>
                  {idx < previewIngredients.length - 1 && (
                    <span className="ml-1.5 text-muted/60">·</span>
                  )}
                </span>
              );
            })}
            {defaultRecipe.ingredients.filter((ri) => !ri.is_optional).length >
              4 && <span className="text-muted">…</span>}
          </div>
        </div>
      </div>
    </article>
  );
}
