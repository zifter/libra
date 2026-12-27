import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import config from "../../cloudflare.config";
import { ASSETS, IMAGES, Library, PAGES } from "../../src/sw/library";
import { booksToEvict, MEDIA_ORIGIN, pageOf, pagePath, references } from "../../src/sw/policy";

const SITE = "https://libra.zifter.dev";
const page = (path: string) => pageOf(new URL(path, SITE))!;
const image = (book: string, edition: string, scene: number) => `${MEDIA_ORIGIN}/books/${book}/editions/${edition}/images/S0${scene}.jpg`;

class FakeCache {
  entries = new Map<string, Response>();
  constructor(private readonly full: () => boolean) {}
  #key = (request: Request | string) => new URL(typeof request === "string" ? request : request.url, SITE).href;
  async match(request: Request | string) {
    return this.entries.get(this.#key(request))?.clone();
  }
  async put(request: Request | string, response: Response) {
    if (this.full()) throw new DOMException("full", "QuotaExceededError");
    this.entries.set(this.#key(request), response);
  }
  async delete(request: Request | string) {
    return this.entries.delete(this.#key(request));
  }
  async keys() {
    return [...this.entries.keys()].map((url) => new Request(url));
  }
}

class FakeCaches {
  stores = new Map<string, FakeCache>();
  /** Most images that fit. */
  capacity = Infinity;
  async open(name: string) {
    if (!this.stores.has(name)) {
      this.stores.set(name, new FakeCache(() => name === IMAGES && this.urls(IMAGES).length >= this.capacity));
    }
    return this.stores.get(name)!;
  }
  async match(request: Request | string) {
    for (const store of this.stores.values()) {
      const hit = await store.match(request);
      if (hit) return hit;
    }
  }
  urls(name: string) {
    return [...(this.stores.get(name)?.entries.keys() ?? [])];
  }
}

describe("offline policy", () => {
  it("names storable pages and ignores other parameters", () => {
    expect(page("/?utm_source=x")).toEqual({ kind: "home", book: "", language: null });
    expect(pagePath(page("/books/moon-lantern/read?utm=1&lang=en#S02"))).toBe("/books/moon-lantern/read?lang=en");
    expect(pagePath(page("/books/moon-lantern"))).toBe("/books/moon-lantern");
    for (const path of ["/sitemap.xml", "/books/", "/books/A", "/books/a/read/more", "/offline"]) {
      expect(pageOf(new URL(path, SITE)), path).toBeNull();
    }
  });

  it("finds only media images and built assets", () => {
    const html = `<img src="${image("a", "1", 1)}"><img src="https://other.example/x.jpg"><a href="/books/a">
      <link href="/_astro/a.css"><script src="/_astro/b.js"></script><meta content="${image("a", "1", 2)}">`;
    expect(references(html, SITE)).toEqual({
      images: [image("a", "1", 1)],
      assets: [`${SITE}/_astro/a.css`, `${SITE}/_astro/b.js`],
    });
  });

  it("evicts the oldest books beyond the limits, never the newest", () => {
    const book = (name: string, opened: number, count: number) => ({
      book: name,
      opened,
      images: new Set(Array.from({ length: count }, (_, n) => `${name}${n}`)),
    });
    expect(booksToEvict([book("a", 1, 1), book("b", 3, 1), book("c", 2, 1)], 2, 10)).toEqual(["a"]);
    expect(booksToEvict([book("a", 1, 1), book("b", 3, 6), book("c", 2, 6)], 5, 10)).toEqual(["c", "a"]);
    expect(booksToEvict([book("a", 1, 99)], 5, 10)).toEqual([]);
  });

  it("uses the media domain of the deployment, also in the worker's CSP", () => {
    const resolved = typeof config === "function" ? config({ mode: "production", isPreview: false }) : config;
    expect(resolved.worker!.env!.MEDIA_BASE_URL).toMatchObject({ value: MEDIA_ORIGIN });
    const headers = readFileSync(new URL("../../public/_headers", import.meta.url), "utf8");
    expect(headers).toContain(`connect-src 'self' ${MEDIA_ORIGIN};`);
  });

  it("the recorded bucket rule lets only the site read media", () => {
    const { rules } = JSON.parse(readFileSync(new URL("../../../publish/r2-cors.json", import.meta.url), "utf8"));
    expect(rules).toEqual([{ allowed: { origins: [SITE], methods: ["GET", "HEAD"] }, maxAgeSeconds: 86400 }]);
  });
});

describe("offline library", () => {
  let caches: FakeCaches;
  let library: Library;
  let editions: Record<string, string>;
  let online: boolean;
  let failing: Set<string>;
  let clock: number;
  let requested: string[];
  /** How the media domain treats the site: allowed, refused, or failing. */
  let media: "cors" | "refused" | "failing";

  const readerHtml = (book: string, language: string) =>
    `<link href="/_astro/read.css"><h1 lang="${language}">${book} ${language} ${editions[book]}</h1>` +
    [1, 2, 3].map((scene) => `<img src="${image(book, editions[book], scene)}">`).join("");

  async function fakeFetch(input: Request | string): Promise<Response> {
    const url = new URL(typeof input === "string" ? input : input.url);
    requested.push(url.href);
    if (!online || failing.has(url.href)) throw new TypeError("network");
    if (url.origin === MEDIA_ORIGIN) {
      const { mode } = input as Request;
      if (mode === "no-cors") return opaque();
      if (media === "refused") throw new TypeError("CORS");
      return new Response("bytes", { status: media === "failing" ? 503 : 200 });
    }
    if (url.pathname.startsWith("/_astro/")) return new Response("bytes");
    const ref = pageOf(url)!;
    const language = ref.language ?? "ru";
    const html = ref.kind === "read" ? readerHtml(ref.book, language) : `<h1>${ref.kind} ${ref.book}</h1>`;
    const headers: Record<string, string> = { "Content-Type": "text/html", Vary: "Accept-Language" };
    if (ref.book) headers["Content-Language"] = language;
    return new Response(html, { headers });
  }

  const opaque = () => {
    const response = new Response("bytes");
    Object.defineProperties(response, { type: { value: "opaque" }, ok: { value: false }, clone: { value: opaque } });
    return response;
  };

  const open = async (path: string, images = true) => {
    clock += 1;
    await library.opened(page(path), await fakeFetch(SITE + path), { images });
  };
  const text = async (path: string) => (await library.find(page(path)))?.text();

  beforeEach(() => {
    caches = new FakeCaches();
    editions = { a: "1", b: "1", c: "1" };
    online = true;
    failing = new Set();
    clock = 0;
    requested = [];
    media = "cors";
    library = new Library(SITE, caches as unknown as CacheStorage, fakeFetch as typeof fetch, () => clock);
  });

  it("stores the reader, its images, assets and book page", async () => {
    await open("/books/a/read");
    expect(caches.urls(PAGES).sort()).toEqual([`${SITE}/books/a/read?lang=ru`, `${SITE}/books/a?lang=ru`]);
    expect(caches.urls(IMAGES).sort()).toEqual([1, 2, 3].map((scene) => image("a", "1", scene)));
    expect(caches.urls(ASSETS)).toEqual([`${SITE}/_astro/read.css`]);
    expect(await library.isComplete(page("/books/a/read"))).toBe(true);
    expect(await library.list()).toEqual([{ path: "/books/a/read?lang=ru", language: "ru", title: "a ru 1" }]);
  });

  it("answers by language, and a bare URL with the latest one", async () => {
    await open("/books/a/read?lang=en");
    expect(await text("/books/a/read?lang=ru")).toBeUndefined();
    await open("/books/a/read");
    expect(await text("/books/a/read?lang=en")).toContain("a en");
    expect(await text("/books/a/read?lang=ru")).toContain("a ru");
    expect(await text("/books/a/read")).toContain("a ru");
    await open("/books/a/read?lang=en");
    expect(await text("/books/a/read")).toContain("a en");
  });

  it("replaces an edition and deletes the old images", async () => {
    await open("/books/a/read");
    editions.a = "2";
    await open("/books/a/read");
    expect(await text("/books/a/read")).toContain("a ru 2");
    expect(caches.urls(IMAGES).sort()).toEqual([1, 2, 3].map((scene) => image("a", "2", scene)));
  });

  it("keeps the complete old edition when the new one does not arrive", async () => {
    await open("/books/a/read");
    editions.a = "2";
    failing.add(image("a", "2", 2));
    await open("/books/a/read");
    expect(await text("/books/a/read")).toContain("a ru 1");
    expect(await library.isComplete(page("/books/a/read"))).toBe(true);
    failing.clear();
    await open("/books/a/read");
    expect(await text("/books/a/read")).toContain("a ru 2");
  });

  it("with the data saver stores no image that was not shown", async () => {
    await open("/books/a/read", false);
    expect(caches.urls(IMAGES)).toEqual([]);
    expect(await text("/books/a/read")).toContain("a ru");
    expect(await library.isComplete(page("/books/a/read"))).toBe(false);
  });

  it("removes an unpublished book only", async () => {
    await open("/");
    await open("/books/a/read");
    await open("/books/b/read");
    await library.remove("a");
    expect(caches.urls(PAGES).some((url) => url.includes("/books/a"))).toBe(false);
    expect(caches.urls(IMAGES).every((url) => url.includes("/books/b/"))).toBe(true);
    expect(await text("/")).toContain("home");
  });

  it("makes room by deleting the oldest book when storage is full", async () => {
    caches.capacity = 6;
    await open("/books/a/read");
    await open("/books/b/read");
    await open("/books/c/read");
    expect((await library.list()).map(({ path }) => path)).toEqual(["/books/c/read?lang=ru", "/books/b/read?lang=ru"]);
    expect(await library.isComplete(page("/books/b/read"))).toBe(true);
    expect(await library.isComplete(page("/books/c/read"))).toBe(true);
  });

  it("reports progress, and failure without a connection", async () => {
    const seen: number[] = [];
    const saved = await library.save(page("/books/a/read"), { images: true, onProgress: ({ done, total }) => seen.push(done / total) });
    expect(saved).toBe(true);
    expect(seen.at(-1)).toBe(1);
    online = false;
    await expect(library.save(page("/books/b/read"), { images: true })).rejects.toThrow();
  });

  it("downloads an image once for the page and the library", async () => {
    const url = image("a", "1", 1);
    const [first, second] = await Promise.all([library.image(url), library.image(url)]);
    expect(await first.response.text()).toBe(await second.response.text());
    await first.stored;
    expect(requested).toEqual([url]);
  });

  it("does not store failed downloads", async () => {
    media = "failing";
    expect(await library.save(page("/books/a/read"), { images: true })).toBe(false);
    expect(caches.urls(IMAGES)).toEqual([]);
    media = "cors";
    expect(await library.save(page("/books/a/read"), { images: true })).toBe(true);
  });

  it("shows but does not store images when the media domain refuses the origin", async () => {
    media = "refused";
    const { response, stored } = await library.image(image("a", "1", 1));
    await stored;
    expect(response.type).toBe("opaque");
    expect(caches.urls(IMAGES)).toEqual([]);
  });

  it("replaces opaque entries of the first version, and keeps them if that fails", async () => {
    const url = image("a", "1", 1);
    await (await caches.open(IMAGES)).put(url, opaque());
    media = "failing";
    await open("/books/a/read");
    expect((await library.image(url)).response.type).toBe("opaque");
    media = "cors";
    await open("/books/a/read");
    expect((await library.image(url)).response.type).not.toBe("opaque");
  });
});
