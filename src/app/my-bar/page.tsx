"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Wine,
  X,
} from "lucide-react";
import { CocktailCard } from "@/components/CocktailCard";
import { useUserState } from "@/context/UserStateContext";
import { COCKTAILS } from "@/data/cocktails";
import { INGREDIENT_MAP, INGREDIENTS } from "@/data/ingredients";
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  STARTER_BAR_PRESETS,
} from "@/lib/constants";
import {
  computePurchaseRecommendations,
  evaluateCocktailMatch,
} from "@/lib/matching";
import type { Ingredient } from "@/types/cocktail";

function IngredientTreeRow({
  ingredient,
  depth,
  selectedIds,
  onToggle,
}: {
  ingredient: Ingredient;
  depth: number;
  selectedIds: Set<string>;
  onToggle: (id: string) => void;
}) {
  const children = useMemo(
    () => INGREDIENTS.filter((i) => i.parent_id === ingredient.id),
    [ingredient.id]
  );
  const checked = selectedIds.has(ingredient.id);
  const meta = CATEGORY_META[ingredient.category];

  return (
    <div>
      <button
        type="button"
        onClick={() => onToggle(ingredient.id)}
        style={{ paddingLeft: `${depth * 16 + 10}px` }}
        className={`flex w-full items-center justify-between gap-2 rounded-lg py-1.5 pr-2.5 text-left text-xs transition-colors ${
          checked
            ? "bg-amber/15 text-primary"
            : "text-secondary hover:bg-elevated/70 hover:text-primary"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
              checked
                ? "border-amber bg-amber text-canvas"
                : "border-subtle bg-canvas"
            }`}
          >
            {checked && <Check className="h-3 w-3 stroke-[3]" />}
          </span>
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: meta.color }}
          />
          <span className="truncate font-medium">{ingredient.name_zh}</span>
          <span className="font-serif-en hidden truncate text-[11px] italic text-muted sm:inline">
            {ingredient.name}
          </span>
        </div>
        {ingredient.abv > 0 && (
          <span className="tabular-nums shrink-0 text-[10.5px] text-muted">
            {ingredient.abv}%
          </span>
        )}
      </button>

      {children.length > 0 && (
        <div className="mt-0.5 space-y-0.5 border-l border-subtle/60 ml-4">
          {children.map((child) => (
            <IngredientTreeRow
              key={child.id}
              ingredient={child}
              depth={depth + 1}
              selectedIds={selectedIds}
              onToggle={onToggle}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function MyBarPage() {
  const {
    state,
    hydrated,
    setIgnorePantry,
    toggleBarIngredient,
    setBarIngredients,
    clearBar,
    exportJson,
    importJson,
  } = useUserState();

  const [ingQuery, setIngQuery] = useState("");
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({
    "base-spirit": true,
    liqueur: true,
    "fortified-wine": true,
    juice: true,
    syrup: false,
    bitters: false,
    mixer: false,
    pantry: false,
  });
  const [resultTab, setResultTab] = useState<"makeable" | "miss1" | "miss2">(
    "makeable"
  );
  const [mobilePane, setMobilePane] = useState<"picker" | "results">("picker");
  const [expandedRecId, setExpandedRecId] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedSet = useMemo(
    () => new Set(hydrated ? state.myBarIngredientIds : []),
    [hydrated, state.myBarIngredientIds]
  );

  const { makeable, missingOne, missingTwo } = useMemo(() => {
    const barIds = hydrated ? state.myBarIngredientIds : [];
    const m0 = [];
    const m1 = [];
    const m2 = [];
    for (const c of COCKTAILS) {
      const res = evaluateCocktailMatch(c, barIds, state.ignorePantry);
      if (res.missingCount === 0) m0.push(res);
      else if (res.missingCount === 1) m1.push(res);
      else if (res.missingCount === 2) m2.push(res);
    }
    return { makeable: m0, missingOne: m1, missingTwo: m2 };
  }, [hydrated, state.myBarIngredientIds, state.ignorePantry]);

  const recommendations = useMemo(
    () =>
      hydrated && state.myBarIngredientIds.length > 0
        ? computePurchaseRecommendations(
            COCKTAILS,
            state.myBarIngredientIds,
            state.ignorePantry,
            5
          )
        : [],
    [hydrated, state.myBarIngredientIds, state.ignorePantry]
  );

  const filteredFlatIngredients = useMemo(() => {
    const q = ingQuery.trim().toLowerCase();
    if (!q) return null;
    return INGREDIENTS.filter((i) =>
      [i.name, i.name_zh, ...i.aliases].join(" ").toLowerCase().includes(q)
    );
  }, [ingQuery]);

  const handleExport = () => {
    const json = exportJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    a.href = url;
    a.download = `osake-backup-${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importJson(text);
    setImportNotice(res.ok ? "备份已成功恢复！" : res.error ?? "导入失败");
    setTimeout(() => setImportNotice(null), 3000);
    e.target.value = "";
  };

  const activeResultList =
    resultTab === "makeable"
      ? makeable
      : resultTab === "miss1"
        ? missingOne
        : missingTwo;

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-zh text-2xl font-semibold text-primary">
            我的酒柜
          </h1>
          <p className="mt-0.5 text-xs text-secondary">
            支持树状原料继承（拥有伦敦干金自动满足干金与金酒配方），全部数据保存在本地浏览器。
          </p>
        </div>

        {/* Mobile pane switcher */}
        <div className="grid w-full grid-cols-2 gap-1 rounded-xl border border-subtle bg-surface p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobilePane("picker")}
            className={`rounded-lg py-2 text-xs font-medium ${
              mobilePane === "picker"
                ? "bg-amber text-canvas"
                : "text-secondary"
            }`}
          >
            挑选原料（{selectedSet.size}）
          </button>
          <button
            type="button"
            onClick={() => setMobilePane("results")}
            className={`rounded-lg py-2 text-xs font-medium ${
              mobilePane === "results"
                ? "bg-amber text-canvas"
                : "text-secondary"
            }`}
          >
            可调酒单（{makeable.length}）
          </button>
        </div>
      </div>

      {/* Main dual-column layout */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Ingredient Picker (38% -> 5 cols) */}
        <section
          className={`space-y-4 rounded-2xl border border-subtle bg-surface p-4 lg:sticky lg:top-20 lg:col-span-5 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto ${
            mobilePane === "picker" ? "block" : "hidden lg:block"
          }`}
        >
          {/* Starter presets */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-secondary">快捷预设一键试玩</span>
              {selectedSet.size > 0 && (
                <button
                  type="button"
                  onClick={clearBar}
                  className="inline-flex items-center gap-1 text-[11px] text-muted hover:text-terracotta"
                >
                  <Trash2 className="h-3 w-3" />
                  清空酒柜
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {STARTER_BAR_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setBarIngredients(preset.ingredientIds)}
                  className="rounded-xl border border-subtle bg-canvas/60 p-2.5 text-left transition-colors hover:border-accent-border hover:bg-elevated"
                >
                  <div className="text-xs font-medium text-amber">
                    {preset.name}
                  </div>
                  <div className="mt-0.5 line-clamp-2 text-[10.5px] leading-snug text-muted">
                    {preset.description}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Selected tags summary */}
          {selectedSet.size > 0 && (
            <div className="space-y-1.5 rounded-xl border border-accent-border/40 bg-canvas/50 p-3">
              <div className="text-[11px] text-secondary">
                已选原料（{selectedSet.size}）
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Array.from(selectedSet).map((id) => {
                  const ing = INGREDIENT_MAP[id];
                  if (!ing) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleBarIngredient(id)}
                      className="inline-flex items-center gap-1 rounded-full border border-amber/40 bg-amber/15 px-2.5 py-0.5 text-[11px] text-amber hover:bg-amber/25"
                    >
                      {ing.name_zh}
                      <X className="h-3 w-3" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Search box */}
          <div className="flex items-center gap-2 rounded-xl border border-subtle bg-canvas px-3 py-2 focus-within:border-accent-border">
            <Search className="h-4 w-4 shrink-0 text-muted" />
            <input
              type="text"
              value={ingQuery}
              onChange={(e) => setIngQuery(e.target.value)}
              placeholder="搜索并勾选原料（如 金酒、金巴利、味美思）…"
              className="w-full bg-transparent text-xs text-primary placeholder:text-muted focus:outline-none"
            />
            {ingQuery && (
              <button
                type="button"
                onClick={() => setIngQuery("")}
                className="text-muted hover:text-primary"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Tree or Search results */}
          {filteredFlatIngredients ? (
            <div className="space-y-1">
              {filteredFlatIngredients.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted">
                  未找到匹配原料
                </p>
              ) : (
                filteredFlatIngredients.map((ing) => {
                  const checked = selectedSet.has(ing.id);
                  const meta = CATEGORY_META[ing.category];
                  return (
                    <button
                      key={ing.id}
                      type="button"
                      onClick={() => toggleBarIngredient(ing.id)}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs ${
                        checked
                          ? "bg-amber/15 text-primary"
                          : "text-secondary hover:bg-elevated"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded border ${
                            checked
                              ? "border-amber bg-amber text-canvas"
                              : "border-subtle bg-canvas"
                          }`}
                        >
                          {checked && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: meta.color }}
                        />
                        <span>{ing.name_zh}</span>
                        <span className="font-serif-en italic text-muted">
                          {ing.name}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {CATEGORY_ORDER.map((cat) => {
                const roots = INGREDIENTS.filter(
                  (i) => i.category === cat && i.parent_id === null
                );
                if (roots.length === 0) return null;
                const meta = CATEGORY_META[cat];
                const isOpen = expandedCats[cat];
                const catCount = INGREDIENTS.filter(
                  (i) => i.category === cat && selectedSet.has(i.id)
                ).length;

                return (
                  <div
                    key={cat}
                    className="overflow-hidden rounded-xl border border-subtle bg-canvas/35"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCats((p) => ({ ...p, [cat]: !p[cat] }))
                      }
                      className="flex w-full items-center justify-between px-3 py-2.5 text-xs font-medium text-primary hover:bg-elevated/50"
                    >
                      <div className="flex items-center gap-2">
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 text-muted" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-muted" />
                        )}
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: meta.color }}
                        />
                        <span>{meta.label}</span>
                      </div>
                      {catCount > 0 && (
                        <span className="tabular-nums rounded-full bg-amber/20 px-2 py-0.5 text-[10.5px] text-amber">
                          已选 {catCount}
                        </span>
                      )}
                    </button>

                    {isOpen && (
                      <div className="space-y-0.5 border-t border-subtle p-1.5">
                        {roots.map((root) => (
                          <IngredientTreeRow
                            key={root.id}
                            ingredient={root}
                            depth={0}
                            selectedIds={selectedSet}
                            onToggle={toggleBarIngredient}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Export / Import JSON */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-subtle pt-3 text-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 rounded-lg border border-subtle bg-canvas px-2.5 py-1.5 text-[11px] text-secondary hover:border-accent-border hover:text-primary"
              >
                <Download className="h-3.5 w-3.5" />
                导出备份 JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-subtle bg-canvas px-2.5 py-1.5 text-[11px] text-secondary hover:border-accent-border hover:text-primary"
              >
                <Upload className="h-3.5 w-3.5" />
                导入恢复
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
            {importNotice && (
              <span className="text-[11px] text-amber">{importNotice}</span>
            )}
          </div>
        </section>

        {/* Right: Matching Results & Purchase Recommendations (62% -> 7 cols) */}
        <section
          className={`space-y-5 lg:col-span-7 ${
            mobilePane === "results" ? "block" : "hidden lg:block"
          }`}
        >
          {/* Purchase recommendation card */}
          {recommendations.length > 0 && (
            <div className="rounded-2xl border border-accent-border/60 bg-gradient-to-br from-surface to-[#19211E] p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber" />
                <h2 className="font-serif-zh text-base font-semibold text-primary">
                  再入手哪 1 瓶，能解锁最多新鸡尾酒？
                </h2>
              </div>
              <p className="mt-1 text-xs text-secondary">
                基于当前酒柜计算，添置以下单品即可立刻多调出对应经典酒单：
              </p>

              <div className="mt-3.5 space-y-2">
                {recommendations.map((rec) => {
                  const expanded = expandedRecId === rec.ingredient.id;
                  const meta = CATEGORY_META[rec.ingredient.category];
                  return (
                    <div
                      key={rec.ingredient.id}
                      className="rounded-xl border border-subtle bg-canvas/55 px-3.5 py-2.5"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedRecId(
                              expanded ? null : rec.ingredient.id
                            )
                          }
                          className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        >
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: meta.color }}
                          />
                          <span className="truncate text-sm font-medium text-primary">
                            {rec.ingredient.name_zh}
                          </span>
                          <span className="tabular-nums shrink-0 rounded-full bg-amber/20 px-2 py-0.5 text-[11px] font-medium text-amber">
                            +{rec.unlocksCount} 款新酒
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleBarIngredient(rec.ingredient.id)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-subtle bg-surface px-2.5 py-1 text-[11px] text-secondary hover:border-accent-border hover:text-amber"
                        >
                          <Plus className="h-3 w-3" />
                          加入酒柜
                        </button>
                      </div>

                      {expanded && (
                        <div className="mt-2 flex flex-wrap gap-1.5 border-t border-subtle pt-2">
                          {rec.unlockedCocktails.map((c) => (
                            <Link
                              key={c.id}
                              href={`/cocktails/${c.id}`}
                              className="rounded-full border border-subtle bg-surface px-2.5 py-0.5 text-[11px] text-primary hover:border-accent-border hover:text-amber"
                            >
                              {c.name_zh}
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Result controls: Ignore pantry switch + 3-tier tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-subtle bg-surface px-4 py-3">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: "makeable", label: "立即可做", count: makeable.length },
                  { id: "miss1", label: "仅缺 1 样", count: missingOne.length },
                  { id: "miss2", label: "缺 2 样", count: missingTwo.length },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setResultTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition-colors ${
                    resultTab === tab.id
                      ? "bg-amber font-semibold text-canvas"
                      : "text-secondary hover:bg-elevated hover:text-primary"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`tabular-nums rounded-full px-1.5 py-0.5 text-[10px] ${
                      resultTab === tab.id
                        ? "bg-canvas/20 text-canvas"
                        : "bg-canvas text-muted"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-secondary">
              <input
                type="checkbox"
                checked={state.ignorePantry}
                onChange={(e) => setIgnorePantry(e.target.checked)}
                className="h-3.5 w-3.5 accent-amber"
              />
              <span>自动忽略基础常备品（水/盐/蛋白）</span>
            </label>
          </div>

          {/* Empty bar or result grid */}
          {selectedSet.size === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-subtle bg-surface px-6 py-16 text-center">
              <Wine className="h-10 w-10 text-amber/70" />
              <h3 className="font-serif-zh mt-3 text-lg font-semibold text-primary">
                你的酒柜还是空的
              </h3>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-secondary">
                在原料列表勾选你家里现有的基酒、利口酒和辅料，或直接点击下方按钮快速填入「新手入门 5 瓶装」体验树状匹配与添置推荐。
              </p>
              <button
                type="button"
                onClick={() =>
                  setBarIngredients(STARTER_BAR_PRESETS[0].ingredientIds)
                }
                className="mt-5 rounded-xl bg-amber px-4 py-2 text-xs font-semibold text-canvas hover:bg-amber-hover"
              >
                一键填入「新手入门 5 瓶装」试试
              </button>
            </div>
          ) : activeResultList.length === 0 ? (
            <div className="rounded-2xl border border-subtle bg-surface py-14 text-center text-sm text-secondary">
              当前档位暂无匹配酒款，试试切换「仅缺 1 样」或继续添加原料。
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {activeResultList.map((res) => {
                const missNames = res.missingIngredientIds
                  .map((id) => INGREDIENT_MAP[id]?.name_zh ?? id)
                  .join("、");
                return (
                  <CocktailCard
                    key={res.cocktail.id}
                    cocktail={res.cocktail}
                    missingLabel={
                      res.missingCount === 1 ? `缺：${missNames}` : undefined
                    }
                  />
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
