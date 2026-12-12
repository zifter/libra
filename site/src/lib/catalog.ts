// Catalog data: reading the public bucket and shaping it for pages.
// Formats are defined by publish/ (see openspec book-package and catalog specs).
import genresFile from "../../../catalog/genres.json";

export interface EditionRef {
  id: string;
  key: string;
  scenes: number;
}

/** One language of a book; the primary language comes first. */
export interface BookLanguage {
  language: string;
  title: string;
  summary: string;
  edition: EditionRef;
}

export interface BookRecord {
  schema_version: 1;
  id: string;
  title: string;
  genre: string;
  age: string;
  language: string;
  summary: string;
  cover: { key: string; width: number; height: number };
  edition: EditionRef;
  /** Every language, primary first; absent in records published before translations. */
  languages?: BookLanguage[];
  published_at: string;
}

export interface CatalogIndex {
  schema_version: 1;
  generated_at?: string;
  books: BookRecord[];
}

export interface Scene {
  id: string;
  heading: string;
  alt: string;
  paragraphs: string[];
  image: string | null;
  width: number | null;
  height: number | null;
}

export interface Edition {
  schema_version: 1;
  id: string;
  language?: string;
  title: string;
  credit: string;
  scenes: Scene[];
}

export interface Genre {
  id: string;
  order: number;
  names: Record<string, string>;
}

export interface GenreSection<T extends BookRecord = BookRecord> {
  genre: string;
  name: string;
  books: T[];
}

/** Minimal read interface of an R2 bucket binding (easy to fake in tests). */
export interface ObjectReader {
  get(key: string): Promise<{ text(): Promise<string> } | null>;
}

export const INDEX_KEY = "catalog/index.json";
export const BOOK_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SITE_LANG = "ru";
export const GENRES: Genre[] = genresFile.genres;

const genreById = new Map(GENRES.map((genre) => [genre.id, genre]));

async function readJson<T>(bucket: ObjectReader, key: string): Promise<T | null> {
  const object = await bucket.get(key);
  if (!object) return null;
  try {
    return JSON.parse(await object.text()) as T;
  } catch {
    return null;
  }
}

export async function getIndex(bucket: ObjectReader): Promise<CatalogIndex> {
  const index = await readJson<CatalogIndex>(bucket, INDEX_KEY);
  if (!index || index.schema_version !== 1 || !Array.isArray(index.books)) {
    return { schema_version: 1, books: [] };
  }
  return index;
}

export async function getBook(bucket: ObjectReader, id: string): Promise<BookRecord | null> {
  if (!BOOK_ID.test(id)) return null;
  const record = await readJson<BookRecord>(bucket, `books/${id}/book.json`);
  if (!record || record.schema_version !== 1 || record.id !== id) return null;
  return record;
}

export async function getEdition(
  bucket: ObjectReader,
  book: BookRecord,
  language: BookLanguage = bookLanguages(book)[0],
): Promise<Edition | null> {
  if (!language.edition.key.startsWith(`books/${book.id}/`)) return null;
  const edition = await readJson<Edition>(bucket, language.edition.key);
  if (!edition || edition.schema_version !== 1 || !Array.isArray(edition.scenes)) return null;
  return edition;
}

export function genreName(id: string, lang = SITE_LANG): string {
  const genre = genreById.get(id);
  return genre?.names[lang] ?? genre?.names.en ?? id;
}

export function groupByGenre<T extends BookRecord>(books: T[], lang = SITE_LANG): GenreSection<T>[] {
  const groups = new Map<string, T[]>();
  for (const book of books) {
    const list = groups.get(book.genre) ?? [];
    list.push(book);
    groups.set(book.genre, list);
  }
  const collator = new Intl.Collator(lang);
  const order = (id: string) => genreById.get(id)?.order ?? Number.MAX_SAFE_INTEGER;
  return [...groups.entries()]
    .sort(([a], [b]) => order(a) - order(b) || a.localeCompare(b))
    .map(([genre, list]) => ({
      genre,
      name: genreName(genre, lang),
      books: list.sort((a, b) => collator.compare(a.title, b.title) || a.id.localeCompare(b.id)),
    }));
}

/** Absolute URL of a public object; base may be an origin or a path such as /dev-media. */
export function mediaUrl(base: string, key: string): string {
  const path = key.split("/").map(encodeURIComponent).join("/");
  return `${base.replace(/\/+$/, "")}/${path}`;
}

/** Key of a scene image: edition images are relative to the edition folder. */
export function sceneImageKey(edition: EditionRef, scene: Scene): string | null {
  if (!scene.image) return null;
  const folder = edition.key.slice(0, edition.key.lastIndexOf("/"));
  const relative = scene.image.split("/");
  if (relative.some((part) => part === ".." || part === "." || part === "")) return null;
  return `${folder}/${relative.join("/")}`;
}

export function ageLabel(age: string): string {
  return age.includes("-") ? `${age.replace("-", "–")} лет` : age;
}

export function languageName(tag: string, lang = SITE_LANG): string {
  try {
    const name = new Intl.DisplayNames([lang], { type: "language" }).of(tag);
    return name ? name.charAt(0).toUpperCase() + name.slice(1) : tag;
  } catch {
    return tag;
  }
}

