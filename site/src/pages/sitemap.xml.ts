import type { APIRoute } from "astro";
import { getIndex } from "../lib/catalog";
import { sitemapXml } from "../lib/seo";
import { books, PAGE_CACHE } from "../lib/site";

export const GET: APIRoute = async () =>
  new Response(sitemapXml(await getIndex(books())), {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": PAGE_CACHE },
  });
