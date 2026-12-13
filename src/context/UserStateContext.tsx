"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { CocktailJournalEntry, DisplayUnit, UserState } from "@/types/cocktail";
import { USER_STATE_STORAGE_KEY } from "@/lib/constants";

const STORAGE_KEY = USER_STATE_STORAGE_KEY;
export const MAX_IMPORT_BYTES = 512 * 1024;
export const MAX_JOURNAL_NOTE_LENGTH = 500;
const MAX_IDS = 1000;
const ID_RE = /^[a-z0-9-]{1,80}$/;

const DEFAULT_USER_STATE: UserState = {
  version: 1,
  unit: "ml",
  ignorePantry: true,
  myBarIngredientIds: [],
  favoriteCocktailIds: [],
  journal: {},
  updatedAt: "",
};

function cleanIds(value: unknown, known?: Set<string>): string[] {
  if (!Array.isArray(value)) return [];
  const ids = value.filter(
    (x): x is string => typeof x === "string" && ID_RE.test(x) && (!known || known.has(x))
  );
  return Array.from(new Set(ids)).slice(0, MAX_IDS);
}

function cleanJournal(
  value: unknown,
  known?: Set<string>
): Record<string, CocktailJournalEntry> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Record<string, CocktailJournalEntry> = {};
  let count = 0;

  for (const [id, rawEntry] of Object.entries(value as Record<string, unknown>)) {
    if (count >= MAX_IDS) break;
    if (!ID_RE.test(id) || (known && !known.has(id))) continue;
    if (!rawEntry || typeof rawEntry !== "object" || Array.isArray(rawEntry)) continue;
    const e = rawEntry as Partial<CocktailJournalEntry>;
    const made = Boolean(e.made);
    const rating =
      typeof e.rating === "number" &&
      Number.isInteger(e.rating) &&
      e.rating >= 1 &&
      e.rating <= 5
        ? e.rating
        : undefined;
    const note =
      typeof e.note === "string"
        ? e.note.trim().slice(0, MAX_JOURNAL_NOTE_LENGTH) || undefined
        : undefined;
    if (!made && rating === undefined && !note) continue;

    const entry: CocktailJournalEntry = {
      made,
      updatedAt: typeof e.updatedAt === "string" ? e.updatedAt : "",
    };
    if (made && typeof e.madeAt === "string" && e.madeAt) {
      entry.madeAt = e.madeAt;
    }
    if (rating !== undefined) entry.rating = rating;
    if (note) entry.note = note;

    result[id] = entry;
    count += 1;
  }

  return result;
}

/** Validates untrusted JSON (localStorage, other tabs, imported files) into a UserState. */
export function sanitizeUserState(
  raw: unknown,
  known?: { ingredientIds?: Set<string>; cocktailIds?: Set<string> }
): UserState | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Partial<UserState>;
  if (p.version !== 1) return null;
  return {
    version: 1,
    unit: p.unit === "oz" ? "oz" : "ml",
    ignorePantry: typeof p.ignorePantry === "boolean" ? p.ignorePantry : true,
    myBarIngredientIds: cleanIds(p.myBarIngredientIds, known?.ingredientIds),
    favoriteCocktailIds: cleanIds(p.favoriteCocktailIds, known?.cocktailIds),
    journal: cleanJournal(p.journal, known?.cocktailIds),
    updatedAt: typeof p.updatedAt === "string" ? p.updatedAt : "",
  };
}

