import { useCallback, useState, useSyncExternalStore } from "react";

/** Next.js keeps its own keys in history.state; ours live under this one key beside them. */
export const VIEW_STATE_KEY = "__osakeView";

const noopSubscribe = () => () => {};

/**
 * useState saved on the current history entry. Going back remounts the page with the same
 * tab / filter / page size on its first render, so the browser can restore the scroll position.
 * `key` only needs to be unique within one page.
 */
export function useHistoryState<T>(key: string, initial: T): [T, (next: T) => void] {
  // false while hydrating (the server HTML used `initial`), true on client-side navigations
  const canRestore = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const [value, setValue] = useState<T>(() =>
    canRestore ? (window.history.state?.[VIEW_STATE_KEY]?.[key] ?? initial) : initial
  );

  const update = useCallback(
    (next: T) => {
      setValue(next);
      const state = window.history.state ?? {};
      try {
        // No URL argument: Next.js passes this straight through without a router update.
        window.history.replaceState(
          { ...state, [VIEW_STATE_KEY]: { ...state[VIEW_STATE_KEY], [key]: next } },
          ""
        );
      } catch {
        // Safari throws past ~100 history calls per 10s (fast typing); the screen is still right.
      }
    },
    [key]
  );

  return [value, update];
}
