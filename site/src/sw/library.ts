// The offline library: stored pages, their images and assets. Caches and
// fetch are passed in, so the rules are tested without a browser.
import { booksToEvict, MAX_HOME_COVERS, pageOf, pagePath, references, type PageRef, type StoredBook } from "./policy";

export const PAGES = "libra-pages-v1";
export const ASSETS = "libra-assets-v1";
export const IMAGES = "libra-images-v1";

const OPENED = "X-Libra-Opened";
const PARALLEL_IMAGES = 4;

export interface Progress {
  done: number;
  total: number;
}

export interface SavedBook {
  path: string;
  language: string;
  /** Inner HTML of the reader's heading (escaped text). */
  title: string;
}

interface StoredPage {
  key: string;
  page: PageRef;
  opened: number;
  html: string;
}

interface ImageLoad {
  response: Promise<Response>;
  /** Resolves when the image is stored (true) or was not storable (false). */
  stored: Promise<boolean>;
}

export interface StoreOptions {
  /** Download illustrations that were not shown yet. */
  images: boolean;
  onProgress?: (progress: Progress) => void;
}

const isQuotaError = (error: unknown) => (error as Error | undefined)?.name === "QuotaExceededError";

export class Library {
  #queue: Promise<unknown> = Promise.resolve();
  #loading = new Map<string, ImageLoad>();

  constructor(
    private readonly origin: string,
    private readonly caches: CacheStorage,
    private readonly fetch: (request: Request | string, init?: RequestInit) => Promise<Response>,
    private readonly now: () => number = Date.now,
  ) {}

