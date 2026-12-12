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
      className="fixed right-4 bottom-20 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-subtle bg-surface/90 text-amber shadow-lg backdrop-blur-md transition-all hover:border-accent-border hover:bg-elevated hover:text-amber-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber md:right-6 md:bottom-6"
    >
      <ArrowUp className="h-4.5 w-4.5" aria-hidden />
    </button>
  );
}
