/**
 * Extracts all remaining unimported Bar Assistant cocktails (not already in Osake's
 * 333-cocktail main catalog) into a lightweight offline archive JSON for instant
 * fallback search via /api/search/external — without bloating the main catalog or image assets.
 *
 * Usage: npx tsx scripts/build-archive.ts
 */
import fs from "node:fs";
import path from "node:path";
import { COCKTAILS } from "../src/data/cocktails";

const BA_COCKTAILS_DIR =
  process.env.BAR_ASSISTANT_DATA_DIR
    ? path.join(process.env.BAR_ASSISTANT_DATA_DIR, "cocktails")
    : "C:\\Users\\SHX\\.gemini\\antigravity\\brain\\e156f123-8eda-4682-8b88-88941b1f9a05\\scratch\\bar-assistant-data\\data\\cocktails";

const OUT_PATH = path.join(process.cwd(), "src", "data", "cocktails-archive.json");

export interface ArchiveCocktailEntry {
  id: string;
  name: string;
  category: string;
  glass: string;
  method: string;
  garnish: string;
  instructions: string;
  ingredients: { name: string; measure: string }[];
  tags: string[];
  sourceName: string;
  sourceUrl: string;
}

function normalizeKey(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, " ")
    .trim();
}

function formatMeasure(amount?: number | null, units?: string | null): string {
  const u = (units ?? "").trim();
  if (typeof amount === "number" && amount > 0) {
    return u ? `${amount} ${u}` : `${amount}`;
  }
  return u;
}

function main() {
  if (!fs.existsSync(BA_COCKTAILS_DIR)) {
    console.error("Bar Assistant data dir not found:", BA_COCKTAILS_DIR);
    process.exit(1);
  }

  const mainIds = new Set(COCKTAILS.map((c) => c.id));
  const mainKeys = new Set(
    COCKTAILS.flatMap((c) => [c.name, c.name_zh, ...c.aliases].map(normalizeKey).filter(Boolean))
  );

  const dirs = fs.readdirSync(BA_COCKTAILS_DIR).sort();
  const entries: ArchiveCocktailEntry[] = [];
  const seenKeys = new Set<string>();

  for (const d of dirs) {
    const dataFile = path.join(BA_COCKTAILS_DIR, d, "data.json");
    if (!fs.existsSync(dataFile)) continue;

    const raw = JSON.parse(fs.readFileSync(dataFile, "utf8"));
    const id = String(raw._id || d).trim();
    const name = String(raw.name || id).trim();
    const key = normalizeKey(name);

    if (mainIds.has(id) || mainKeys.has(key) || seenKeys.has(key)) continue;

    const rawIngs = Array.isArray(raw.ingredients) ? raw.ingredients : [];
    const ingredients: { name: string; measure: string }[] = [];
    for (const ri of rawIngs) {
      const ingName = String(ri.name || ri._id || "").trim();
      if (!ingName) continue;
      ingredients.push({
        name: ingName,
        measure: formatMeasure(ri.amount, ri.units),
      });
    }
    if (ingredients.length === 0) continue;

    const sourceUrl =
      typeof raw.source === "string" && raw.source.startsWith("http")
        ? raw.source
        : "https://github.com/bar-assistant/data";

    let sourceHost = "Bar Assistant";
    try {
      if (sourceUrl.startsWith("http")) {
        sourceHost = new URL(sourceUrl).hostname.replace(/^www\./, "");
      }
    } catch {
      // keep default
    }

    const tags: string[] = Array.isArray(raw.tags)
      ? raw.tags.map((t: unknown) => String(t).trim()).filter(Boolean).slice(0, 5)
      : [];

    entries.push({
      id,
      name,
      category: tags[0] || "Modern / Archive",
      glass: String(raw.glass || "Cocktail glass").trim(),
      method: String(raw.method || "").trim(),
      garnish: String(raw.garnish || "").trim(),
      instructions: String(raw.instructions || "").replace(/\s+/g, " ").trim(),
      ingredients,
      tags,
      sourceName: `Bar Assistant (${sourceHost})`,
      sourceUrl,
    });
    seenKeys.add(key);
  }

  fs.writeFileSync(OUT_PATH, JSON.stringify(entries, null, 2) + "\n", "utf8");
  const sizeKb = Math.round(fs.statSync(OUT_PATH).size / 1024);
  console.log(`[build-archive] Wrote ${entries.length} archive cocktails to ${OUT_PATH} (${sizeKb} KB).`);
}

main();
