// Catalog data: reading the public bucket and shaping it for pages.
// Formats are defined by publish/ (see openspec book-package and catalog specs).
import genresFile from "../../../catalog/genres.json";

export interface BookRecord {
  schema_version: 1;
  id: string;
  title: string;
  genre: string;
  age: string;
  language: string;
  summary: string;
  cover: { key: string; width: number; height: number };
  edition: { id: string; key: string; scenes: number };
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
  title: string;
  credit: string;
  scenes: Scene[];
}

export interface Genre {
  id: string;
  order: number;
  names: Record<string, string>;
}

export interface GenreSection {
  genre: string;
  name: string;
  books: BookRecord[];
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

export async function getEdition(bucket: ObjectReader, book: BookRecord): Promise<Edition | null> {
  const edition = await readJson<Edition>(bucket, book.edition.key);
  if (!edition || edition.schema_version !== 1 || !Array.isArray(edition.scenes)) return null;
  return edition;
}

export function genreName(id: string, lang = SITE_LANG): string {
  const genre = genreById.get(id);
  return genre?.names[lang] ?? genre?.names.en ?? id;
}

export function groupByGenre(books: BookRecord[], lang = SITE_LANG): GenreSection[] {
  const groups = new Map<string, BookRecord[]>();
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
export function sceneImageKey(book: BookRecord, scene: Scene): string | null {
  if (!scene.image) return null;
  const folder = book.edition.key.slice(0, book.edition.key.lastIndexOf("/"));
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
