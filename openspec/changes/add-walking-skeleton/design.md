# Design

## Context

See proposal.md for motivation. Constraints that shape the approach:

- storybook-kit `main` at 47caa6b (zifter/storybook-kit#2) adds the
  external-assets edition (`build_edition.py --external-assets`), catalog
  fields with `audit_project.py --require-catalog`, and the closed genre
  vocabulary `references/genres.json`. The contract Libra reads:
  - `project.json` top level: `genre`, `age`, `language`, `summary`;
    `artifacts.cover` → raster image; `artifacts.edition` → `edition.json`.
  - `edition.json`: `{schema_version: 1, id, title, credit, html: "index.html",
    scenes: [{id, heading, alt, paragraphs: [str], image: "images/S01.jpg" |
    null, width, height}]}`; paths relative to the edition folder; `.jpeg`
    normalised to `.jpg`.
  - `audit_project.py --require-catalog` checks catalog fields and cover.
- Real books are not available yet; the fixture book in `fixtures/library/`
  has its edition built by the pinned kit's `build_edition.py
  --external-assets` and includes private working material so the allow-list
  can be tested.

## Goals / Non-Goals

**Goals:**
- One book travels `library/<id>` → R2 → site pages, with every step testable
  locally without Cloudflare credentials.
- The public/private boundary is enforced by code (allow-list), not by care.

**Non-Goals:**
- Visual design beyond a clean, readable baseline.
- Building editions in Libra: Libra never re-implements kit assembly.

## Decisions

### Repository layout
`site/` (Astro), `publish/` (Python package `libra_publish`), `catalog/genres.json`
(kit genre ids + Russian/English names + order), `fixtures/library/moon-lantern/`
(fixture book). The site imports `catalog/genres.json` at build time; publish
reads it at run time; a test compares its ids with the pinned kit vocabulary.

### Site renders on request from R2 (Astro server output on Workers)
Pages are server-rendered by the Worker and read `catalog/index.json`,
`books/<id>/book.json` and `edition.json` through an R2 binding `BOOKS`.
Static assets (CSS, favicon) are served by Workers static assets.
Alternative: static build that pulls the catalog at build time — rejected
because every publish would need a site deployment and a CI with R2 access;
the catalog is deliberately not in git. Pages set `Cache-Control: public,
max-age=60`; R2 reads through the binding are cheap at this scale.

### Adapter and configuration
`@astrojs/cloudflare` 14 with `wrangler.jsonc`. Version 15 (released
2026-12-11) requires the new `cf` CLI and `cloudflare.config.ts`; moving to it
is a separate change once that toolchain is adopted. Astro sessions are
disabled (`session: false`) so no KV namespace is provisioned.

### Images on the public bucket domain, not proxied
Images are linked at `https://libra-media.zifter.dev/<key>` (public custom
domain of `libra-books`), so they are cached by Cloudflare's CDN with the
immutable header set at upload and do not cost Worker invocations.
`libra-media.zifter.dev` instead of `media.libra.zifter.dev` because
Universal SSL covers only one subdomain level. The media base URL is a Worker
variable so local development can point at a local server.

### Content-addressed keys
`edition-id` = first 16 hex chars of SHA-256 over the canonical public
`edition.json` bytes plus each image's bytes in scene order. Images are stored
as `editions/<edition-id>/images/<scene-id>.<ext>`. Cover key = SHA-256 of
the cover bytes. Archive key = SHA-256 of a deterministic tar (sorted paths,
mtime 0, uid/gid 0, gzip mtime 0). Existence is checked with HEAD before
upload; equal key ⇒ equal content, so skipping is safe.

### Publish is a small Python package with a pluggable store
`libra_publish` has `check` (readiness), `kit` (pinned audit), `package`
(builds the plan: list of objects with key, bytes, content type,
cache-control), `stores` (`R2Store` via boto3 S3 API, `DirStore` writing to a
local directory for tests, dry runs and local development), `index` (rebuild).
Commands: `publish <book-dir>`, `rebuild-index`, `check <book-dir>`.
Environment: `LIBRA_R2_ENDPOINT`, `LIBRA_R2_ACCESS_KEY_ID`,
`LIBRA_R2_SECRET_ACCESS_KEY`, `LIBRA_KIT_DIR`; bucket names default to
`libra-books`/`libra-sources` and can be overridden for a test environment.
Alternative: wrangler CLI uploads — rejected: no conditional HEAD, slow per
object, and needs a full Cloudflare login instead of bucket-scoped tokens.

### Kit pin
`publish/kit.lock.json` = `{commit, audit_args}`. Publish verifies
`git -C $LIBRA_KIT_DIR rev-parse HEAD` equals `commit`, then runs
`python3 <kit>/plugins/storybook-kit/skills/story-review/scripts/audit_project.py
<book> <audit_args>`. Initial pin is kit `main` (3177dae) with no extra
arguments; when `add-catalog-metadata` merges the pin moves to that commit and
`audit_args` gains `--require-catalog`. Libra's own readiness check covers the
catalog fields regardless of the pin.

### Index rebuild
List `books/` with delimiter `/`, GET each `books/<id>/book.json`, validate,
sort by title, write `catalog/index.json`, then list again; if the set of
`(key, etag)` changed, repeat (max 3 rounds). The index embeds full records so
the home page needs one R2 read.

### Local development
`publish --store-dir site/.local-r2/books` writes the bucket layout to disk;
`npm run seed:local` copies it into Wrangler's local R2 (`wrangler r2 object
put --local`), and `npm run dev`/`preview` serves media from that directory via
a dev-only route `/dev-media/*` that answers only when `DEV_MEDIA=1`.

## Risks / Trade-offs

- [Kit contract drifts from the agreement] → publish validates `edition.json`
  strictly and fails loudly; the fixture is the executable contract, re-checked
  against the real kit output when its change merges.
- [Every page view reads R2] → 1–2 small GETs per page, short page cache;
  acceptable for hundreds of books. Revisit with Cache API if traffic grows.
- [Concurrent publishes race on the index] → full rebuild with re-list until
  stable; `rebuild-index` can always be re-run.
- [Old editions accumulate] → bounded by publish frequency; retention is a
  later change.
- [Public bucket is browsable by key] → only allow-listed objects ever land
  there; no listing is exposed by the public domain.

## Migration Plan

New system; deploy order: create buckets → attach `libra-media.zifter.dev` →
deploy Worker with `libra.zifter.dev` → publish the fixture to verify →
replace with a real book when the kit changes land. Rollback: redeploy the
previous Worker version; R2 objects are immutable and records can be
re-pointed by republishing.

## Open Questions

- Which real book is published first once kit changes merge (owner).
