import { env } from "cloudflare:workers";
import { defineMiddleware } from "astro:middleware";
import { securityHeaders } from "./lib/security";
import { isProductionHost } from "./lib/seo";
import { PAGE_CACHE } from "./lib/site";

// Short cache for every dynamic response, never immutable; noindex off production;
// security headers everywhere (CSP is skipped by `astro dev`, which injects inline scripts).
export const onRequest = defineMiddleware(async (context, next) => {
  const response = await next();
  const headers = new Headers(response.headers);
  if (!headers.has("Cache-Control")) headers.set("Cache-Control", PAGE_CACHE);
  if (!isProductionHost(context.url)) headers.set("X-Robots-Tag", "noindex");
  for (const [name, value] of Object.entries(securityHeaders(context.url, env.MEDIA_BASE_URL))) {
    if (name === "Content-Security-Policy" && import.meta.env.DEV) continue;
    headers.set(name, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
});
