# Tasks

## 1. Project setup

- [x] 1.1 Initialise OpenSpec with project context in `openspec/config.yaml` and verify `openspec validate --strict add-walking-skeleton` runs
- [x] 1.2 Add repository layout (`site/`, `publish/`, `catalog/`, `fixtures/`), `.gitignore` covering `.wrangler`, `node_modules`, `.local-r2`, `.env*`, and verify `git status` shows no generated files
- [x] 1.3 Add `catalog/genres.json` with the kit genre ids plus Russian and English names and order, and verify a test compares the ids with the pinned kit vocabulary

## 2. Fixture book

- [x] 2.1 Create `fixtures/library/moon-lantern/` (project.json with catalog fields, cover, three scenes with raster images, edition built by the pinned kit's `build_edition.py --external-assets`) plus private working material (story.md, scene attempts, references, studio comments, renders) and verify the pinned kit's `audit_project.py --require-catalog` passes

## 3. Publish

- [x] 3.1 Implement manifest/edition readiness checks that report all problems together, with unit tests for the publishing and catalog scenarios (ready fixture, multiple problems, null scene image, path escape, unknown genre, malformed age)
- [x] 3.2 Implement the pinned kit audit (`publish/kit.lock.json`) with tests for commit mismatch and audit failure
- [x] 3.3 Implement packaging (allow-list, public edition.json filtering, content-addressed keys, cache headers, deterministic source archive) with tests that no private file reaches the public plan and that unchanged content yields identical keys
- [x] 3.4 Implement stores (`DirStore`, `R2Store` from environment variables) and upload order with skip-existing, with tests for idempotent republish, edition switch, failure before the record, and missing credentials
- [x] 3.5 Implement full index rebuild with re-list settling, with tests for stale entry removal and a record added during rebuild
- [x] 3.6 Implement CLI (`check`, `publish`, `rebuild-index`, `--dry-run`, `--store-dir`) and document it in `publish/README.md`; verify by publishing the fixture to a temp directory with the real kit audit

## 4. Site

- [x] 4.1 Scaffold Astro with the Cloudflare adapter and `wrangler.jsonc` (R2 binding `BOOKS` to `libra-books`, `MEDIA_BASE_URL`, custom domain `libra.zifter.dev`, no binding to `libra-sources`) and verify `npm run build` succeeds
- [x] 4.2 Implement the catalog data layer (read index/book/edition from the binding, media URLs) with unit tests for grouping by genre order and missing index
- [x] 4.3 Implement home page, book page and 404 with meta/OG/canonical tags and cache headers; verify against the storefront and delivery scenarios with integration tests on the built Worker
- [x] 4.4 Implement the reader page (TOC, anchors, images with width/height/alt/lazy, phone layout, escaped text) and verify reader scenarios with integration tests
- [x] 4.5 Implement `robots.txt`, `sitemap.xml` and the non-production `noindex` header, verified by integration tests
- [x] 4.6 Add local development flow (`seed:local`, dev media route) documented in `site/README.md`; verify the fixture renders locally end to end

## 5. Infrastructure and CI

- [x] 5.1 Create R2 buckets `libra-books` (custom domain `libra-media.zifter.dev`) and `libra-sources` (public access disabled) with wrangler and verify with `wrangler r2 bucket info`
- [x] 5.2 Deploy the Worker to `libra.zifter.dev` and verify `/`, `/robots.txt` and `/sitemap.xml` respond on the domain
- [x] 5.3 Add GitHub Actions CI running publish tests, site tests and `openspec validate --strict`, and verify it passes on the PR
- [x] 5.4 Document owner steps (bucket-scoped R2 API token, env variables, kit checkout, publishing a real book) in the root README

## 6. Integration

6.1 (publish the fixture to production R2 through the S3 API) moved to change `add-keychain-credentials` task 2.1: it needs an owner-created R2 token. The live pages, media domain and 404 for private files were verified with the fixture uploaded by Wrangler.
- [x] 6.2 Run `openspec validate --strict add-walking-skeleton` and verify it passes

## Workflow follow-up

- After the PR merges: archive the change (`openspec archive add-walking-skeleton`) so specs land in `openspec/specs/`.
- Publish the first real book once one has an external-assets edition and catalog fields.
