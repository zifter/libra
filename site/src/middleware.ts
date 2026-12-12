import { defineMiddleware } from "astro:middleware";
import { isProductionHost } from "./lib/seo";
import { PAGE_CACHE } from "./lib/site";

// Short cache for every dynamic response, never immutable; noindex off production.
export const onRequest = defineMiddleware(async (context, next) => {
  const response = await next();
  const headers = new Headers(response.headers);
  if (!headers.has("Cache-Control")) headers.set("Cache-Control", PAGE_CACHE);
  if (!isProductionHost(context.url)) headers.set("X-Robots-Tag", "noindex");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
});
