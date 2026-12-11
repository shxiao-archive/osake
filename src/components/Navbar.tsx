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
      <header className="sticky top-0 z-40 border-b border-subtle bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:h-16 sm:px-6">
          {/* Left: Brand + Desktop Nav */}
          <div className="flex items-center gap-8">
            <Link
              href="/"
              className="group flex items-baseline gap-2"
              aria-label="Osake 首页"
            >
              <span className="font-serif-en text-2xl font-semibold tracking-wider text-amber transition-colors group-hover:text-amber-hover">
                Osake
              </span>
              <span className="hidden text-[11px] tracking-widest text-muted sm:inline">
                居家调酒志
              </span>
            </Link>

            <nav className="hidden items-center gap-1 md:flex">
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
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-colors ${
                      active
                        ? "bg-elevated font-medium text-amber"
                        : "text-secondary hover:bg-surface hover:text-primary"
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.href === "/my-bar" && barCount > 0 && (
                      <span className="tabular-nums rounded-full bg-amber/20 px-1.5 py-0.5 text-[10.5px] font-medium text-amber">
                        {barCount}
                      </span>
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
              className="flex items-center gap-2.5 rounded-lg border border-subtle bg-surface px-3 py-1.5 text-sm text-secondary transition-colors hover:border-accent-border hover:text-primary"
              aria-label="全局搜索"
            >
              <Search className="h-4 w-4 text-amber" />
              <span className="hidden sm:inline">搜索酒单或原料…</span>
              <kbd className="hidden rounded border border-subtle bg-canvas px-1.5 py-0.5 text-[10px] text-muted lg:inline">
                Ctrl K
              </kbd>
            </button>

            <Link
              href="/favorites"
              aria-label="我的收藏"
              aria-current={pathname === "/favorites" ? "page" : undefined}
              className={`relative inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-sm transition-colors ${
                pathname === "/favorites"
                  ? "border-accent-border bg-elevated text-amber"
                  : "border-subtle bg-surface text-secondary hover:border-accent-border hover:text-primary"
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
      <nav className="fixed right-0 bottom-0 left-0 z-40 border-t border-subtle bg-canvas/95 backdrop-blur-md md:hidden">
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
