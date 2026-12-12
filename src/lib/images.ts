/**
 * Resolves local asset paths (e.g. "/images/cocktails/negroni.webp") against
 * an external object-storage / CDN base URL (e.g. Cloudflare R2) when set.
 * Falls back to the original relative path when unconfigured.
 */
export function getImageBaseUrl(): string {
  // Read via bracket notation first so Next.js does not inline runtime server overrides to "".
  const raw =
    process.env["IMAGE_BASE_URL"] ||
    process.env["NEXT_PUBLIC_IMAGE_BASE_URL"] ||
    process.env.NEXT_PUBLIC_IMAGE_BASE_URL ||
    "";
  return raw.trim().replace(/\/+$/, "");
}

export function resolveImageUrl(url: string, baseUrl = getImageBaseUrl()): string {
  if (!url || !baseUrl || !url.startsWith("/") || url.startsWith("//")) {
    return url;
  }
  return `${baseUrl.replace(/\/+$/, "")}${url}`;
}
