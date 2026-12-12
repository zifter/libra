// Pure helpers for indexing signals (unit-tested without the Workers runtime).
import type { CatalogIndex } from "./catalog";

export const SITE_URL = "https://libra.zifter.dev";
export const PRODUCTION_HOST = "libra.zifter.dev";

export function isProductionHost(url: URL): boolean {
  return url.hostname === PRODUCTION_HOST;
}

export function robotsTxt(url: URL): string {
  return isProductionHost(url)
    ? `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`
    : "User-agent: *\nDisallow: /\n";
}

const escapeXml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function sitemapXml(index: CatalogIndex): string {
  const entries: { loc: string; lastmod?: string }[] = [
    { loc: `${SITE_URL}/`, lastmod: index.generated_at },
  ];
  for (const book of index.books) {
    entries.push({ loc: `${SITE_URL}/books/${book.id}`, lastmod: book.published_at });
    entries.push({ loc: `${SITE_URL}/books/${book.id}/read`, lastmod: book.published_at });
  }
  const urls = entries
    .map(({ loc, lastmod }) => {
      const date = lastmod ? `<lastmod>${escapeXml(lastmod.slice(0, 10))}</lastmod>` : "";
      return `  <url><loc>${escapeXml(loc)}</loc>${date}</url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
