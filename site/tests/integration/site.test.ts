import { describe, expect, inject, it } from "vitest";

const base = inject("baseUrl");
const MEDIA = "https://libra-media.zifter.dev/";

async function get(path: string, headers: Record<string, string> = {}) {
  const response = await fetch(base + path, { redirect: "manual", headers });
  return { status: response.status, headers: response.headers, body: await response.text() };
}

function maxAge(cacheControl: string | null) {
  return Number(/max-age=(\d+)/.exec(cacheControl ?? "")?.[1] ?? NaN);
}

function meta(body: string, property: string) {
  const match = new RegExp(`<meta (?:property|name)="${property}" content="([^"]*)"`).exec(body);
  return match?.[1];
}

describe("storefront", () => {
  it("home lists books grouped by genre with dictionary names", async () => {
    const { status, body, headers } = await get("/");
    expect(status).toBe(200);
    expect(body).toContain(">Сказки</h2>");
    expect(body).toContain(">Смешные истории</h2>");
    expect(body.indexOf(">Сказки<")).toBeLessThan(body.indexOf(">Смешные истории<"));
    expect(body).toContain('href="/books/moon-lantern"');
    expect(body).toContain("Лунный фонарик");
    expect(body).toMatch(new RegExp(`src="${MEDIA}books/moon-lantern/covers/[0-9a-f]{16}\\.jpg"`));
    expect(maxAge(headers.get("cache-control"))).toBeLessThanOrEqual(300);
    expect(headers.get("cache-control")).not.toContain("immutable");
  });

  it("book page shows details, reader link and metadata", async () => {
    const { status, body } = await get("/books/moon-lantern");
    expect(status).toBe(200);
    expect(body).toContain('href="/books/moon-lantern/read"');
    expect(body).toContain("Девочка Ася находит на чердаке фонарик");
    expect(body).toContain("Русский");
    expect(meta(body, "og:title")).toBe("Лунный фонарик");
    expect(meta(body, "og:type")).toBe("book");
    expect(meta(body, "og:image")).toMatch(new RegExp(`^${MEDIA}books/moon-lantern/covers/`));
    expect(body).toContain('<link rel="canonical" href="https://libra.zifter.dev/books/moon-lantern">');
    expect(body).toContain("<title>Лунный фонарик — Libra</title>");
  });

  it("unknown book is 404 with a link home and noindex", async () => {
    for (const path of ["/books/does-not-exist", "/books/does-not-exist/read", "/no-such-page"]) {
      const { status, body } = await get(path);
      expect(status, path).toBe(404);
      expect(body).toContain('href="/"');
      expect(body).toContain('<meta name="robots" content="noindex">');
    }
  });
});

describe("reader", () => {
  it("renders every scene in order with anchors and text", async () => {
    const { status, body } = await get("/books/moon-lantern/read");
    expect(status).toBe(200);
    const ids = [...body.matchAll(/<section id="(S\d+)"/g)].map((m) => m[1]);
    expect(ids).toEqual(["S01", "S02", "S03"]);
    for (const id of ids) expect(body).toContain(`href="#${id}"`);
    expect(body).toContain("Однажды вечером Ася поднялась на чердак");
    expect(body).toContain('lang="ru"');
  });

  it("loads images from the media domain with size and alt", async () => {
    const { body } = await get("/books/moon-lantern/read");
    const images = [...body.matchAll(/<img ([^>]*)>/g)].map((m) => m[1]);
    expect(images).toHaveLength(3);
    for (const [position, attributes] of images.entries()) {
      expect(attributes).toMatch(new RegExp(`src="${MEDIA}books/moon-lantern/editions/[0-9a-f]{16}/images/S0\\d\\.jpg"`));
      expect(attributes).toContain('width="800"');
      expect(attributes).toContain('height="600"');
      expect(attributes).toMatch(/alt="[^"]+"/);
      expect(attributes).toContain(position === 0 ? 'loading="eager"' : 'loading="lazy"');
    }
    expect(body).not.toContain("data:image");
  });

  it("renders edition text as text", async () => {
    const { body } = await get("/books/xss-probe/read");
    expect(body).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    // Outside quoted attribute values there must be no markup from the edition.
    const markup = body.replace(/="[^"]*"/g, '=""');
    expect(markup.match(/<script[^>]*>/gi)).toEqual(['<script type="" src="">']);
    expect(markup).not.toContain("<b>");
    expect(body).not.toContain('onerror="alert(1)"');
  });
});

