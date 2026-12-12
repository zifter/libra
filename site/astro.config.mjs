// @ts-check
import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";

export default defineConfig({
  site: "https://libra.zifter.dev",
  output: "server",
  trailingSlash: "never",
  // No sessions: the site is read-only, so no KV namespace is provisioned.
  session: false,
  adapter: cloudflare({ imageService: "passthrough" }),
});
