import { env } from "cloudflare:workers";
import { mediaUrl } from "./catalog";
import { SITE_URL } from "./seo";

export { isProductionHost, SITE_URL } from "./seo";
export const SITE_NAME = "Libra";
export const PAGE_CACHE = "public, max-age=60";

export function canonical(path: string): string {
  return new URL(path, SITE_URL).toString();
}

export function books(): R2Bucket {
  return env.BOOKS;
}

/** Public URL of an object in libra-books. Absolute in production. */
export function media(key: string): string {
  return mediaUrl(env.MEDIA_BASE_URL, key);
}

/** Absolute media URL for Open Graph, even when MEDIA_BASE_URL is a path. */
export function absoluteMedia(key: string, requestUrl: URL): string {
  return new URL(media(key), requestUrl).toString();
}
