// Copy a locally published bucket (publish --store-dir) into the local R2 that
// `astro dev` / `astro preview` read (.cloudflare/state by default), or with --remote into the real libra-books bucket (Wrangler login required).
// Usage: node scripts/seed-local.mjs [store-dir] [--persist-to dir] [--remote]
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const args = process.argv.slice(2);
const persistIndex = args.indexOf("--persist-to");
const persistTo = persistIndex >= 0 ? args.splice(persistIndex, 2)[1] : ".cloudflare/state";
const remoteIndex = args.indexOf("--remote");
const remote = remoteIndex >= 0 && Boolean(args.splice(remoteIndex, 1));
const storeDir = args[0] ?? ".local-r2";
const bucketDir = join(storeDir, "libra-books");
if (!existsSync(bucketDir)) {
  console.error(`${bucketDir} not found; run publish with --store-dir ${storeDir} first`);
  process.exit(1);
}

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (name === ".libra-meta") continue;
    if (statSync(path).isDirectory()) yield* walk(path);
    else yield path;
  }
}

for (const path of walk(bucketDir)) {
  const key = relative(bucketDir, path).split(sep).join("/");
  const metaPath = join(bucketDir, ".libra-meta", `${key}.json`);
  const meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, "utf8")) : {};
  const command = ["wrangler", "r2", "object", "put", `libra-books/${key}`, remote ? "--remote" : "--local", "--file", path];
  if (meta.content_type) command.push("--content-type", meta.content_type);
  if (meta.cache_control) command.push("--cache-control", meta.cache_control);
  if (!remote) command.push("--persist-to", persistTo);
  execFileSync("npx", command, { stdio: ["ignore", "ignore", "inherit"] });
  console.log(`seeded ${key}`);
}
