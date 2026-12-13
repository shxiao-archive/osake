const SYNC_PREFIX = "v1.";
const MAX_CODE_LENGTH = 16_384;
const MAX_IDS = 1000;
const ID_RE = /^[a-z0-9-]{1,80}$/;

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(encoded: string): string | null {
  if (!/^[A-Za-z0-9_-]*$/.test(encoded)) return null;
  const padded = encoded.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((encoded.length + 3) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export interface DecodedBarSync {
  ingredientIds: string[];
  ignorePantry: boolean;
  droppedCount: number;
}

/**
 * Encodes My Bar ingredient IDs and ignorePantry flag into a forward-compatible sync code.
 */
export function encodeBarSyncPayload(
  ingredientIds: string[],
  ignorePantry: boolean
): string {
  const cleaned = Array.from(
    new Set(ingredientIds.filter((id) => typeof id === "string" && ID_RE.test(id)))
  )
    .sort()
    .slice(0, MAX_IDS);
  const raw = `${ignorePantry ? "1" : "0"}:${cleaned.join(",")}`;
  return `${SYNC_PREFIX}${toBase64Url(raw)}`;
}

/**
 * Extracts a sync code from a full URL (`.../my-bar#sync=...`), hash fragment, or raw code.
 */
export function extractSyncCode(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/(?:^|[#&?])sync=([^&\s]+)/);
  if (match) {
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }
  return trimmed;
}

/**
 * Decodes a bar sync code or URL into validated ingredient IDs and ignorePantry preference.
 */
export function decodeBarSyncPayload(
  input: string,
  validIds?: Set<string>
): DecodedBarSync | null {
  const code = extractSyncCode(input);
  if (!code || code.length > MAX_CODE_LENGTH || !code.startsWith(SYNC_PREFIX)) {
    return null;
  }
  const decoded = fromBase64Url(code.slice(SYNC_PREFIX.length));
  if (decoded === null) return null;

  const sep = decoded.indexOf(":");
  if (sep !== 1) return null;
  const flag = decoded[0];
  if (flag !== "0" && flag !== "1") return null;

  const body = decoded.slice(2);
  const rawIds = body ? body.split(",") : [];
  const accepted: string[] = [];
  const seen = new Set<string>();
  let droppedCount = 0;

  for (const id of rawIds) {
    if (!id) continue;
    if (!ID_RE.test(id) || (validIds && !validIds.has(id))) {
      droppedCount += 1;
      continue;
    }
    if (!seen.has(id) && accepted.length < MAX_IDS) {
      seen.add(id);
      accepted.push(id);
    }
  }

  return {
    ingredientIds: accepted,
    ignorePantry: flag === "1",
    droppedCount,
  };
}

/**
 * Builds a shareable My Bar sync link using the URL hash so the payload never hits server logs.
 */
export function buildBarSyncUrl(
  origin: string,
  ingredientIds: string[],
  ignorePantry: boolean
): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  const code = encodeBarSyncPayload(ingredientIds, ignorePantry);
  return `${cleanOrigin}/my-bar#sync=${code}`;
}
