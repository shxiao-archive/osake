"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { DisplayUnit, UserState } from "@/types/cocktail";

const STORAGE_KEY = "osake_user_state_v1";

const DEFAULT_USER_STATE: UserState = {
  version: 1,
  unit: "ml",
  ignorePantry: true,
  myBarIngredientIds: [],
  favoriteCocktailIds: [],
  updatedAt: new Date().toISOString(),
};

interface UserStateContextValue {
  state: UserState;
  hydrated: boolean;
  setUnit: (unit: DisplayUnit) => void;
  setIgnorePantry: (ignore: boolean) => void;
  toggleBarIngredient: (id: string) => void;
  setBarIngredients: (ids: string[]) => void;
  clearBar: () => void;
  toggleFavorite: (cocktailId: string) => void;
  isFavorite: (cocktailId: string) => boolean;
  isInBar: (ingredientId: string) => boolean;
  exportJson: () => string;
  importJson: (raw: string) => { ok: boolean; error?: string };
}

const UserStateContext = createContext<UserStateContextValue | null>(null);

export function UserStateProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<UserState>(DEFAULT_USER_STATE);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UserState>;
        if (parsed && parsed.version === 1) {
          setState({
            version: 1,
            unit: parsed.unit === "oz" ? "oz" : "ml",
            ignorePantry:
              typeof parsed.ignorePantry === "boolean"
                ? parsed.ignorePantry
                : true,
            myBarIngredientIds: Array.isArray(parsed.myBarIngredientIds)
              ? parsed.myBarIngredientIds.filter((x): x is string => typeof x === "string")
              : [],
            favoriteCocktailIds: Array.isArray(parsed.favoriteCocktailIds)
              ? parsed.favoriteCocktailIds.filter((x): x is string => typeof x === "string")
              : [],
            updatedAt: parsed.updatedAt ?? new Date().toISOString(),
          });
        }
      }
    } catch {
      // Ignore malformed local storage
    } finally {
      setHydrated(true);
    }
  }, []);

  const persist = useCallback((updater: (prev: UserState) => UserState) => {
    setState((prev) => {
      const next = { ...updater(prev), updatedAt: new Date().toISOString() };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  const setUnit = useCallback(
    (unit: DisplayUnit) => persist((p) => ({ ...p, unit })),
    [persist]
  );

  const setIgnorePantry = useCallback(
    (ignorePantry: boolean) => persist((p) => ({ ...p, ignorePantry })),
    [persist]
  );

  const toggleBarIngredient = useCallback(
    (id: string) =>
      persist((p) => {
        const exists = p.myBarIngredientIds.includes(id);
        return {
          ...p,
          myBarIngredientIds: exists
            ? p.myBarIngredientIds.filter((x) => x !== id)
            : [...p.myBarIngredientIds, id],
        };
      }),
    [persist]
  );

  const setBarIngredients = useCallback(
    (ids: string[]) =>
      persist((p) => ({
        ...p,
        myBarIngredientIds: Array.from(new Set(ids)),
      })),
    [persist]
  );

  const clearBar = useCallback(
    () => persist((p) => ({ ...p, myBarIngredientIds: [] })),
    [persist]
  );

  const toggleFavorite = useCallback(
    (cocktailId: string) =>
      persist((p) => {
        const exists = p.favoriteCocktailIds.includes(cocktailId);
        return {
          ...p,
          favoriteCocktailIds: exists
            ? p.favoriteCocktailIds.filter((x) => x !== cocktailId)
            : [...p.favoriteCocktailIds, cocktailId],
        };
      }),
    [persist]
  );

  const isFavorite = useCallback(
    (cocktailId: string) => state.favoriteCocktailIds.includes(cocktailId),
    [state.favoriteCocktailIds]
  );

  const isInBar = useCallback(
    (ingredientId: string) => state.myBarIngredientIds.includes(ingredientId),
    [state.myBarIngredientIds]
  );

  const exportJson = useCallback(() => JSON.stringify(state, null, 2), [state]);

  const importJson = useCallback(
    (raw: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(raw) as Partial<UserState>;
        if (!parsed || parsed.version !== 1) {
          return { ok: false, error: "备份文件格式或版本不兼容（需 version: 1）。" };
        }
        persist(() => ({
          version: 1,
          unit: parsed.unit === "oz" ? "oz" : "ml",
          ignorePantry:
            typeof parsed.ignorePantry === "boolean"
              ? parsed.ignorePantry
              : true,
          myBarIngredientIds: Array.isArray(parsed.myBarIngredientIds)
            ? Array.from(
                new Set(
                  parsed.myBarIngredientIds.filter(
                    (x): x is string => typeof x === "string"
                  )
                )
              )
            : [],
          favoriteCocktailIds: Array.isArray(parsed.favoriteCocktailIds)
            ? Array.from(
                new Set(
                  parsed.favoriteCocktailIds.filter(
                    (x): x is string => typeof x === "string"
                  )
                )
              )
            : [],
          updatedAt: new Date().toISOString(),
        }));
        return { ok: true };
      } catch {
        return { ok: false, error: "无法解析 JSON，请确认文件完整。" };
      }
    },
    [persist]
  );

  return (
    <UserStateContext.Provider
      value={{
        state,
        hydrated,
        setUnit,
        setIgnorePantry,
        toggleBarIngredient,
        setBarIngredients,
        clearBar,
        toggleFavorite,
        isFavorite,
        isInBar,
        exportJson,
        importJson,
      }}
    >
      {children}
    </UserStateContext.Provider>
  );
}

export function useUserState() {
  const ctx = useContext(UserStateContext);
  if (!ctx) {
    throw new Error("useUserState must be used inside UserStateProvider");
  }
  return ctx;
}
