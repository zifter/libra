import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";

// Local development only: serves libra-books objects when DEV_MEDIA=1.
// Production images come from the bucket's public domain (MEDIA_BASE_URL).
export const GET: APIRoute = async ({ params }) => {
  const key = params.key ?? "";
  if (env.DEV_MEDIA !== "1" || !key.startsWith("books/") || key.split("/").includes("..")) {
    return new Response("Not found", { status: 404 });
  }
  const object = await env.BOOKS.get(key);
  if (!object) return new Response("Not found", { status: 404 });
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("ETag", object.httpEtag);
  return new Response(object.body, { headers });
};
