"use client";

import React from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useUserState } from "@/context/UserStateContext";
import { useCatalog } from "@/context/CatalogContext";
import { FLAVOR_TAG_MAP, GLASS_LABELS, METHOD_SHORT } from "@/lib/constants";
import { evaluateCocktailMatch, getDefaultRecipe } from "@/lib/matching";
import type { CocktailSummary } from "@/types/cocktail";

interface CocktailCardProps {
  cocktail: CocktailSummary;
  missingLabel?: string;
  recipeId?: string;
  priorityIngredientIds?: string[];
}

export function CocktailCard({
  cocktail,
  missingLabel,
  recipeId,
  priorityIngredientIds,
}: CocktailCardProps) {
  const { hydrated, isFavorite, toggleFavorite } = useUserState();
  const { ingredientMap, bar, hasBar } = useCatalog();
  const defaultRecipe = getDefaultRecipe(cocktail);
  const fav = hydrated && isFavorite(cocktail.id);
  const match = hasBar ? evaluateCocktailMatch(cocktail, bar) : null;
  const preferredRecipe = recipeId ? cocktail.recipes.find((r) => r.id === recipeId) : undefined;
  const displayRecipe = preferredRecipe ?? (match ? match.matchedRecipe : defaultRecipe);
  const detailHref =
    displayRecipe.id !== defaultRecipe.id
      ? `/cocktails/${cocktail.id}?recipe=${encodeURIComponent(displayRecipe.id)}`
      : `/cocktails/${cocktail.id}`;

  const baseSpirit = cocktail.base_spirit_id
    ? ingredientMap[cocktail.base_spirit_id]?.name_zh ?? "复合基酒"
    : "无酒精";

  const previewFlavors = cocktail.flavor_notes.slice(0, 4);

  const nonOptional = displayRecipe.ingredients.filter((ri) => !ri.is_optional);
  const basePreview = nonOptional.slice(0, 4);
  const prioritySet = priorityIngredientIds?.length ? new Set(priorityIngredientIds) : null;
  const extraMatched = prioritySet
    ? displayRecipe.ingredients.filter(
        (ri) =>
          prioritySet.has(ri.ingredient_id) &&
          !basePreview.some((p) => p.ingredient_id === ri.ingredient_id)
      )
    : [];
  const previewIngredients =
    extraMatched.length > 0
      ? [...basePreview.slice(0, Math.max(1, 4 - extraMatched.length)), ...extraMatched]
      : basePreview;

  return (
    <article className="speakeasy-card group relative flex flex-col overflow-hidden rounded-2xl has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-amber">
      {/* Photo container (decorative; the title link below covers the whole card) */}
      <div className="relative block aspect-[4/3] w-full overflow-hidden bg-canvas">
        <img
          src={cocktail.image.url}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover brightness-[0.88] contrast-[1.05] saturate-[0.95] transition-all duration-500 ease-out group-hover:scale-[1.045] group-hover:brightness-[1.02] group-hover:saturate-[1.04]"
        />
        {/* Smooth multi-stop dark vignette melts real photography into frosted glass */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(to top, rgba(16,22,19,0.96) 0%, rgba(16,22,19,0.52) 26%, rgba(16,22,19,0.08) 58%, rgba(8,11,10,0.34) 100%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            boxShadow: "inset 0 0 28px rgba(7, 10, 9, 0.45)",
          }}
        />

        {/* Top-left bar match badge */}
        {match && match.missingCount === 0 && (
          <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-emerald/45 bg-emerald/80 px-2.5 py-0.5 text-[11px] font-medium text-primary shadow-[0_4px_14px_-4px_rgba(0,0,0,0.7)] backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[#A8ECC8] shadow-[0_0_6px_rgba(168,236,200,0.9)]" />
            立即可做
          </span>
        )}
        {match && match.missingCount === 1 && (
          <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full border border-terracotta/45 bg-canvas/80 px-2.5 py-0.5 text-[11px] font-medium text-[#F2A888] shadow-[0_4px_14px_-4px_rgba(0,0,0,0.7)] backdrop-blur-md">
            {missingLabel ?? "缺 1 样"}
          </span>
        )}

        {/* Bottom-right non-alcoholic badge (only for zero-proof drinks) */}
        {(displayRecipe.estimated_abv === 0 || cocktail.base_spirit_id === "non-alcoholic") && (
          <span className="absolute right-3 bottom-2.5 rounded-full bg-canvas/75 px-2.5 py-0.5 text-[11px] font-medium text-primary/90 ring-1 ring-white/[0.1] backdrop-blur-md">
            无酒精
          </span>
        )}
      </div>

      {/* Favorite button sits above the stretched link so it stays clickable */}
      <button
        type="button"
        onClick={() => toggleFavorite(cocktail.id)}
        aria-label={`收藏 ${cocktail.name_zh}`}
        aria-pressed={fav}
        className={`absolute top-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition-all duration-200 ${
          fav
            ? "border-amber/60 bg-amber/25 text-amber shadow-[0_0_16px_-4px_rgba(216,167,96,0.55)]"
            : "border-white/[0.12] bg-canvas/60 text-secondary hover:border-accent-border hover:bg-canvas/80 hover:text-primary"
        }`}
      >
        <Heart className={`h-3.5 w-3.5 ${fav ? "fill-current" : ""}`} />
      </button>

      {/* Denoised info body */}
      <div className="flex flex-1 flex-col gap-2.5 p-4 pt-3.5">
        <Link
          href={detailHref}
          className="block after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
        >
          <h3 className="font-serif-zh line-clamp-2 text-[16.5px] font-semibold text-primary transition-colors duration-200 group-hover:text-amber">
            {cocktail.name_zh}
          </h3>
          {cocktail.name_zh !== cocktail.name && (
            <p className="font-serif-en truncate text-[13.5px] italic text-secondary/90">
              {cocktail.name}
            </p>
          )}
        </Link>

        {/* Metadata line */}
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11.5px] text-secondary/90">
          <span className="font-medium text-amber/95">{baseSpirit}</span>
          <span className="text-muted/60">·</span>
          <span>{METHOD_SHORT[displayRecipe.method]}</span>
          <span className="text-muted/60">·</span>
          <span>{GLASS_LABELS[displayRecipe.glass]}</span>
        </div>

        {/* Soft borderless flavor tags (reduced visual box-in-box clutter) */}
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {previewFlavors.map((fid) => {
            const meta = FLAVOR_TAG_MAP[fid];
            if (!meta) return null;
            return (
              <span
                key={fid}
                className="rounded-full bg-white/[0.055] px-2.5 py-0.5 text-[10.5px] text-secondary/95 transition-colors duration-200 group-hover:bg-amber/[0.09] group-hover:text-primary/90"
              >
                {meta.label}
              </span>
            );
          })}
        </div>

        {/* Key ingredients preview with faded hairline separator */}
        <div className="mt-auto pt-2.5 text-[11.5px] leading-relaxed">
          <div
            aria-hidden
            className="mb-2 h-px w-full bg-gradient-to-r from-white/[0.09] via-white/[0.06] to-transparent"
          />
          <div className="flex flex-wrap gap-x-1.5 gap-y-0.5">
            {previewIngredients.map((ri, idx) => {
              const ing = ingredientMap[ri.ingredient_id];
              if (!ing) return null;
              const owned =
                Boolean(bar.satisfiedMap[ri.ingredient_id]) ||
                (bar.ignorePantry && ing.is_pantry);
              return (
                <span key={ri.ingredient_id} className="inline-flex items-center">
                  <span
                    className={
                      hasBar
                        ? owned
                          ? "text-primary/90"
                          : "italic text-muted/85"
                        : "text-secondary/85"
                    }
                  >
                    {ing.name_zh}
                  </span>
                  {idx < previewIngredients.length - 1 && (
                    <span className="ml-1.5 text-muted/45">·</span>
                  )}
                </span>
              );
            })}
            {nonOptional.length > 4 && <span className="text-muted/75">…</span>}
          </div>
        </div>
      </div>
    </article>
  );
}
