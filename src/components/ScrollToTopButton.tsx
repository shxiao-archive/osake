"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

const SHOW_AFTER_PX = 360;

export function ScrollToTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > SHOW_AFTER_PX);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label="返回顶部"
      title="返回顶部"
      className="fixed right-4 bottom-20 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.1] bg-surface/80 text-amber shadow-[0_12px_28px_-8px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(248,239,224,0.1)] backdrop-blur-xl transition-all duration-200 hover:border-accent-border hover:bg-elevated/90 hover:text-amber-hover hover:shadow-[0_0_24px_-6px_rgba(216,167,96,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber md:right-6 md:bottom-6"
    >
      <ArrowUp className="h-4.5 w-4.5" aria-hidden />
    </button>
  );
}