describe("languages", () => {
  const SITE = "https://libra.zifter.dev";

  it("home shows one card per book in the visitor's language", async () => {
    const russian = await get("/");
    expect(russian.body.match(/href="\/books\/moon-lantern[^"]*"/g)).toEqual(['href="/books/moon-lantern"']);
    expect(russian.body).toContain("Лунный фонарик");
    expect(russian.body).not.toContain("The Moon Lantern");
    expect(russian.headers.get("vary")).toContain("Accept-Language");
    expect(russian.body).toMatch(/>RU<\/abbr>[\s\S]*?>EN<\/abbr>/);
    const english = await get("/", { "Accept-Language": "en-GB,en;q=0.9" });
    expect(english.body).toContain('href="/books/moon-lantern?lang=en"');
    expect(english.body).toContain("The Moon Lantern");
    expect(english.body).not.toContain("Лунный фонарик");
  });

  it("bare book URL follows Accept-Language with a redirect", async () => {
    for (const page of ["", "/read"]) {
      const { status, headers } = await get(`/books/moon-lantern${page}`, { "Accept-Language": "en-US,en;q=0.9,ru;q=0.5" });
      expect(status).toBe(302);
      expect(headers.get("location")).toBe(`/books/moon-lantern${page}?lang=en`);
      expect(headers.get("vary")).toContain("Accept-Language");
    }
    const german = await get("/books/moon-lantern", { "Accept-Language": "de" });
    expect(german.status).toBe(200);
    expect(german.body).toContain("Лунный фонарик");
  });

  it("book page in English with switcher, canonical and alternates", async () => {
    const { status, body } = await get("/books/moon-lantern?lang=en", { "Accept-Language": "ru" });
    expect(status).toBe(200);
    expect(body).toContain('<h1 lang="en"');
    expect(body).toContain("The Moon Lantern");
    expect(body).toContain("A girl named Asya finds a lantern");
    expect(body).toContain('href="/books/moon-lantern/read?lang=en"');
    expect(body).toContain('href="/books/moon-lantern?lang=ru"');
    expect(body).toContain(`<link rel="canonical" href="${SITE}/books/moon-lantern?lang=en">`);
    expect(body).toContain(`<link rel="alternate" hreflang="ru" href="${SITE}/books/moon-lantern">`);
    expect(body).toContain(`<link rel="alternate" hreflang="en" href="${SITE}/books/moon-lantern?lang=en">`);
    expect(body).toContain(`<link rel="alternate" hreflang="x-default" href="${SITE}/books/moon-lantern">`);
    expect(meta(body, "og:title")).toBe("The Moon Lantern");
  });

  it("explicit primary language and unknown languages", async () => {
    const russian = await get("/books/moon-lantern?lang=ru", { "Accept-Language": "en" });
    expect(russian.status).toBe(200);
    expect(russian.body).toContain(`<link rel="canonical" href="${SITE}/books/moon-lantern">`);
    expect(russian.body).toContain('href="/books/moon-lantern/read?lang=ru"');
    const unknown = await get("/books/moon-lantern/read?lang=fr");
    expect(unknown.status).toBe(302);
    expect(unknown.headers.get("location")).toBe("/books/moon-lantern/read");
  });

  it("reader in English shares the illustrations and anchors", async () => {
    const english = await get("/books/moon-lantern/read?lang=en");
    const russian = await get("/books/moon-lantern/read");
    expect(english.status).toBe(200);
    expect(english.body).toContain('<main class="reader" lang="en"');
    expect(english.body).toContain("One evening Asya climbed up to the attic");
    expect(english.body).not.toContain("Однажды вечером");
    const ids = (body: string) => [...body.matchAll(/<section id="(S\d+)"/g)].map((m) => m[1]);
    expect(ids(english.body)).toEqual(["S01", "S02", "S03"]);
    const sources = (body: string) => [...body.matchAll(/<img src="([^"]+)"/g)].map((m) => m[1]);
    expect(sources(english.body)).toEqual(sources(russian.body));
    expect(sources(english.body)).toHaveLength(3);
    expect(english.body).toContain('href="/books/moon-lantern/read?lang=ru"');
    expect(english.body).toContain('href="/books/moon-lantern?lang=en"');
    expect(english.body).toContain(`<link rel="alternate" hreflang="ru" href="${SITE}/books/moon-lantern/read">`);
  });

  it("a record from before translations stays a single-language book", async () => {
    const page = await get("/books/xss-probe", { "Accept-Language": "en" });
    expect(page.status).toBe(200);
    expect(page.body).not.toContain('rel="alternate"');
    expect(page.body).not.toContain('aria-label="Язык книги"');
    expect(page.body).toContain('href="/books/xss-probe/read"');
    expect(page.headers.get("vary") ?? "").not.toContain("Accept-Language");
    const reader = await get("/books/xss-probe/read?lang=ru");
    expect(reader.status).toBe(200);
  });
});

describe("delivery", () => {
  it("sitemap lists home, book and reader pages", async () => {
    const { status, body, headers } = await get("/sitemap.xml");
    expect(status).toBe(200);
    expect(headers.get("content-type")).toContain("xml");
    for (const loc of [
      "https://libra.zifter.dev/",
      "https://libra.zifter.dev/books/moon-lantern",
      "https://libra.zifter.dev/books/moon-lantern/read",
      "https://libra.zifter.dev/books/moon-lantern?lang=en",
      "https://libra.zifter.dev/books/moon-lantern/read?lang=en",
    ]) {
      expect(body).toContain(`<loc>${loc}</loc>`);
    }
  });

  it("non-production host is not indexed", async () => {
    const page = await get("/");
    expect(page.headers.get("x-robots-tag")).toBe("noindex");
    const robots = await get("/robots.txt");
    expect(robots.body).toContain("Disallow: /");
  });

  it("dev media route is disabled in production configuration", async () => {
    const { status } = await get("/dev-media/books/moon-lantern/book.json");
    expect(status).toBe(404);
  });
});

describe("installable app", () => {
  it("every page links the manifest, icons and iOS metadata", async () => {
    for (const path of ["/", "/books/moon-lantern", "/books/moon-lantern/read", "/offline", "/no-such-page"]) {
      const { body } = await get(path);
      expect(body, path).toContain('<link rel="manifest" href="/manifest.webmanifest">');
      expect(body, path).toContain('<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">');
      expect(meta(body, "apple-mobile-web-app-capable"), path).toBe("yes");
      expect(meta(body, "apple-mobile-web-app-title"), path).toBe("Libra");
      expect(body, path).toContain('content="#fbf8f3" media="(prefers-color-scheme: light)"');
      expect(body, path).toContain('content="#17161a" media="(prefers-color-scheme: dark)"');
    }
  });

  it("the manifest's icons exist in the stated sizes", async () => {
    const { headers, body } = await get("/manifest.webmanifest");
    expect(headers.get("content-type")).toMatch(/json/);
    const manifest = JSON.parse(body);
    expect(manifest).toMatchObject({ name: "Libra", short_name: "Libra", lang: "ru", start_url: "/", scope: "/", display: "standalone" });
    expect(manifest.icons.map((icon: { purpose: string }) => icon.purpose)).toEqual(["any", "any", "maskable"]);
    for (const { src, sizes } of [...manifest.icons, { src: "/icons/apple-touch-icon.png", sizes: "180x180" }]) {
      const png = Buffer.from(await (await fetch(base + src)).arrayBuffer());
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, src).toBe(sizes);
    }
  });

  it("the service worker is never cached long and may only reach the site and media", async () => {
    const { status, headers } = await get("/sw.js");
    expect(status).toBe(200);
    expect(headers.get("content-type")).toContain("javascript");
    expect(maxAge(headers.get("cache-control"))).toBe(0);
    expect(headers.get("content-security-policy")).toBe(
      "default-src 'none'; connect-src 'self' https://libra-media.zifter.dev; frame-ancestors 'none'",
    );
  });

  it("book pages name their language; the offline page is not indexed", async () => {
    expect((await get("/books/moon-lantern/read?lang=en")).headers.get("content-language")).toBe("en");
    expect((await get("/books/moon-lantern")).headers.get("content-language")).toBe("ru");
    expect((await get("/offline")).body).toContain('<meta name="robots" content="noindex">');
    expect((await get("/sitemap.xml")).body).not.toContain("/offline");
  });
});

