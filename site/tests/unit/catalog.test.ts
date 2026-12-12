import { describe, expect, it } from "vitest";
import {
  ageLabel,
  type BookRecord,
  genreName,
  GENRES,
  getBook,
  getEdition,
  getIndex,
  groupByGenre,
  mediaUrl,
  type ObjectReader,
  sceneImageKey,
} from "../../src/lib/catalog";

function book(id: string, title: string, genre: string): BookRecord {
  return {
    schema_version: 1,
    id,
    title,
    genre,
    age: "4+",
    language: "ru",
    summary: "s",
    cover: { key: `books/${id}/covers/abc.jpg`, width: 600, height: 800 },
    edition: { id: "e1", key: `books/${id}/editions/e1/edition.json`, scenes: 1 },
    published_at: "2026-12-12T00:00:00+00:00",
  };
}

function bucket(objects: Record<string, unknown>): ObjectReader {
  return {
    async get(key) {
      if (!(key in objects)) return null;
      const value = objects[key];
      return { text: async () => (typeof value === "string" ? value : JSON.stringify(value)) };
    },
  };
}

describe("groupByGenre", () => {
  it("orders sections by the dictionary and books by title", () => {
    const sections = groupByGenre([
      book("b", "Ёжик", "adventure"),
      book("a", "Арбуз", "adventure"),
      book("c", "Сказка", "fairy-tale"),
    ]);
    expect(sections.map((s) => s.genre)).toEqual(["fairy-tale", "adventure"]);
    expect(sections[0].name).toBe("Сказки");
    expect(sections[1].books.map((b) => b.id)).toEqual(["a", "b"]);
  });

  it("hides genres without books", () => {
    expect(groupByGenre([])).toEqual([]);
  });

  it("keeps a book with an unknown genre, last", () => {
    const sections = groupByGenre([book("x", "X", "zzz"), book("c", "C", "memoir")]);
    expect(sections.map((s) => s.genre)).toEqual(["memoir", "zzz"]);
    expect(sections[1].name).toBe("zzz");
  });
});

describe("genre dictionary", () => {
  it("has a Russian name for every genre", () => {
    for (const genre of GENRES) expect(genreName(genre.id)).not.toBe(genre.id);
  });
});

describe("reading the bucket", () => {
  it("returns an empty catalog when the index is missing or broken", async () => {
    expect((await getIndex(bucket({}))).books).toEqual([]);
    expect((await getIndex(bucket({ "catalog/index.json": "{oops" }))).books).toEqual([]);
  });

  it("rejects invalid or mismatched book ids", async () => {
    const record = book("moon", "Moon", "fairy-tale");
    const store = bucket({ "books/moon/book.json": record, "books/other/book.json": record });
    expect(await getBook(store, "moon")).toEqual(record);
    expect(await getBook(store, "other")).toBeNull();
    expect(await getBook(store, "../moon")).toBeNull();
  });

  it("forgets an unpublished book on the next read (no in-memory catalog)", async () => {
    const moon = book("moon", "Moon", "fairy-tale");
    const lantern = book("moon-lantern", "Lantern", "fairy-tale");
    const objects: Record<string, unknown> = {
      "catalog/index.json": { schema_version: 1, books: [moon, lantern] },
      "books/moon/book.json": moon,
      "books/moon-lantern/book.json": lantern,
    };
    const store = bucket(objects);
    expect((await getIndex(store)).books.map((b) => b.id)).toEqual(["moon", "moon-lantern"]);
    expect(await getBook(store, "moon-lantern")).toEqual(lantern);
    // What `libra-publish unpublish moon-lantern` leaves behind.
    delete objects["books/moon-lantern/book.json"];
    objects["catalog/index.json"] = { schema_version: 1, books: [moon] };
    expect((await getIndex(store)).books.map((b) => b.id)).toEqual(["moon"]);
    expect(await getBook(store, "moon-lantern")).toBeNull();
    expect(await getBook(store, "moon")).toEqual(moon);
  });

  it("reads the edition the record points to", async () => {
    const record = book("moon", "Moon", "fairy-tale");
    const edition = { schema_version: 1, id: "moon", title: "Moon", credit: "", scenes: [] };
    expect(await getEdition(bucket({ [record.edition.key]: edition }), record)).toEqual(edition);
    expect(await getEdition(bucket({}), record)).toBeNull();
  });
});

describe("urls", () => {
  it("builds media urls on the media domain", () => {
    expect(mediaUrl("https://libra-media.zifter.dev/", "books/a/covers/x.jpg")).toBe(
      "https://libra-media.zifter.dev/books/a/covers/x.jpg",
    );
    expect(mediaUrl("/dev-media", "books/a b/x.jpg")).toBe("/dev-media/books/a%20b/x.jpg");
  });

  it("resolves scene images inside the edition folder only", () => {
    const record = book("moon", "Moon", "fairy-tale");
    const scene = { id: "S01", heading: "", alt: "", paragraphs: [], width: 1, height: 1 };
    expect(sceneImageKey(record, { ...scene, image: "images/S01.jpg" })).toBe(
      "books/moon/editions/e1/images/S01.jpg",
    );
    expect(sceneImageKey(record, { ...scene, image: "../../covers/abc.jpg" })).toBeNull();
    expect(sceneImageKey(record, { ...scene, image: null })).toBeNull();
  });

  it("formats ages", () => {
    expect(ageLabel("4+")).toBe("4+");
    expect(ageLabel("3-6")).toBe("3–6 лет");
  });
});
