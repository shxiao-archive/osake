"use client";

import React, { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { useCatalog } from "@/context/CatalogContext";
import { downloadBackup, useUserState } from "@/context/UserStateContext";

/** JSON export / import of the local user state; imported IDs are checked against the catalog. */
export function BackupControls({ cocktailIds }: { cocktailIds: string[] }) {
  const { exportJson, importFile } = useUserState();
  const { ingredients } = useCatalog();
  const [notice, setNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const res = await importFile(file, {
      ingredientIds: new Set(ingredients.map((i) => i.id)),
      cocktailIds: new Set(cocktailIds),
    });
    setNotice(res.message);
    setTimeout(() => setNotice(null), 4000);
  };

  const btn =
    "inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-canvas/55 px-2.5 py-1.5 text-[11px] text-secondary backdrop-blur-md transition-colors hover:border-accent-border hover:text-primary";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => downloadBackup(exportJson())} className={btn}>
        <Download className="h-3.5 w-3.5" />
        导出备份 JSON
      </button>
      <button type="button" onClick={() => fileRef.current?.click()} className={btn}>
        <Upload className="h-3.5 w-3.5" />
        导入恢复
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        onChange={handleImport}
        className="hidden"
        aria-hidden
        tabIndex={-1}
      />
      <span role="status" className="text-[11px] text-amber">
        {notice}
      </span>
    </div>
  );
}