describe("security headers", () => {
  const hardening = {
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
    "x-frame-options": "DENY",
  };

  it("pages carry CSP and hardening headers, without HSTS over HTTP", async () => {
    for (const path of ["/", "/books/moon-lantern/read", "/no-such-page", "/robots.txt", "/sitemap.xml"]) {
      const { headers } = await get(path);
      for (const [name, value] of Object.entries(hardening)) expect(headers.get(name), `${path} ${name}`).toBe(value);
      expect(headers.get("permissions-policy"), path).toContain("camera=()");
      const csp = headers.get("content-security-policy") ?? "";
      expect(csp, path).toContain("default-src 'self'");
      expect(csp, path).toContain("img-src 'self' https://libra-media.zifter.dev");
      expect(csp, path).not.toMatch(/unsafe-(inline|eval)/);
      expect(headers.get("strict-transport-security"), path).toBeNull();
    }
  });

  it("pages load stylesheets as files, not inline", async () => {
    const { body } = await get("/books/moon-lantern/read");
    expect(body).not.toContain("<style");
    expect(body).not.toMatch(/ style="/);
    expect(body).toMatch(/<link rel="stylesheet" href="\/_astro\/[^"]+\.css"/);
  });

  it("static assets carry hardening headers", async () => {
    const { status, headers } = await get("/favicon.svg");
    expect(status).toBe(200);
    for (const [name, value] of Object.entries(hardening)) expect(headers.get(name), name).toBe(value);
  });
});
