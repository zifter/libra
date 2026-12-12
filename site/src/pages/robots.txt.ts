import type { APIRoute } from "astro";
import { robotsTxt } from "../lib/seo";
import { PAGE_CACHE } from "../lib/site";

export const GET: APIRoute = ({ url }) =>
  new Response(robotsTxt(url), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": PAGE_CACHE },
  });
