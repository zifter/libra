import { describe, expect, inject, it } from "vitest";

const base = inject("baseUrl");
const MEDIA = "https://libra-media.zifter.dev/";

async function get(path: string) {
  const response = await fetch(base + path, { redirect: "manual" });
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
    expect(markup).not.toContain("<script");
    expect(markup).not.toContain("<b>");
    expect(body).not.toContain('onerror="alert(1)"');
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
