import type { Metadata } from "next";
import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { BackButton } from "@/components/BackButton";
import { BarToggleButton } from "@/components/BarToggleButton";
import { IngredientCocktailsGrid } from "@/components/ingredients/IngredientCocktailsGrid";
import { CATEGORY_META } from "@/lib/constants";
import { loadCocktails, loadIngredientBySlug, loadIngredients } from "@/lib/db";
import { getAncestorIds, getDefaultRecipe, getDescendantIds, toIngredientMap } from "@/lib/matching";
import { toCocktailSummary } from "@/lib/summary";

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 3600;

export async function generateStaticParams() {
  const { ingredients } = await loadIngredients();
  return ingredients.map((i) => ({ slug: i.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const ingredient = await loadIngredientBySlug((await params).slug);
  if (!ingredient) return { title: "未找到该原料" };
  const title =
    ingredient.name_zh === ingredient.name
      ? ingredient.name
      : `${ingredient.name_zh} ${ingredient.name}`;
  const description = ingredient.description_zh.slice(0, 150);
  return {
    title,
    description,
    alternates: { canonical: `/ingredients/${ingredient.id}` },
    openGraph: { type: "article", title, description, url: `/ingredients/${ingredient.id}` },
  };
}

export default async function IngredientDetailPage({ params }: Props) {
  const ingredient = await loadIngredientBySlug((await params).slug);
  if (!ingredient) notFound();

  const [{ ingredients }, { cocktails }] = await Promise.all([loadIngredients(), loadCocktails()]);
  const ingredientMap = toIngredientMap(ingredients);
  const lineage = getAncestorIds(ingredient.id, ingredientMap)
    .reverse()
    .map((id) => ingredientMap[id]);
  const children = ingredients.filter((i) => i.parent_id === ingredient.id);
  // Cocktails that use this ingredient, a more specific child, or a broader parent it satisfies.
  const related = new Set([
    ...getDescendantIds(ingredient.id, ingredients),
    ...getAncestorIds(ingredient.id, ingredientMap),
  ]);
  const priorityIngredientIds = Array.from(related);
  const relatedEntries = cocktails.flatMap((c) => {
    const defaultRecipe = getDefaultRecipe(c);
    const matchedRecipe = defaultRecipe.ingredients.some((ri) => related.has(ri.ingredient_id))
      ? defaultRecipe
      : c.recipes.find((r) => r.ingredients.some((ri) => related.has(ri.ingredient_id)));
    if (!matchedRecipe) return [];
    return [{ cocktail: toCocktailSummary(c), recipeId: matchedRecipe.id }];
  });

  const meta = CATEGORY_META[ingredient.category];

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      {/* Breadcrumb */}
      <nav aria-label="面包屑" className="flex flex-wrap items-center gap-1.5 text-xs text-secondary">
        <BackButton fallbackHref="/ingredients" />
        <ChevronRight className="h-3.5 w-3.5 text-muted/60" />
        <Link href="/ingredients" className="transition-colors hover:text-amber">
          原料百科
        </Link>
        {lineage.map((node) => (
          <React.Fragment key={node.id}>
            <ChevronRight className="h-3.5 w-3.5 text-muted/60" />
            <Link
              href={`/ingredients/${node.id}`}
              aria-current={node.id === ingredient.id ? "page" : undefined}
              className={
                node.id === ingredient.id
                  ? "font-medium text-primary"
                  : "transition-colors hover:text-amber"
              }
            >
              {node.name_zh}
            </Link>
          </React.Fragment>
        ))}
      </nav>

      {/* Main info card */}
      <section className="speakeasy-panel-warm rounded-2xl p-6">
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
              <span className="tabular-nums rounded-full bg-white/[0.055] px-2.5 py-0.5 text-xs text-secondary">
                {ingredient.abv > 0 ? `标准酒精度 ${ingredient.abv}% ABV` : "无酒精原料"}
              </span>
            </div>

            <h1 className="font-serif-zh text-3xl font-semibold text-primary">
              {ingredient.name_zh}
            </h1>
            {ingredient.name_zh !== ingredient.name && (
              <p className="font-serif-en text-lg italic text-secondary">
                {ingredient.name}
              </p>
            )}
            {(() => {
              const visibleAliases = ingredient.aliases.filter(
                (a) => a !== ingredient.name && a !== ingredient.name_zh
              );
              return visibleAliases.length > 0 ? (
                <p className="text-xs text-muted">
                  常见别名：{visibleAliases.join(" / ")}
                </p>
              ) : null;
            })()}
          </div>

          <BarToggleButton ingredientId={ingredient.id} />
        </div>

        <p className="mt-5 text-sm leading-[1.85] text-primary/90">
          {ingredient.description_zh}
        </p>

        {/* Sub-ingredients if any */}
        {children.length > 0 && (
          <div className="mt-6 border-t border-white/[0.07] pt-4">
            <div className="text-xs font-medium text-secondary">
              下级细分原料
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {children.map((child) => (
                <Link
                  key={child.id}
                  href={`/ingredients/${child.id}`}
                  className="inline-flex items-baseline gap-1.5 rounded-full border border-white/[0.08] bg-canvas/55 px-3 py-1.5 text-xs transition-all duration-150 hover:border-accent-border hover:bg-amber/[0.1] hover:text-amber"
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
          使用「{ingredient.name_zh}」的鸡尾酒（{relatedEntries.length} 款）
        </h2>
        {relatedEntries.length === 0 ? (
          <p className="speakeasy-panel rounded-2xl p-8 text-center text-sm text-secondary">
            当前酒单暂未收录使用该原料的鸡尾酒。
          </p>
        ) : (
          <IngredientCocktailsGrid
            entries={relatedEntries}
            priorityIngredientIds={priorityIngredientIds}
          />
        )}
      </section>
    </div>
  );
}