  /** Changes of the stored pages run one at a time, so cleanup never sees a half-stored book. */
  #exclusive<T>(task: () => Promise<T>): Promise<T> {
    const result = this.#queue.then(task);
    this.#queue = result.catch(() => {});
    return result;
  }

  /** The stored copy that answers a page request, or undefined. */
  async find(page: PageRef): Promise<Response | undefined> {
    const cache = await this.caches.open(PAGES);
    if (page.kind === "home" || page.language) return cache.match(this.origin + pagePath(page), { ignoreVary: true });
    // No language in the URL: the most recently opened one.
    let latest: Response | undefined;
    for (const request of await cache.keys()) {
      const candidate = pageOf(new URL(request.url));
      if (candidate?.kind !== page.kind || candidate.book !== page.book) continue;
      const response = await cache.match(request, { ignoreVary: true });
      if (response && (!latest || openedAt(response) > openedAt(latest))) latest = response;
    }
    return latest;
  }

  /** Stores a page that was just opened, and for a reader its book page. */
  opened(page: PageRef, response: Response, options: StoreOptions): Promise<void> {
    return this.#exclusive(() => this.#storeWithCompanion(page, response, options)).then(() => {});
  }

  /** Downloads and stores a page; true when all of it is on the device. */
  save(page: PageRef, options: StoreOptions): Promise<boolean> {
    return this.#exclusive(async () => {
      const response = await this.fetch(this.origin + pagePath(page));
      if (!isPage(response)) return false;
      return this.#storeWithCompanion(page, response, options);
    });
  }

  /** Deletes every copy of a book. */
  remove(book: string): Promise<void> {
    return this.#exclusive(async () => {
      if (await this.#deletePages(book)) await this.#cleanUp();
    });
  }

  /** Whether a page and all its images are stored. */
  async isComplete(page: PageRef): Promise<boolean> {
    const response = await this.find(page);
    if (!response) return false;
    const images = await this.caches.open(IMAGES);
    for (const url of references(await response.text(), this.origin).images) {
      if (!(await images.match(url, { ignoreVary: true }))) return false;
    }
    return true;
  }

  /** Stored readers, most recently opened first. */
  async list(): Promise<SavedBook[]> {
    const readers = (await this.#storedPages()).filter(({ page }) => page.kind === "read");
    return readers
      .sort((a, b) => b.opened - a.opened)
      .map(({ page, html }) => ({
        path: pagePath(page),
        language: page.language ?? "",
        title: /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? page.book,
      }));
  }

  /** An image, from the device if stored; `stored` settles when storing has finished. */
  async image(url: string): Promise<{ response: Response; stored: Promise<unknown> }> {
    const cache = await this.caches.open(IMAGES);
    const hit = await cache.match(url, { ignoreVary: true });
    if (hit) return { response: hit, stored: Promise.resolve() };
    const { response, stored } = this.#load(url);
    return { response: (await response).clone(), stored: stored.catch(() => {}) };
  }

  async asset(url: string): Promise<Response> {
    const hit = await this.caches.match(url, { ignoreVary: true });
    if (hit) return hit;
    const response = await this.fetch(url);
    if (response.ok) await (await this.caches.open(ASSETS)).put(url, response.clone()).catch(() => {});
    return response;
  }

  #load(url: string): ImageLoad {
    const running = this.#loading.get(url);
    if (running) return running;
    const response = this.#download(url);
    const stored = response
      .then(async (result) => {
        if (!result.ok) return false; // Also an opaque response, whose status is hidden.
        await (await this.caches.open(IMAGES)).put(url, result.clone());
        return true;
      })
      .finally(() => this.#loading.delete(url));
    stored.catch(() => {});
    const load = { response, stored };
    this.#loading.set(url, load);
    return load;
  }

  async #download(url: string): Promise<Response> {
    const request = (init: RequestInit) => this.fetch(new Request(url, { credentials: "omit", ...init }));
    try {
      return await request({ mode: "cors" });
    } catch {
      // The browser may hold a copy from a plain <img> request, without CORS headers.
      return request({ mode: "cors", cache: "reload" }).catch(() => request({ mode: "no-cors" }));
    }
  }

  async #storeWithCompanion(page: PageRef, response: Response, options: StoreOptions): Promise<boolean> {
    const language = page.kind === "home" ? null : (response.headers.get("Content-Language") ?? page.language);
    if (page.kind !== "home" && !language) return false;
    const [complete] = await Promise.all([
      this.#store({ ...page, language }, response, options),
      page.kind === "read" && this.#storeBookPage({ ...page, kind: "about", language }, options.images),
    ]);
    await this.#cleanUp();
    return complete;
  }

  async #storeBookPage(about: PageRef, images: boolean): Promise<void> {
    try {
      const response = await this.fetch(this.origin + pagePath(about));
      if (isPage(response)) await this.#store(about, response, { images });
    } catch {
      // The reader matters more; its book page follows next time.
    }
  }

  async #store(page: PageRef, response: Response, { images, onProgress }: StoreOptions): Promise<boolean> {
    const html = await response.text();
    const cache = await this.caches.open(PAGES);
    const key = this.origin + pagePath(page);
    const needed = references(html, this.origin);
    const headers = new Headers(response.headers);
    for (const name of ["Content-Encoding", "Content-Length", "Vary"]) headers.delete(name);
    headers.set(OPENED, String(this.now()));
    const put = () => this.#makingRoom(page.book, () => cache.put(key, new Response(html, { headers })));

    // A new edition replaces a stored one only after its images have arrived.
    const previous = await cache.match(key, { ignoreVary: true });
    const previousImages = previous ? references(await previous.text(), this.origin).images : [];
    const replaces = previousImages.length > 0 && needed.images.some((url) => !previousImages.includes(url));
    if (!replaces) await put();

    let complete = true;
    for (const url of needed.assets) {
      complete = (await this.asset(url).then((asset) => asset.ok, () => false)) && complete;
    }
    if (images) {
      const wanted = page.kind === "home" ? needed.images.slice(0, MAX_HOME_COVERS) : needed.images;
      complete = (await this.#storeImages(page.book, wanted, onProgress)) && complete;
    }
    if (replaces) {
      if (!complete) return false;
      await put();
    }
    return complete;
  }

  async #storeImages(book: string, urls: string[], onProgress?: (progress: Progress) => void): Promise<boolean> {
    const cache = await this.caches.open(IMAGES);
    const waiting = [...urls];
    let done = 0;
    let complete = true;
    const worker = async () => {
      for (let url = waiting.shift(); url; url = waiting.shift()) {
        const target = url;
        try {
          // Opaque entries come from before the media domain allowed CORS.
          const hit = await cache.match(target, { ignoreVary: true });
          if (!hit || hit.type === "opaque") {
            complete = (await this.#makingRoom(book, () => this.#load(target).stored)) && complete;
          }
        } catch {
          complete = false;
        }
        done += 1;
        onProgress?.({ done, total: urls.length });
      }
    };
    await Promise.all(Array.from({ length: PARALLEL_IMAGES }, worker));
    return complete;
  }

  /** Runs a write; while storage is full, deletes the oldest other book and tries again. */
  async #makingRoom<T>(book: string, write: () => Promise<T>): Promise<T> {
    for (;;) {
      try {
        return await write();
      } catch (error) {
        if (!isQuotaError(error)) throw error;
        const oldest = (await this.#storedBooks()).filter((entry) => entry.book !== book).sort((a, b) => a.opened - b.opened)[0];
        if (!oldest) throw error;
        const others = (await this.#storedBooks()).filter((entry) => entry.book !== oldest.book);
        const shared = new Set(others.flatMap((entry) => [...entry.images]));
        await this.#deletePages(oldest.book);
        const images = await this.caches.open(IMAGES);
        for (const url of oldest.images) if (!shared.has(url)) await images.delete(url, { ignoreVary: true });
      }
    }
  }

  async #storedPages(): Promise<StoredPage[]> {
    const cache = await this.caches.open(PAGES);
    const pages: StoredPage[] = [];
    for (const request of await cache.keys()) {
      const page = pageOf(new URL(request.url));
      const response = await cache.match(request, { ignoreVary: true });
      if (page && response) pages.push({ key: request.url, page, opened: openedAt(response), html: await response.text() });
    }
    return pages;
  }

  async #storedBooks(pages?: StoredPage[]): Promise<StoredBook[]> {
    const books = new Map<string, StoredBook>();
    for (const { page, opened, html } of pages ?? (await this.#storedPages())) {
      if (!page.book) continue;
      const entry = books.get(page.book) ?? { book: page.book, opened: 0, images: new Set<string>() };
      entry.opened = Math.max(entry.opened, opened);
      for (const url of references(html, this.origin).images) entry.images.add(url);
      books.set(page.book, entry);
    }
    return [...books.values()];
  }

  async #deletePages(book: string): Promise<boolean> {
    const cache = await this.caches.open(PAGES);
    let deleted = false;
    for (const request of await cache.keys()) {
      if (pageOf(new URL(request.url))?.book === book) deleted = (await cache.delete(request, { ignoreVary: true })) || deleted;
    }
    return deleted;
  }

  /** Applies the limits, then deletes images and assets no stored page uses. */
  async #cleanUp(): Promise<void> {
    const pages = await this.#storedPages();
    const evicted = new Set(booksToEvict(await this.#storedBooks(pages)));
    for (const book of evicted) await this.#deletePages(book);
    const used = new Set<string>();
    for (const { page, html } of pages) {
      if (evicted.has(page.book)) continue;
      const { images, assets } = references(html, this.origin);
      for (const url of [...images, ...assets]) used.add(url);
    }
    for (const name of [IMAGES, ASSETS]) {
      const cache = await this.caches.open(name);
      for (const request of await cache.keys()) {
        if (!used.has(request.url)) await cache.delete(request, { ignoreVary: true });
      }
    }
  }
}

function openedAt(response: Response): number {
  return Number(response.headers.get(OPENED)) || 0;
}

/** A page worth storing: a successful HTML response. */
export function isPage(response: Response): boolean {
  return response.status === 200 && (response.headers.get("Content-Type") ?? "").includes("text/html");
}
