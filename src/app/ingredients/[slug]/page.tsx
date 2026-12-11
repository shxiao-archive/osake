"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Check, ChevronRight, Plus } from "lucide-react";
import { CocktailCard } from "@/components/CocktailCard";
import { useUserState } from "@/context/UserStateContext";
import { COCKTAILS } from "@/data/cocktails";
import { INGREDIENT_MAP, INGREDIENTS } from "@/data/ingredients";
import { CATEGORY_META } from "@/lib/constants";
import { getAncestorIds, getDescendantIds } from "@/lib/matching";

export default function IngredientDetailPage() {
  const params = useParams<{ slug: string }>();
  const ingredient = INGREDIENT_MAP[params.slug];
  const { hydrated, isInBar, toggleBarIngredient } = useUserState();

  const lineage = useMemo(() => {
    if (!ingredient) return [];
    return getAncestorIds(ingredient.id)
      .reverse()
      .map((id) => INGREDIENT_MAP[id])
      .filter(Boolean);
  }, [ingredient]);

  const children = useMemo(() => {
    if (!ingredient) return [];
    return INGREDIENTS.filter((i) => i.parent_id === ingredient.id);
  }, [ingredient]);

  const relatedCocktails = useMemo(() => {
    if (!ingredient) return [];
    const descendantSet = new Set(getDescendantIds(ingredient.id));
    const ancestorSet = new Set(getAncestorIds(ingredient.id));
    return COCKTAILS.filter((c) =>
      c.recipes.some((r) =>
        r.ingredients.some(
          (ri) =>
            descendantSet.has(ri.ingredient_id) ||
            ancestorSet.has(ri.ingredient_id)
        )
      )
    );
  }, [ingredient]);

  if (!ingredient) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-serif-zh text-2xl text-primary">未找到该原料</h1>
        <Link
          href="/ingredients"
          className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-amber px-4 py-2 text-xs font-semibold text-canvas"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          返回原料百科
        </Link>
      </div>
    );
  }

  const meta = CATEGORY_META[ingredient.category];
  const owned = hydrated && isInBar(ingredient.id);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-secondary">
        <Link
          href="/ingredients"
          className="inline-flex items-center gap-1 hover:text-amber"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          原料百科
        </Link>
        {lineage.map((node) => (
          <React.Fragment key={node.id}>
            <ChevronRight className="h-3.5 w-3.5 text-muted" />
            <Link
              href={`/ingredients/${node.id}`}
              className={
                node.id === ingredient.id
                  ? "font-medium text-primary"
                  : "hover:text-amber"
              }
            >
              {node.name_zh}
            </Link>
          </React.Fragment>
        ))}
      </div>

      {/* Main info card */}
      <section className="rounded-2xl border border-subtle bg-surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
                style={{
                  color: meta.color,
                  backgroundColor: meta.bg,
                  border: `1px solid ${meta.border}`,
                }}
              >
                {meta.label}
              </span>
              <span className="tabular-nums rounded-full border border-subtle bg-canvas px-2.5 py-0.5 text-xs text-secondary">
                {ingredient.abv > 0 ? `标准酒精度 ${ingredient.abv}% ABV` : "无酒精原料"}
              </span>
            </div>

            <h1 className="font-serif-zh text-3xl font-semibold text-primary">
              {ingredient.name_zh}
            </h1>
            <p className="font-serif-en text-lg italic text-secondary">
              {ingredient.name}
            </p>
            {ingredient.aliases.length > 0 && (
              <p className="text-xs text-muted">
                常见别名：{ingredient.aliases.join(" / ")}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => toggleBarIngredient(ingredient.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
              owned
                ? "border-emerald/50 bg-emerald/20 text-[#9FE0BE]"
                : "border-amber bg-amber text-canvas hover:bg-amber-hover"
            }`}
          >
            {owned ? (
              <>
                <Check className="h-4 w-4" />
                已在我的酒柜
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                加入我的酒柜
              </>
            )}
          </button>
        </div>

        <p className="mt-5 text-sm leading-[1.85] text-primary/90">
          {ingredient.description_zh}
        </p>

        {/* Sub-ingredients if any */}
        {children.length > 0 && (
          <div className="mt-6 border-t border-subtle pt-4">
            <div className="text-xs font-medium text-secondary">
              下级细分原料（拥有以下任一原料即可满足「{ingredient.name_zh}」需求）
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {children.map((child) => (
                <Link
                  key={child.id}
                  href={`/ingredients/${child.id}`}
                  className="inline-flex items-baseline gap-1.5 rounded-full border border-subtle bg-canvas px-3 py-1.5 text-xs transition-colors hover:border-accent-border hover:text-amber"
                >
                  <span className="font-medium text-primary">
                    {child.name_zh}
                  </span>
                  <span className="font-serif-en italic text-muted">
                    {child.name}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Related Cocktails */}
      <section className="space-y-4">
        <h2 className="font-serif-zh text-lg font-semibold text-primary">
          使用「{ingredient.name_zh}」的鸡尾酒（{relatedCocktails.length} 款）
        </h2>
        {relatedCocktails.length === 0 ? (
          <p className="rounded-xl border border-subtle bg-surface p-8 text-center text-sm text-secondary">
            当前曲库暂未收录使用该原料的鸡尾酒。
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {relatedCocktails.map((c) => (
              <CocktailCard key={c.id} cocktail={c} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
