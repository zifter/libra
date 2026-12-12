# Proposal

## Why

Libra is an empty repository. Before investing in browsing, search or editorial
features we need one thin, end-to-end path that proves the owner's architecture:
a single book folder made by storybook-kit is checked, published to Cloudflare
R2 under an allow-list, and shown on a public, indexable site with Libra's own
reader. Every later change will extend this path instead of inventing its own.

## What Changes

- Python `publish` command: checks that a book is ready for the storefront,
  runs the kit audit from a pinned kit version, archives the full book folder
  to the private `libra-sources` bucket, uploads the public allow-list to
  `libra-books` under immutable keys, writes the book's `book.json` last and
  rebuilds the catalog index from a full listing.
- A public book package contract: `book.json`, the edition layout and R2 key
  scheme, and exactly which files are public.
- A genre dictionary shared by publish and the site: the kit's closed
  vocabulary plus display names and order.
- Astro site on Cloudflare Workers that reads the catalog from R2 at request
  time: home page grouped by genre, book page, reader page.
- Delivery basics: `libra.zifter.dev` for the site, `libra-media.zifter.dev`
  for public images, cache headers, `robots.txt`, `sitemap.xml`, meta and
  Open Graph tags.
- A fixture book in the repository whose edition is built by the pinned kit,
  so the whole path can be exercised before a real book is ready.

Out of scope (later changes):
- Unpublishing and purging a book → `add-unpublish`.
- Cover thumbnails / responsive images → `add-cover-thumbnails`.
- Search, filters, per-genre pages, pagination → `add-genre-browsing`.
- Retention of old editions and old source archives → `add-edition-retention`.
- Restoring a book from `libra-sources` → `add-source-restore`.
- Analytics, "made with AI" labelling policy, licensing pages.

## Capabilities

### New Capabilities

- `book-package`: what a published book is in the public bucket — `book.json`,
  edition and cover keys, the public allow-list.
- `catalog`: catalog metadata fields, the genre dictionary and the catalog
  index rebuilt from a listing.
- `publishing`: the publish command — readiness checks, kit audit, upload
  order, idempotency and republishing.
- `source-archive`: private full-folder archive of every published book.
- `storefront`: home page grouped by genre and the book page.
- `reader`: Libra's own reader for an external-assets edition.
- `delivery`: domains, cache headers and search-engine indexing.

### Modified Capabilities

None (no specs exist yet).

## Impact

- New code: `site/` (Astro + `@astrojs/cloudflare`, Wrangler config),
  `publish/` (Python 3.11+, boto3), `catalog/genres.json`,
  `fixtures/library/<id>/`.
- Cloudflare resources: R2 buckets `libra-books` (public custom domain
  `libra-media.zifter.dev`) and `libra-sources` (no public access), Worker
  `libra` with custom domain `libra.zifter.dev`, R2 API tokens scoped to the
  two buckets (owner creates tokens; secrets stay in the environment).
- External dependencies in storybook-kit: `add-external-assets-edition`
  (`edition.json` + `images/`, `artifacts.edition`) and `add-catalog-metadata`
  (`genre`, `age`, `language`, `summary`, `artifacts.cover`,
  `audit_project.py --require-catalog`). Libra pins a kit commit in
  `publish/kit.lock`; until those changes merge, the fixture stands in for a
  real book.
