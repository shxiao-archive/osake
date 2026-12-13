"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Check, Copy, Link2, QrCode, Replace, Merge, X } from "lucide-react";
import { useCatalog } from "@/context/CatalogContext";
import { useUserState } from "@/context/UserStateContext";
import {
  buildBarSyncUrl,
  decodeBarSyncPayload,
  encodeBarSyncPayload,
  type DecodedBarSync,
} from "@/lib/bar-sync";

interface BarSyncModalProps {
  open: boolean;
  onClose: () => void;
  /** Pre-decoded payload coming from a `#sync=...` URL hash. */
  incomingSync?: DecodedBarSync | null;
}

export function BarSyncModal({ open, onClose, incomingSync }: BarSyncModalProps) {
  const { state, applyBarSync } = useUserState();
  const { ingredients, ingredientMap } = useCatalog();
  const [pasteValue, setPasteValue] = useState("");
  const [copiedType, setCopiedType] = useState<"url" | "code" | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  const validIds = useMemo(
    () => new Set(ingredients.map((i) => i.id)),
    [ingredients]
  );

  useEffect(() => {
    if (!open) return;
    setResultMsg(null);
    setCopiedType(null);
    if (!incomingSync) setPasteValue("");

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, incomingSync, onClose]);

  const syncCode = useMemo(
    () => encodeBarSyncPayload(state.myBarIngredientIds, state.ignorePantry),
    [state.myBarIngredientIds, state.ignorePantry]
  );

  const syncUrl = useMemo(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return origin
      ? buildBarSyncUrl(origin, state.myBarIngredientIds, state.ignorePantry)
      : `/my-bar#sync=${syncCode}`;
  }, [state.myBarIngredientIds, state.ignorePantry, syncCode]);

  const parsedInput = useMemo(() => {
    if (incomingSync && !pasteValue.trim()) return incomingSync;
    if (!pasteValue.trim()) return null;
    return decodeBarSyncPayload(pasteValue, validIds);
  }, [incomingSync, pasteValue, validIds]);

  const hasInvalidPaste = Boolean(pasteValue.trim()) && parsedInput === null;

  if (!open) return null;

  const handleCopy = async (kind: "url" | "code") => {
    try {
      await navigator.clipboard.writeText(kind === "url" ? syncUrl : syncCode);
      setCopiedType(kind);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // Clipboard blocked in insecure context.
    }
  };

  const handleApply = (mode: "merge" | "replace") => {
    if (!parsedInput) return;
    applyBarSync(parsedInput.ingredientIds, mode, parsedInput.ignorePantry);
    const label = mode === "merge" ? "已合并" : "已覆盖";
    setResultMsg(`${label} ${parsedInput.ingredientIds.length} 样原料到当前酒柜。`);
    setPasteValue("");
    setTimeout(() => {
      onClose();
    }, 900);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bar-sync-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-accent-border/60 bg-surface p-5 shadow-2xl sm:p-6">
        <div className="flex items-center justify-between gap-3 border-b border-subtle pb-3.5">
          <div className="flex items-center gap-2">
            <Link2 className="h-4.5 w-4.5 text-amber" />
            <h2 id="bar-sync-title" className="font-serif-zh text-lg font-semibold text-primary">
              跨设备同步酒柜
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="rounded-lg p-1.5 text-muted transition-colors hover:bg-elevated hover:text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          {/* Incoming preview banner when opened via #sync link or pasted code */}
          {parsedInput && (
            <div className="space-y-3 rounded-xl border border-accent-border bg-amber/10 p-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-amber">
                  {incomingSync && !pasteValue.trim()
                    ? "检测到同步链接中的酒柜"
                    : "已识别同步内容"}
                </span>
                <span className="tabular-nums text-secondary">
                  共 {parsedInput.ingredientIds.length} 样原料
                </span>
              </div>

              {parsedInput.ingredientIds.length > 0 ? (
                <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                  {parsedInput.ingredientIds.slice(0, 24).map((id) => (
                    <span
                      key={id}
                      className="rounded-full border border-subtle bg-canvas/80 px-2 py-0.5 text-[11px] text-primary"
                    >
                      {ingredientMap[id]?.name_zh ?? id}
                    </span>
                  ))}
                  {parsedInput.ingredientIds.length > 24 && (
                    <span className="text-[11px] text-muted">
                      +{parsedInput.ingredientIds.length - 24} 样…
                    </span>
                  )}
                </div>
              ) : (
                <p className="text-xs text-secondary">该同步配置为空酒柜。</p>
              )}

              {parsedInput.droppedCount > 0 && (
                <p className="text-[11px] text-muted">
                  已自动忽略 {parsedInput.droppedCount} 项无法识别的原料 ID。
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleApply("merge")}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber px-3.5 py-2 text-xs font-semibold text-canvas transition-colors hover:bg-amber-hover"
                >
                  <Merge className="h-3.5 w-3.5" />
                  合并到当前酒柜
                </button>
                <button
                  type="button"
                  onClick={() => handleApply("replace")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-accent-border bg-canvas/70 px-3.5 py-2 text-xs font-medium text-primary transition-colors hover:bg-elevated"
                >
                  <Replace className="h-3.5 w-3.5" />
                  覆盖当前酒柜
                </button>
              </div>
            </div>
          )}

          {resultMsg && (
            <div
              role="status"
              className="rounded-xl border border-emerald/50 bg-emerald/20 px-3.5 py-2.5 text-xs text-[#9FE0BE]"
            >
              {resultMsg}
            </div>
          )}

          {/* Section 1: Export current bar */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-primary">1. 发送当前酒柜到手机 / 其他设备</span>
              <span className="tabular-nums text-muted">
                当前 {state.myBarIngredientIds.length} 样原料
              </span>
            </div>
            <p className="text-xs leading-relaxed text-secondary">
              复制下方同步链接发送到手机（微信、备忘录或隔空投送），打开链接即可一键导入，数据不经过服务器。
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy("url")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber px-3.5 py-2 text-xs font-semibold text-canvas transition-colors hover:bg-amber-hover"
              >
                {copiedType === "url" ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Link2 className="h-3.5 w-3.5" />
                )}
                {copiedType === "url" ? "已复制同步链接" : "复制同步链接"}
              </button>
              <button
                type="button"
                onClick={() => handleCopy("code")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-secondary transition-colors hover:border-accent-border hover:text-primary"
              >
                {copiedType === "code" ? (
                  <Check className="h-3.5 w-3.5 text-[#9FE0BE]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedType === "code" ? "已复制口令" : "复制同步口令"}
              </button>
            </div>
          </div>

          {/* Section 2: Import via pasted link or code */}
          <div className="space-y-2 border-t border-subtle pt-4">
            <label htmlFor="bar-sync-input" className="flex items-center gap-1.5 text-xs font-medium text-primary">
              <QrCode className="h-3.5 w-3.5 text-amber" />
              2. 粘贴来自其他设备的同步链接或口令
            </label>
            <textarea
              id="bar-sync-input"
              rows={2}
              value={pasteValue}
              onChange={(e) => setPasteValue(e.target.value)}
              placeholder="粘贴以 https://.../my-bar#sync=v1... 或 v1. 开头的同步口令"
              className="w-full resize-none rounded-xl border border-subtle bg-canvas px-3 py-2 text-xs text-primary placeholder:text-muted focus:border-accent-border focus:outline-none"
            />
            {hasInvalidPaste && (
              <p className="text-[11px] text-terracotta">
                无法识别该同步链接或口令，请检查是否完整复制。
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
