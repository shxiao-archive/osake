"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Compass,
  Heart,
  Home,
  Search,
  Wine,
} from "lucide-react";
import { useUserState } from "@/context/UserStateContext";
import { SearchModal } from "@/components/SearchModal";

const NAV_ITEMS = [
  { href: "/", label: "首页", icon: Home },
  { href: "/cocktails", label: "酒单探索", icon: Compass },
  { href: "/my-bar", label: "我的酒柜", icon: Wine },
  { href: "/ingredients", label: "原料百科", icon: BookOpen },
];

export function Navbar() {
  const pathname = usePathname();
  const { state, hydrated } = useUserState();
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "k") return;
      // Don't hijack the shortcut while the user types in another field.
      const t = e.target as HTMLElement | null;
      const editable =
        t?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t?.tagName ?? "");
      // The search input itself may still toggle the modal closed.
      if (editable && !t?.closest("[data-search-modal]")) return;
      e.preventDefault();
      setSearchOpen((prev) => !prev);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const barCount = hydrated ? state.myBarIngredientIds.length : 0;
  const favCount = hydrated ? state.favoriteCocktailIds.length : 0;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-canvas/72 backdrop-blur-xl shadow-[0_1px_0_rgba(216,167,96,0.08),0_14px_34px_-18px_rgba(0,0,0,0.85)]">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:h-16 sm:px-6">
          {/* Left: Pure serif wordmark + Desktop Nav */}
          <div className="flex items-center gap-8">
            <Link
              href="/"
              className="group flex items-baseline gap-2"
              aria-label="Osake 首页"
            >
              <span className="font-serif-en text-[25px] font-semibold tracking-[0.09em] text-amber transition-all duration-200 group-hover:text-amber-hover group-hover:drop-shadow-[0_0_14px_rgba(216,167,96,0.45)]">
                Osake
              </span>
            </Link>

            <nav className="hidden items-center gap-1.5 md:flex">
              {NAV_ITEMS.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-all duration-200 ${
                      active
                        ? "bg-amber/[0.1] font-medium text-amber shadow-[inset_0_1px_0_rgba(238,198,138,0.16)]"
                        : "text-secondary hover:bg-white/[0.04] hover:text-primary"
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.href === "/my-bar" && barCount > 0 && (
                      <span className="tabular-nums rounded-full bg-amber/20 px-1.5 py-0.5 text-[10.5px] font-medium text-amber">
                        {barCount}
                      </span>
                    )}
                    {active && (
                      <span
                        aria-hidden
                        className="pointer-events-none absolute right-2.5 -bottom-[15px] left-2.5 h-[2px] rounded-full bg-gradient-to-r from-transparent via-amber to-transparent shadow-[0_0_10px_rgba(216,167,96,0.85)]"
                      />
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right: Global Search + Favorites */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2.5 rounded-lg border border-white/[0.09] bg-surface/65 px-3 py-1.5 text-sm text-secondary backdrop-blur-md transition-all duration-200 hover:border-accent-border hover:bg-elevated/75 hover:text-primary hover:shadow-[0_0_18px_-8px_rgba(216,167,96,0.4)]"
              aria-label="全局搜索"
            >
              <Search className="h-4 w-4 text-amber" />
              <span className="hidden sm:inline">搜索</span>
              <kbd className="hidden rounded border border-white/[0.08] bg-canvas/75 px-1.5 py-0.5 text-[10px] text-muted lg:inline">
                Ctrl K
              </kbd>
            </button>

            <Link
              href="/favorites"
              aria-label="我的收藏"
              aria-current={pathname === "/favorites" ? "page" : undefined}
              className={`relative inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-sm backdrop-blur-md transition-all duration-200 ${
                pathname === "/favorites"
                  ? "border-accent-border bg-amber/[0.12] text-amber shadow-[0_0_20px_-8px_rgba(216,167,96,0.45)]"
                  : "border-white/[0.09] bg-surface/65 text-secondary hover:border-accent-border hover:bg-elevated/75 hover:text-primary hover:shadow-[0_0_18px_-8px_rgba(216,167,96,0.35)]"
              }`}
            >
              <Heart
                className={`h-4 w-4 ${
                  favCount > 0 ? "fill-amber/30 text-amber" : ""
                }`}
              />
              <span className="hidden sm:inline">收藏</span>
              {favCount > 0 && (
                <span className="tabular-nums rounded-full bg-amber/20 px-1.5 py-0.5 text-[10.5px] font-medium text-amber">
                  {favCount}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile bottom tab bar */}
      <nav className="fixed right-0 bottom-0 left-0 z-40 border-t border-white/[0.08] bg-canvas/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl shadow-[0_-10px_30px_-14px_rgba(0,0,0,0.85)] md:hidden">
        <div className="grid grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] transition-colors ${
                  active ? "text-amber" : "text-secondary"
                }`}
              >
                {active && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute top-0 left-1/2 h-[2px] w-8 -translate-x-1/2 rounded-full bg-amber shadow-[0_0_10px_rgba(216,167,96,0.85)]"
                  />
                )}
                <div className="relative">
                  <Icon className="h-4.5 w-4.5" />
                  {item.href === "/my-bar" && barCount > 0 && (
                    <span className="tabular-nums absolute -top-1.5 -right-2.5 rounded-full bg-amber px-1 text-[9px] font-semibold text-canvas">
                      {barCount}
                    </span>
                  )}
                </div>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
