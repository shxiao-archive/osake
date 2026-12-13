import type { DisplayUnit, RecipeIngredient } from "@/types/cocktail";

function formatNumber(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(2).replace(/\.?0+$/, "");
}

const EIGHTHS = ["", "⅛", "¼", "⅜", "½", "⅝", "¾", "⅞"];

/**
 * Bar-style oz: eighths below 1 oz (¾ oz, ⅛ oz), quarters above (1½ oz).
 * 1 oz = 30 ml per data.md standardization rule.
 */
export function formatOz(ml: number): string {
  const oz = ml / 30;
  const step = oz < 1 ? 8 : 4;
  const eighths = Math.round(oz * step) * (8 / step);
  if (eighths === 0) return "<⅛ oz";
  const whole = Math.floor(eighths / 8);
  const frac = EIGHTHS[eighths % 8];
  return `${whole > 0 ? whole : ""}${frac} oz`;
}

/**
 * Formats a recipe ingredient amount according to the user's preferred display unit (ml / oz)
 * and optional batch multiplier (servings).
 * Non-liquid units (dash, barspoon, piece, drop) scale linearly; `top` stays unscaled.
 */
export function formatAmount(
  item: Pick<RecipeIngredient, "amount_ml" | "amount_raw" | "unit_raw">,
  unit: DisplayUnit,
  servings = 1
): string {
  const scale = Number.isFinite(servings) && servings > 0 ? servings : 1;
  switch (item.unit_raw) {
    case "dash":
      return `${formatNumber(item.amount_raw * scale)} 抖 (dash)`;
    case "drop":
      return `${formatNumber(item.amount_raw * scale)} 滴 (drop)`;
    case "barspoon":
      return `${formatNumber(item.amount_raw * scale)} 吧勺`;
    case "piece":
      return `${formatNumber(item.amount_raw * scale)} 份`;
    case "top":
      return "注满 (Top)";
    default: {
      if (item.amount_ml === null) {
        return `${formatNumber(item.amount_raw * scale)} ${item.unit_raw}`;
      }
      const totalMl = item.amount_ml * scale;
      return unit === "ml" ? `${formatNumber(totalMl)} ml` : formatOz(totalMl);
    }
  }
}
