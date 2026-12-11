import type { Metadata } from "next";
import { IngredientsView } from "@/components/ingredients/IngredientsView";
import { loadCocktails, loadIngredients } from "@/lib/db";
import { getAncestorIds, toIngredientMap } from "@/lib/matching";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "原料百科",
  description: "按树状谱系整理的调酒原料百科：基酒、利口酒、加强酒、苦精、糖浆与果汁的选购说明与关联酒单。",
  alternates: { canonical: "/ingredients" },
};

export default async function IngredientsPage() {
  const [{ ingredients }, { cocktails }] = await Promise.all([loadIngredients(), loadCocktails()]);
  const ingredientMap = toIngredientMap(ingredients);

  // A cocktail counts for an ingredient if it uses it or any descendant:
  // credit every ancestor of each used ingredient, once per cocktail.
  const usage: Record<string, number> = {};
  for (const c of cocktails) {
    const credited = new Set<string>();
    for (const r of c.recipes) {
      for (const ri of r.ingredients) {
        for (const id of getAncestorIds(ri.ingredient_id, ingredientMap)) credited.add(id);
      }
    }
    for (const id of credited) usage[id] = (usage[id] ?? 0) + 1;
  }

  return <IngredientsView ingredients={ingredients} usage={usage} />;
}
