import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Wine } from "lucide-react";
import { BackButton } from "@/components/BackButton";
import { CocktailCard } from "@/components/CocktailCard";
import {
  CocktailActions,
  MakeableBadge,
  PersonalJournalCard,
  RecipePanel,
  RecipeSpecs,
  RecipeVersionProvider,
} from "@/components/cocktail/RecipeVersion";
import { DIFFICULTY_LABELS, FLAVOR_TAG_MAP, METHOD_LABELS, SITE_NAME, SITE_URL } from "@/lib/constants";
import { loadCocktailBySlug, loadCocktails, loadIngredients } from "@/lib/db";
import { formatAmount } from "@/lib/format";
import { findRelatedCocktails, getDefaultRecipe, toIngredientMap } from "@/lib/matching";
import { toCocktailSummary } from "@/lib/summary";
import type { Cocktail, Ingredient } from "@/types/cocktail";

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 3600;

export async function generateStaticParams() {
  const { cocktails } = await loadCocktails();
  return cocktails.map((c) => ({ slug: c.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const cocktail = await loadCocktailBySlug((await params).slug);
  if (!cocktail) return { title: "未找到该款鸡尾酒" };
  const displayName =
    cocktail.name_zh === cocktail.name ? cocktail.name : `${cocktail.name_zh} ${cocktail.name}`;
  const title = `${displayName} 配方`;
  const description = cocktail.description_zh.slice(0, 150);
  return {
    title,
    description,
    alternates: { canonical: `/cocktails/${cocktail.id}` },
    openGraph: {
      type: "article",
      title,
      description,
      url: `/cocktails/${cocktail.id}`,
      images: [{ url: cocktail.image.url, alt: displayName }],
    },
  };
}

function recipeJsonLd(cocktail: Cocktail, ingredients: Ingredient[]) {
  const recipe = getDefaultRecipe(cocktail);
  const names = new Map(ingredients.map((i) => [i.id, i.name_zh]));
  const json = {
    "@context": "https://schema.org",
    "@type": "Recipe",
    name:
      cocktail.name_zh === cocktail.name ? cocktail.name : `${cocktail.name_zh} ${cocktail.name}`,
    alternateName: cocktail.aliases,
    description: cocktail.description_zh,
    image: [new URL(cocktail.image.url, SITE_URL).toString()],
    url: `${SITE_URL}/cocktails/${cocktail.id}`,
    recipeCategory: "Cocktail",
    recipeCuisine: cocktail.category,
    keywords: [
      ...cocktail.tags,
      ...cocktail.flavor_notes.map((f) => FLAVOR_TAG_MAP[f]?.label).filter(Boolean),
    ].join(", "),
    recipeYield: "1 杯",
    cookingMethod: METHOD_LABELS[recipe.method],
    recipeIngredient: recipe.ingredients.map(
      (ri) => `${formatAmount(ri, "ml")} ${names.get(ri.ingredient_id) ?? ri.ingredient_id}`
    ),
    recipeInstructions: recipe.steps_zh.map((text) => ({ "@type": "HowToStep", text })),
    publisher: { "@type": "Organization", name: SITE_NAME },
  };
  // Escape "<" so a description can never close the script tag.
  return JSON.stringify(json).replace(/</g, "\\u003c");
}

export default async function CocktailDetailPage({ params }: Props) {
  const { slug } = await params;
  const cocktail = await loadCocktailBySlug(slug);
  if (!cocktail) notFound();

  const [{ cocktails }, { ingredients }] = await Promise.all([loadCocktails(), loadIngredients()]);
  const baseSpiritName = cocktail.base_spirit_id
    ? ingredients.find((i) => i.id === cocktail.base_spirit_id)?.name_zh ?? "复合基酒"
    : "无酒精";
  const ingredientMap = toIngredientMap(ingredients);
  const related = findRelatedCocktails(cocktail, cocktails, ingredientMap, 4).map(
    toCocktailSummary
  );

  return (
    <RecipeVersionProvider
      cocktail={{
        id: cocktail.id,
        name: cocktail.name,
        name_zh: cocktail.name_zh,
        recipes: cocktail.recipes,
      }}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: recipeJsonLd(cocktail, ingredients) }}
      />
      <div className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
        {/* Breadcrumb */}
        <div className="flex items-center justify-between text-xs text-secondary">
          <nav aria-label="面包屑" className="flex items-center gap-2">
            <BackButton fallbackHref="/cocktails" />
            <span className="text-muted">/</span>
            <Link href="/cocktails" className="hover:text-amber">
              酒单探索
            </Link>
            <span className="text-muted">/</span>
            <span aria-current="page">{cocktail.category}</span>
          </nav>
          <CocktailActions />
        </div>

        {/* Hero: Photo + Overview */}
        <section className="grid gap-6 md:grid-cols-12 md:items-start">
          <div className="space-y-2 md:col-span-5">
            <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-subtle bg-surface">
              <img
                src={cocktail.image.url}
                alt={
                  cocktail.name_zh === cocktail.name
                    ? cocktail.name
                    : `${cocktail.name_zh} ${cocktail.name}`
                }
                className="h-full w-full object-cover"
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background: "linear-gradient(to top, rgba(14,17,16,0.6) 0%, transparent 32%)",
                }}
              />
              <MakeableBadge />
            </div>
            <p className="text-[11px] leading-snug text-muted">
              图片署名：{cocktail.image.author} · {cocktail.image.license}
            </p>
          </div>

          <div className="flex flex-col gap-5 md:col-span-7">
            <div>
              <h1 className="font-serif-zh text-3xl font-semibold text-primary sm:text-4xl">
                {cocktail.name_zh}
              </h1>
              {cocktail.name_zh !== cocktail.name && (
                <p className="font-serif-en mt-1 text-xl italic text-secondary">{cocktail.name}</p>
              )}
              {(() => {
                const visibleAliases = cocktail.aliases.filter(
                  (a) => a !== cocktail.name && a !== cocktail.name_zh
                );
                return visibleAliases.length > 0 ? (
                  <p className="mt-1 text-xs text-muted">别名：{visibleAliases.join(" / ")}</p>
                ) : null;
              })()}
            </div>

            <p className="text-sm leading-relaxed text-primary/90">{cocktail.description_zh}</p>

            {/* Spec grid */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <Link
                href={`/cocktails?spirit=${encodeURIComponent(cocktail.base_spirit_id ?? "non-alcoholic")}`}
                className="group rounded-xl border border-subtle bg-surface px-3 py-2.5 transition-colors hover:border-accent-border"
              >
                <div className="text-[11px] text-muted">主基酒</div>
                <div className="mt-0.5 text-sm font-medium text-amber group-hover:text-amber-hover">
                  {baseSpiritName}
                </div>
              </Link>
              <RecipeSpecs />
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
                <div className="text-xs font-medium text-secondary">风味特征</div>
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
                        <span className="font-medium text-amber">{meta.label}</span>
                        <span className="font-serif-en text-[11px] italic text-amber/75">
                          {meta.en}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 border-t border-subtle pt-3">
                <div className="text-xs font-medium text-secondary">流派与饮用场景</div>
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

        <RecipePanel />

        <PersonalJournalCard />

        {/* History & Culture */}
        <section className="rounded-2xl border border-subtle bg-surface/60 p-5 sm:p-6">
          <div className="flex items-center gap-2 text-amber">
            <Wine className="h-4 w-4" />
            <h2 className="font-serif-zh text-base font-semibold text-primary">历史与文化背景</h2>
          </div>
          <p className="mt-3 text-sm leading-[1.85] text-secondary">{cocktail.history_zh}</p>
        </section>

        {related.length > 0 && (
          <section className="space-y-3.5">
            <h2 className="font-serif-zh text-lg font-semibold text-primary">同基酒 / 相似风格推荐</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((c) => (
                <CocktailCard key={c.id} cocktail={c} />
              ))}
            </div>
          </section>
        )}
      </div>
    </RecipeVersionProvider>
  );
}
