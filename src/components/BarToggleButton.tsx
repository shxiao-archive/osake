"use client";

import { Check, Plus } from "lucide-react";
import { useUserState } from "@/context/UserStateContext";

export function BarToggleButton({ ingredientId }: { ingredientId: string }) {
  const { hydrated, isInBar, toggleBarIngredient } = useUserState();
  const owned = hydrated && isInBar(ingredientId);
  return (
    <button
      type="button"
      onClick={() => toggleBarIngredient(ingredientId)}
      aria-pressed={owned}
      className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
        owned
          ? "border-emerald/50 bg-emerald/20 text-[#9FE0BE]"
          : "border-amber bg-amber text-canvas hover:bg-amber-hover"
      }`}
    >
      {owned ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
      {owned ? "已在我的酒柜" : "加入我的酒柜"}
    </button>
  );
}
