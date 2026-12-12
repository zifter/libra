import { describe, expect, it } from "vitest";
import { isProductionHost, robotsTxt, sitemapXml } from "../../src/lib/seo";

describe("robots.txt", () => {
  it("allows crawling on the production host and names the sitemap", () => {
    const body = robotsTxt(new URL("https://libra.zifter.dev/robots.txt"));
    expect(body).toContain("Allow: /");
    expect(body).toContain("Sitemap: https://libra.zifter.dev/sitemap.xml");
  });

  it("disallows everything elsewhere", () => {
    expect(robotsTxt(new URL("https://libra.zifter.workers.dev/robots.txt"))).toContain("Disallow: /");
    expect(isProductionHost(new URL("https://libra.zifter.workers.dev/"))).toBe(false);
    expect(isProductionHost(new URL("https://libra.zifter.dev/books"))).toBe(true);
  });
});

describe("sitemap.xml", () => {
  it("lists home plus book and reader pages", () => {
    const xml = sitemapXml({
      schema_version: 1,
      generated_at: "2026-12-12T05:00:00+00:00",
      books: [{ id: "moon-lantern", published_at: "2026-12-10T00:00:00+00:00" } as never],
    });
    expect(xml).toContain("<loc>https://libra.zifter.dev/</loc><lastmod>2026-12-12</lastmod>");
    expect(xml).toContain("<loc>https://libra.zifter.dev/books/moon-lantern</loc><lastmod>2026-12-10</lastmod>");
    expect(xml).toContain("<loc>https://libra.zifter.dev/books/moon-lantern/read</loc>");
  });

  it("lists every language of a book", () => {
    const edition = { id: "e", key: "books/moon-lantern/editions/e/edition.json", scenes: 3 };
    const xml = sitemapXml({
      schema_version: 1,
      books: [
        {
          id: "moon-lantern",
          language: "ru",
          title: "Лунный фонарик",
          summary: "s",
          edition,
          languages: [
            { language: "ru", title: "Лунный фонарик", summary: "s", edition },
            { language: "en", title: "The Moon Lantern", summary: "s", edition },
          ],
        } as never,
      ],
    });
    for (const loc of ["/books/moon-lantern", "/books/moon-lantern/read", "/books/moon-lantern?lang=en", "/books/moon-lantern/read?lang=en"]) {
      expect(xml).toContain(`<loc>https://libra.zifter.dev${loc}</loc>`);
    }
  });
});
