"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

interface BackButtonProps {
  fallbackHref: string;
  label?: string;
  className?: string;
}

export function BackButton({
  fallbackHref,
  label = "返回",
  className = "inline-flex cursor-pointer items-center gap-1 hover:text-amber",
}: BackButtonProps) {
  const router = useRouter();

  const handleBack = () => {
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackHref);
    }
  };

  return (
    <button type="button" onClick={handleBack} className={className}>
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
      <span>{label}</span>
    </button>
  );
}