function readStorage(): UserState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? sanitizeUserState(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/** Triggers a JSON file download of the backup. */
export function downloadBackup(json: string) {
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `osake-backup-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Safari/Firefox may still be reading the blob right after click().
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

interface UserStateContextValue {
  state: UserState;
  hydrated: boolean;
  setUnit: (unit: DisplayUnit) => void;
  setIgnorePantry: (ignore: boolean) => void;
  toggleBarIngredient: (id: string) => void;
  setBarIngredients: (ids: string[]) => void;
  applyBarSync: (ids: string[], mode: "merge" | "replace", ignorePantry?: boolean) => void;
  clearBar: () => void;
  toggleFavorite: (cocktailId: string) => void;
  isFavorite: (cocktailId: string) => boolean;
  isInBar: (ingredientId: string) => boolean;
  getJournalEntry: (cocktailId: string) => CocktailJournalEntry | undefined;
  toggleMade: (cocktailId: string) => void;
  setRating: (cocktailId: string, rating: number | undefined) => void;
  setNote: (cocktailId: string, note: string) => void;
  exportJson: () => string;
  importFile: (
    file: File,
    known?: { ingredientIds?: Set<string>; cocktailIds?: Set<string> }
  ) => Promise<{ ok: boolean; message: string }>;
}

const UserStateContext = createContext<UserStateContextValue | null>(null);

export function UserStateProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<UserState>(DEFAULT_USER_STATE);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const stored = readStorage();
    if (stored) setState(stored);
    setHydrated(true);

    // Keep multiple open tabs in sync.
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      setState(readStorage() ?? DEFAULT_USER_STATE);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Mirrors the unit onto <html data-unit> so ml/oz CSS swaps without a hydration flash
  // (the initial value is set by the inline script in layout.tsx).
  useEffect(() => {
    if (hydrated) document.documentElement.dataset.unit = state.unit;
  }, [hydrated, state.unit]);

  const persist = useCallback((updater: (prev: UserState) => UserState) => {
    setState((prev) => {
      const next = { ...updater(prev), updatedAt: new Date().toISOString() };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota / private-mode errors; state still lives in memory.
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
      persist((p) => ({
        ...p,
        myBarIngredientIds: p.myBarIngredientIds.includes(id)
          ? p.myBarIngredientIds.filter((x) => x !== id)
          : [...p.myBarIngredientIds, id],
      })),
    [persist]
  );

  const setBarIngredients = useCallback(
    (ids: string[]) =>
      persist((p) => ({ ...p, myBarIngredientIds: Array.from(new Set(ids)) })),
    [persist]
  );

  const applyBarSync = useCallback(
    (ids: string[], mode: "merge" | "replace", ignorePantry?: boolean) =>
      persist((p) => ({
        ...p,
        myBarIngredientIds:
          mode === "merge"
            ? Array.from(new Set([...p.myBarIngredientIds, ...ids])).slice(0, MAX_IDS)
            : Array.from(new Set(ids)).slice(0, MAX_IDS),
        ignorePantry:
          typeof ignorePantry === "boolean" && mode === "replace"
            ? ignorePantry
            : p.ignorePantry,
      })),
    [persist]
  );

  const clearBar = useCallback(
    () => persist((p) => ({ ...p, myBarIngredientIds: [] })),
    [persist]
  );

  const toggleFavorite = useCallback(
    (cocktailId: string) =>
      persist((p) => ({
        ...p,
        favoriteCocktailIds: p.favoriteCocktailIds.includes(cocktailId)
          ? p.favoriteCocktailIds.filter((x) => x !== cocktailId)
          : [...p.favoriteCocktailIds, cocktailId],
      })),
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

  const getJournalEntry = useCallback(
    (cocktailId: string) => state.journal?.[cocktailId],
    [state.journal]
  );

  const updateJournalEntry = useCallback(
    (
      cocktailId: string,
      updater: (prev: CocktailJournalEntry | undefined, now: string) => CocktailJournalEntry
    ) => {
      persist((p) => {
        const now = new Date().toISOString();
        const current = p.journal ?? {};
        const nextEntry = updater(current[cocktailId], now);
        const cleanedNote = nextEntry.note?.trim().slice(0, MAX_JOURNAL_NOTE_LENGTH) || undefined;
        const cleanedRating =
          typeof nextEntry.rating === "number" &&
          Number.isInteger(nextEntry.rating) &&
          nextEntry.rating >= 1 &&
          nextEntry.rating <= 5
            ? nextEntry.rating
            : undefined;
        const nextJournal = { ...current };

        if (!nextEntry.made && cleanedRating === undefined && !cleanedNote) {
          delete nextJournal[cocktailId];
        } else {
          const finalEntry: CocktailJournalEntry = {
            made: Boolean(nextEntry.made),
            updatedAt: now,
          };
          if (finalEntry.made && nextEntry.madeAt) finalEntry.madeAt = nextEntry.madeAt;
          if (cleanedRating !== undefined) finalEntry.rating = cleanedRating;
          if (cleanedNote) finalEntry.note = cleanedNote;
          nextJournal[cocktailId] = finalEntry;
        }
        return { ...p, journal: nextJournal };
      });
    },
    [persist]
  );

  const toggleMade = useCallback(
    (cocktailId: string) => {
      updateJournalEntry(cocktailId, (prev, now) => {
        const nextMade = !prev?.made;
        return {
          made: nextMade,
          madeAt: nextMade ? now : undefined,
          rating: prev?.rating,
          note: prev?.note,
          updatedAt: now,
        };
      });
    },
    [updateJournalEntry]
  );

  const setRating = useCallback(
    (cocktailId: string, rating: number | undefined) => {
      updateJournalEntry(cocktailId, (prev, now) => ({
        made: prev?.made ?? false,
        madeAt: prev?.madeAt,
        rating,
        note: prev?.note,
        updatedAt: now,
      }));
    },
    [updateJournalEntry]
  );

  const setNote = useCallback(
    (cocktailId: string, note: string) => {
      updateJournalEntry(cocktailId, (prev, now) => ({
        made: prev?.made ?? false,
        madeAt: prev?.madeAt,
        rating: prev?.rating,
        note,
        updatedAt: now,
      }));
    },
    [updateJournalEntry]
  );

  const exportJson = useCallback(() => JSON.stringify(state, null, 2), [state]);

  const importFile = useCallback<UserStateContextValue["importFile"]>(
    async (file, known) => {
      if (file.size > MAX_IMPORT_BYTES) {
        return { ok: false, message: "备份文件过大（上限 512 KB）。" };
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(await file.text());
      } catch {
        return { ok: false, message: "无法解析 JSON，请确认文件完整。" };
      }
      const next = sanitizeUserState(parsed, known);
      if (!next) {
        return { ok: false, message: "备份文件格式或版本不兼容（需 version: 1）。" };
      }
      persist(() => next);
      const journalCount = Object.keys(next.journal ?? {}).length;
      return {
        ok: true,
        message:
          journalCount > 0
            ? `已恢复 ${next.myBarIngredientIds.length} 样原料、${next.favoriteCocktailIds.length} 个收藏、${journalCount} 条调酒记录。`
            : `已恢复 ${next.myBarIngredientIds.length} 样原料、${next.favoriteCocktailIds.length} 个收藏。`,
      };
    },
    [persist]
  );

  const value = useMemo<UserStateContextValue>(
    () => ({
      state,
      hydrated,
      setUnit,
      setIgnorePantry,
      toggleBarIngredient,
      setBarIngredients,
      applyBarSync,
      clearBar,
      toggleFavorite,
      isFavorite,
      isInBar,
      getJournalEntry,
      toggleMade,
      setRating,
      setNote,
      exportJson,
      importFile,
    }),
    [
      state,
      hydrated,
      setUnit,
      setIgnorePantry,
      toggleBarIngredient,
      setBarIngredients,
      applyBarSync,
      clearBar,
      toggleFavorite,
      isFavorite,
      isInBar,
      getJournalEntry,
      toggleMade,
      setRating,
      setNote,
      exportJson,
      importFile,
    ]
  );

  return <UserStateContext.Provider value={value}>{children}</UserStateContext.Provider>;
}

export function useUserState() {
  const ctx = useContext(UserStateContext);
  if (!ctx) {
    throw new Error("useUserState must be used inside UserStateProvider");
  }
  return ctx;
}
