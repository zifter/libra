import { describe, expect, it } from "vitest";
import {
  acceptedLanguages,
  ageLabel,
  bookLanguages,
  bookPath,
  languageView,
  negotiateLanguage,
  shelfCards,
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
    expect(sceneImageKey(record.edition, { ...scene, image: "images/S01.jpg" })).toBe(
      "books/moon/editions/e1/images/S01.jpg",
    );
    expect(sceneImageKey(record.edition, { ...scene, image: "../../covers/abc.jpg" })).toBeNull();
    expect(sceneImageKey(record.edition, { ...scene, image: null })).toBeNull();
  });

  it("formats ages", () => {
    expect(ageLabel("4+")).toBe("4+");
    expect(ageLabel("3-6")).toBe("3–6 лет");
  });
});

function bilingual(): BookRecord {
  const record = book("moon", "Луна", "fairy-tale");
  const en = { id: "e1", key: "books/moon/editions/e1/edition.en.json", scenes: 1 };
  record.languages = [
    { language: "ru", title: "Луна", summary: "s", edition: record.edition },
    { language: "en", title: "Moon", summary: "e", edition: en },
  ];
  return record;
}

describe("languages", () => {
  it("treats a record without languages as one language", () => {
    const record = book("moon", "Луна", "fairy-tale");
    expect(bookLanguages(record)).toEqual([
      { language: "ru", title: "Луна", summary: "s", edition: record.edition },
    ]);
    expect(bookLanguages(bilingual()).map((l) => l.language)).toEqual(["ru", "en"]);
  });

  it("orders Accept-Language ranges by quality", () => {
    expect(acceptedLanguages("de;q=0.5, en-US, en;q=0.9, *;q=0.1, fr;q=0")).toEqual(["en-us", "en", "de"]);
    expect(acceptedLanguages(null)).toEqual([]);
  });

  it("negotiates exact tags first, then the same primary subtag", () => {
    expect(negotiateLanguage(["ru", "en"], "en-US,en;q=0.9")).toBe("en");
    expect(negotiateLanguage(["ru", "en-GB"], "en-US")).toBe("en-GB");
    expect(negotiateLanguage(["ru", "en"], "de, ru;q=0.5")).toBe("ru");
    expect(negotiateLanguage(["ru", "en"], "de")).toBeNull();
    expect(negotiateLanguage(["ru", "en"], "")).toBeNull();
  });

  it("builds language paths with the primary at the bare URL", () => {
    const record = bilingual();
    expect(bookPath(record, "ru")).toBe("/books/moon");
    expect(bookPath(record, "ru", "read", true)).toBe("/books/moon/read?lang=ru");
    expect(bookPath(record, "en", "read")).toBe("/books/moon/read?lang=en");
    expect(bookPath(record, null)).toBe("/books/moon");
  });

  it("redirects a bare URL to the visitor's language and shows explicit languages", () => {
    const record = bilingual();
    const at = (path: string) => new URL(`https://libra.zifter.dev${path}`);
    expect(languageView(record, at("/books/moon"), "en-US,en;q=0.8", "about")).toEqual({ redirect: "/books/moon?lang=en" });
    expect(languageView(record, at("/books/moon/read?lang=fr"), null, "read")).toEqual({ redirect: "/books/moon/read" });
    const russian = languageView(record, at("/books/moon"), "de", "about");
    if ("redirect" in russian) throw new Error("unexpected redirect");
    expect(russian.language.language).toBe("ru");
    expect(russian.path).toBe("/books/moon");
    expect(russian.link("en")).toBe("/books/moon?lang=en");
    expect(russian.link("ru", "read")).toBe("/books/moon/read");
    expect(russian.alternates).toEqual([
      { hreflang: "ru", path: "/books/moon" },
      { hreflang: "en", path: "/books/moon?lang=en" },
      { hreflang: "x-default", path: "/books/moon" },
    ]);
    const english = languageView(record, at("/books/moon/read?lang=en"), "ru", "read");
    if ("redirect" in english) throw new Error("unexpected redirect");
    expect(english.language.title).toBe("Moon");
    expect(english.path).toBe("/books/moon/read?lang=en");
    expect(english.link("ru")).toBe("/books/moon/read?lang=ru");
    const explicitPrimary = languageView(record, at("/books/moon?lang=ru"), "en", "about");
    if ("redirect" in explicitPrimary) throw new Error("unexpected redirect");
    expect(explicitPrimary.path).toBe("/books/moon");
    expect(explicitPrimary.link("ru", "read")).toBe("/books/moon/read?lang=ru");
  });

  it("keeps single-language books free of alternates and redirects", () => {
    const record = book("moon", "Луна", "fairy-tale");
    const view = languageView(record, new URL("https://x/books/moon"), "en", "about");
    if ("redirect" in view) throw new Error("unexpected redirect");
    expect(view.alternates).toEqual([]);
    expect(view.link("ru", "read")).toBe("/books/moon/read");
  });

  it("reads the edition of the chosen language", async () => {
    const record = bilingual();
    const english = { schema_version: 1, id: "moon", language: "en", title: "Moon", credit: "", scenes: [] };
    const store = bucket({ "books/moon/editions/e1/edition.en.json": english });
    expect(await getEdition(store, record, bookLanguages(record)[1])).toEqual(english);
    const foreign = { ...bookLanguages(record)[1], edition: { id: "x", key: "books/other/edition.json", scenes: 1 } };
    expect(await getEdition(store, record, foreign)).toBeNull();
  });

  it("shows one card per book in the visitor's language", () => {
    const cards = shelfCards([bilingual(), book("cat", "Кот", "animals")], "en");
    expect(cards.map((c) => [c.title, c.href, c.codes])).toEqual([
      ["Moon", "/books/moon?lang=en", ["ru", "en"]],
      ["Кот", "/books/cat", ["ru"]],
    ]);
    expect(shelfCards([bilingual()], null)[0]).toMatchObject({ title: "Луна", href: "/books/moon", language: "ru" });
  });
});
