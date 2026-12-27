// Pure rules of the offline library: which pages are stored, under which key,
// what a page needs, and what is kept.

export const MEDIA_ORIGIN = "https://libra-media.zifter.dev";
export const MAX_BOOKS = 10;
export const MAX_IMAGES = 240;
/** Covers stored with the home page. */
export const MAX_HOME_COVERS = 12;

export type PageKind = "home" | "about" | "read";

export interface PageRef {
  kind: PageKind;
  /** Book id; empty for the home page. */
  book: string;
  /** Requested language, or null when the URL names none. */
  language: string | null;
}

const BOOK_PATH = /^\/books\/([a-z0-9]+(?:-[a-z0-9]+)*)(\/read)?\/?$/;

/** The storable page a site URL names, or null. */
export function pageOf(url: URL): PageRef | null {
  if (url.pathname === "/") return { kind: "home", book: "", language: null };
  const match = BOOK_PATH.exec(url.pathname);
  if (!match) return null;
  return { kind: match[2] ? "read" : "about", book: match[1], language: url.searchParams.get("lang") };
}

/** Site path of a page; also its cache key once the language is known. */
export function pagePath({ kind, book, language }: PageRef): string {
  if (kind === "home") return "/";
  const query = language ? `?lang=${encodeURIComponent(language)}` : "";
  return `/books/${book}${kind === "read" ? "/read" : ""}${query}`;
}

export interface References {
  images: string[];
  assets: string[];
}

/** Images on the media domain and built assets that a page's HTML names in src/href. */
export function references(html: string, siteOrigin: string): References {
  const images = new Set<string>();
  const assets = new Set<string>();
  for (const [, value] of html.matchAll(/\s(?:src|href)="([^"]+)"/g)) {
    let url: URL;
    try {
      url = new URL(value.replaceAll("&amp;", "&"), siteOrigin);
    } catch {
      continue;
    }
    if (url.origin === MEDIA_ORIGIN) images.add(url.href);
    else if (url.origin === siteOrigin && url.pathname.startsWith("/_astro/")) assets.add(url.href);
  }
  return { images: [...images], assets: [...assets] };
}

export interface StoredBook {
  book: string;
  opened: number;
  images: Set<string>;
}

/** Ids of the books to delete: all beyond the limits, never the newest. */
export function booksToEvict(books: StoredBook[], maxBooks = MAX_BOOKS, maxImages = MAX_IMAGES): string[] {
  const evicted: string[] = [];
  let kept = 0;
  let images = 0;
  for (const entry of [...books].sort((a, b) => b.opened - a.opened)) {
    const fits = kept < maxBooks && images + entry.images.size <= maxImages;
    if (kept === 0 || (evicted.length === 0 && fits)) {
      kept += 1;
      images += entry.images.size;
    } else {
      evicted.push(entry.book);
    }
  }
  return evicted;
}
