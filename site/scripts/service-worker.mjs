// Astro integration: bundles src/sw/sw.ts into /sw.js of the built static
// assets, with a version that changes when anything the site serves changes.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const site = fileURLToPath(new URL("..", import.meta.url));
const SOURCES = ["src", "public", "astro.config.mjs", "package-lock.json", "../catalog/genres.json"];

function* files(path) {
  try {
    for (const name of readdirSync(path).sort()) yield* files(join(path, name));
  } catch (error) {
    if (error.code !== "ENOTDIR") throw error;
    yield path;
  }
}

export function siteVersion() {
  const hash = createHash("sha256");
  for (const source of SOURCES) {
    for (const file of files(join(site, source))) {
      hash.update(relative(site, file)).update("\0").update(readFileSync(file)).update("\0");
    }
  }
  return hash.digest("hex").slice(0, 16);
}

export default function serviceWorker() {
  return {
    name: "libra-service-worker",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const version = siteVersion();
        await build({
          entryPoints: [join(site, "src/sw/sw.ts")],
          outfile: fileURLToPath(new URL("sw.js", dir)),
          bundle: true,
          minify: true,
          format: "iife",
          target: ["es2022"],
          define: { __VERSION__: JSON.stringify(version) },
        });
        logger.info(`service worker ${version} written to /sw.js`);
      },
    },
  };
}
