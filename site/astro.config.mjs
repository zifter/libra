// @ts-check
import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";

export default defineConfig({
  site: "https://libra.zifter.dev",
  output: "server",
  trailingSlash: "never",
  // No sessions: the site is read-only, so no KV namespace is provisioned.
  session: false,
  // Stylesheets as files so the CSP can forbid inline styles (style-src 'self').
  build: { inlineStylesheets: "never" },
  adapter: cloudflare({ imageService: "passthrough" }),
});
