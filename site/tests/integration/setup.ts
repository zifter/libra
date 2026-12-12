// Seeds a throwaway local R2 with a published store and the XSS probe book,
// then runs the built Worker with `wrangler dev`. Requires `npm run build` and
// a store from `libra-publish --store-dir` (LIBRA_TEST_STORE, default .local-r2).
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestProject } from "vitest/node";

const PORT = 8899;
let worker: ChildProcess | undefined;
let work: string | undefined;

function addProbeBook(bucket: string) {
  const id = "xss-probe";
  const editionKey = `books/${id}/editions/probe/edition.json`;
  const record = {
    schema_version: 1,
    id,
    title: "Проба <b>разметки</b>",
    genre: "humor",
    age: "6+",
    language: "ru",
    summary: "Проверка экранирования <script>alert(1)</script>.",
    cover: { key: `books/${id}/covers/none.jpg`, width: 600, height: 800 },
    edition: { id: "probe", key: editionKey, scenes: 1 },
    published_at: "2026-12-01T00:00:00+00:00",
  };
  const edition = {
    schema_version: 1,
    id,
    title: record.title,
    credit: "",
    scenes: [
      {
        id: "S01",
        heading: "Сцена",
        alt: "x\" onerror=\"alert(1)",
        paragraphs: ["<script>alert(1)</script>"],
        image: "images/S01.jpg",
        width: 10,
        height: 10,
      },
    ],
  };
  const write = (key: string, data: unknown) => {
    const path = join(bucket, key);
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, JSON.stringify(data));
  };
  write(`books/${id}/book.json`, record);
  write(editionKey, edition);
  const indexPath = join(bucket, "catalog/index.json");
  const index = JSON.parse(readFileSync(indexPath, "utf8"));
  index.books.push(record);
  writeFileSync(indexPath, JSON.stringify(index));
}

export default async function setup(project: TestProject) {
  const store = process.env.LIBRA_TEST_STORE ?? ".local-r2";
  work = mkdtempSync(join(tmpdir(), "libra-it-"));
  const copy = join(work, "store");
  cpSync(store, copy, { recursive: true });
  addProbeBook(join(copy, "libra-books"));
  const persist = join(work, "state");
  execFileSync("node", ["scripts/seed-local.mjs", copy, "--persist-to", persist], { stdio: "ignore" });

  worker = spawn(
    "npx",
    [
      "wrangler", "dev", "-c", "dist/server/wrangler.json", "--port", String(PORT),
      "--persist-to", persist, "--local-upstream", `localhost:${PORT}`,
      "--var", "MEDIA_BASE_URL:https://libra-media.zifter.dev", "--var", "DEV_MEDIA:0",
    ],
    { stdio: "ignore", detached: true },
  );
  const base = `http://localhost:${PORT}`;
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      if ((await fetch(`${base}/robots.txt`)).ok) break;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  project.provide("baseUrl", base);

  return () => {
    if (worker?.pid) process.kill(-worker.pid, "SIGTERM");
    if (work) rmSync(work, { recursive: true, force: true });
  };
}

declare module "vitest" {
  export interface ProvidedContext {
    baseUrl: string;
  }
}
