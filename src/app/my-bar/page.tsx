import type { Metadata } from "next";
import { MyBarView } from "@/components/my-bar/MyBarView";
import { loadCocktails } from "@/lib/db";
import { toCocktailSummary } from "@/lib/summary";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "我的酒柜",
  description: "勾选家中现有原料，按树状继承自动匹配可调鸡尾酒，并推荐下一瓶最值得入手的原料。",
  alternates: { canonical: "/my-bar" },
};

export default async function MyBarPage() {
  const { cocktails } = await loadCocktails();
  return <MyBarView cocktails={cocktails.map(toCocktailSummary)} />;
}