const isLanguage = (entry: unknown): entry is BookLanguage => {
  const value = entry as BookLanguage;
  return (
    typeof value?.language === "string" &&
    typeof value.title === "string" &&
    typeof value.summary === "string" &&
    typeof value.edition?.key === "string"
  );
};

/** Languages of a record, primary first; a record without `languages` has one. */
export function bookLanguages(book: BookRecord): BookLanguage[] {
  const listed = Array.isArray(book.languages) ? book.languages.filter(isLanguage) : [];
  if (listed.length > 0) return listed;
  return [{ language: book.language, title: book.title, summary: book.summary, edition: book.edition }];
}

/** Language ranges of an Accept-Language header, most preferred first. */
export function acceptedLanguages(header: string | null | undefined): string[] {
  if (!header) return [];
  return header
    .split(",")
    .map((part, position) => {
      const [range, ...params] = part.trim().split(";");
      const q = params.map((p) => /^\s*q=([0-9.]+)\s*$/i.exec(p)?.[1]).find(Boolean);
      return { range: range.trim().toLowerCase(), q: q === undefined ? 1 : Number(q), position };
    })
    .filter(({ range, q }) => range && range !== "*" && q > 0 && Number.isFinite(q))
    .sort((a, b) => b.q - a.q || a.position - b.position)
    .map(({ range }) => range);
}

/** The available tag that best matches Accept-Language, or null. */
export function negotiateLanguage(available: string[], header: string | null | undefined): string | null {
  const primary = (tag: string) => tag.toLowerCase().split("-")[0];
  for (const range of acceptedLanguages(header)) {
    const exact = available.find((tag) => tag.toLowerCase() === range);
    if (exact) return exact;
    const related = available.find((tag) => primary(tag) === primary(range));
    if (related) return related;
  }
  return null;
}

export type LanguageChoice =
  | { kind: "show"; language: BookLanguage; languages: BookLanguage[] }
  | { kind: "redirect"; language: string | null };

/**
 * Which language a book or reader URL shows. `requested` is the `lang` query
 * parameter; without it a multilingual book follows Accept-Language by
 * redirecting to the matching non-primary language.
 */
export function chooseLanguage(
  book: BookRecord,
  requested: string | null,
  acceptLanguage: string | null,
): LanguageChoice {
  const languages = bookLanguages(book);
  if (requested !== null) {
    const language = languages.find((entry) => entry.language === requested);
    return language ? { kind: "show", language, languages } : { kind: "redirect", language: null };
  }
  if (languages.length > 1) {
    const preferred = negotiateLanguage(
      languages.map((entry) => entry.language),
      acceptLanguage,
    );
    if (preferred && preferred !== languages[0].language) return { kind: "redirect", language: preferred };
  }
  return { kind: "show", language: languages[0], languages };
}

/** Path of a book page (or its reader) in a language; the primary has no `lang`. */
export function bookPath(
  book: BookRecord,
  language: string | null,
  page: "about" | "read" = "about",
  explicit = false,
): string {
  const base = `/books/${book.id}${page === "read" ? "/read" : ""}`;
  const primary = bookLanguages(book)[0].language;
  if (!language || (language === primary && !explicit)) return base;
  return `${base}?lang=${encodeURIComponent(language)}`;
}

/** A language's own name, in that language ("English", "Русский"). */
export function nativeLanguageName(tag: string): string {
  return languageName(tag, tag);
}

export interface LanguageView {
  language: BookLanguage;
  languages: BookLanguage[];
  /** The URL named a language, so links keep it instead of negotiating again. */
  explicit: boolean;
  /** Canonical path of this page in this language. */
  path: string;
  alternates: { hreflang: string; path: string }[];
  /** Path of a page of this book in a language, for switchers and links. */
  link: (language: string, page?: "about" | "read") => string;
}

/** What a book or reader request shows: a redirect location, or the language view. */
export function languageView(
  book: BookRecord,
  url: URL,
  acceptLanguage: string | null,
  page: "about" | "read",
): { redirect: string } | LanguageView {
  const requested = url.searchParams.get("lang");
  const choice = chooseLanguage(book, requested, acceptLanguage);
  if (choice.kind === "redirect") return { redirect: bookPath(book, choice.language, page) };
  const explicit = requested !== null;
  const multilingual = choice.languages.length > 1;
  return {
    language: choice.language,
    languages: choice.languages,
    explicit,
    path: bookPath(book, choice.language.language, page),
    alternates: multilingual
      ? [
          ...choice.languages.map(({ language }) => ({ hreflang: language, path: bookPath(book, language, page) })),
          { hreflang: "x-default", path: bookPath(book, null, page) },
        ]
      : [],
    link: (language, target = page) => bookPath(book, language, target, multilingual && (explicit || language !== choice.language.language)),
  };
}

/** A home-page card: the record shown in the visitor's language. */
export type ShelfCard = BookRecord & { href: string; codes: string[] };

/** Cards with title and link in the language negotiated for each book. */
export function shelfCards(records: BookRecord[], acceptLanguage: string | null): ShelfCard[] {
  return records.map((book) => {
    const languages = bookLanguages(book);
    const tags = languages.map((entry) => entry.language);
    const chosen = languages.find((entry) => entry.language === negotiateLanguage(tags, acceptLanguage)) ?? languages[0];
    return {
      ...book,
      title: chosen.title,
      summary: chosen.summary,
      language: chosen.language,
      href: bookPath(book, chosen.language),
      codes: tags,
    };
  });
}
