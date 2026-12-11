import type { DisplayUnit, RecipeIngredient } from "@/types/cocktail";

function formatNumber(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(2).replace(/\.?0+$/, "");
}

/**
 * Formats a recipe ingredient amount according to the user's preferred display unit (ml / oz).
 * Non-liquid units (dash, barspoon, piece, drop, top) stay in their natural bar measure.
 */
export function formatAmount(
  item: RecipeIngredient,
  unit: DisplayUnit
): string {
  switch (item.unit_raw) {
    case "dash":
      return `${formatNumber(item.amount_raw)} 滴 (dash)`;
    case "drop":
      return `${formatNumber(item.amount_raw)} 滴`;
    case "barspoon":
      return `${formatNumber(item.amount_raw)} 吧勺`;
    case "piece":
      return `${formatNumber(item.amount_raw)} 份`;
    case "top":
      return "注满 (Top)";
    default: {
      if (item.amount_ml === null) {
        return `${formatNumber(item.amount_raw)} ${item.unit_raw}`;
      }
      if (unit === "ml") {
        return `${formatNumber(item.amount_ml)} ml`;
      }
      // 1 oz = 30 ml per data.md standardization rule
      const oz = Math.round((item.amount_ml / 30) * 4) / 4;
      const displayOz = oz > 0 ? oz : Math.round((item.amount_ml / 30) * 100) / 100;
      return `${formatNumber(displayOz)} oz`;
    }
  }
}
