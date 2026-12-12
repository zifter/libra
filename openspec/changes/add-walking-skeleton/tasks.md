# Tasks

## 1. Project setup

- [ ] 1.1 Initialise OpenSpec with project context in `openspec/config.yaml` and verify `openspec validate --strict add-walking-skeleton` runs
- [ ] 1.2 Add repository layout (`site/`, `publish/`, `catalog/`, `fixtures/`), `.gitignore` covering `.wrangler`, `node_modules`, `.local-r2`, `.env*`, and verify `git status` shows no generated files
- [ ] 1.3 Add `catalog/genres.json` with the closed genre dictionary (key, Russian and English names, order) and verify it parses as JSON

## 2. Fixture book

- [ ] 2.1 Create `fixtures/library/moon-lantern/` following the agreed kit contract (project.json with catalog fields, cover, external-assets edition with three scenes and real raster images) plus private working material (story.md, manuscript, scene attempts, references, studio comments) and verify each edition image's width/height match the file

## 3. Publish

- [ ] 3.1 Implement manifest/edition readiness checks that report all problems together, with unit tests for the publishing and catalog scenarios (ready fixture, multiple problems, null scene image, path escape, unknown genre, malformed age)
- [ ] 3.2 Implement the pinned kit audit (`publish/kit.lock.json`) with tests for commit mismatch and audit failure
- [ ] 3.3 Implement packaging (allow-list, public edition.json filtering, content-addressed keys, cache headers, deterministic source archive) with tests that no private file reaches the public plan and that unchanged content yields identical keys
- [ ] 3.4 Implement stores (`DirStore`, `R2Store` from environment variables) and upload order with skip-existing, with tests for idempotent republish, edition switch, failure before the record, and missing credentials
- [ ] 3.5 Implement full index rebuild with re-list settling, with tests for stale entry removal and a record added during rebuild
- [ ] 3.6 Implement CLI (`check`, `publish`, `rebuild-index`, `--dry-run`, `--store-dir`) and document it in `publish/README.md`; verify by publishing the fixture to a temp directory with the real kit audit

## 4. Site

- [ ] 4.1 Scaffold Astro with the Cloudflare adapter and `wrangler.jsonc` (R2 binding `BOOKS` to `libra-books`, `MEDIA_BASE_URL`, custom domain `libra.zifter.dev`, no binding to `libra-sources`) and verify `npm run build` succeeds
- [ ] 4.2 Implement the catalog data layer (read index/book/edition from the binding, media URLs) with unit tests for grouping by genre order and missing index
- [ ] 4.3 Implement home page, book page and 404 with meta/OG/canonical tags and cache headers; verify against the storefront and delivery scenarios with integration tests on the built Worker
- [ ] 4.4 Implement the reader page (TOC, anchors, images with width/height/alt/lazy, phone layout, escaped text) and verify reader scenarios with integration tests
- [ ] 4.5 Implement `robots.txt`, `sitemap.xml` and the non-production `noindex` header, verified by integration tests
- [ ] 4.6 Add local development flow (`seed:local`, dev media route) documented in `site/README.md`; verify the fixture renders locally end to end

## 5. Infrastructure and CI

- [ ] 5.1 Create R2 buckets `libra-books` (custom domain `libra-media.zifter.dev`) and `libra-sources` (public access disabled) with wrangler and verify with `wrangler r2 bucket info`
- [ ] 5.2 Deploy the Worker to `libra.zifter.dev` and verify `/`, `/robots.txt` and `/sitemap.xml` respond on the domain
- [ ] 5.3 Add GitHub Actions CI running publish tests, site tests and `openspec validate --strict`, and verify it passes on the PR
- [ ] 5.4 Document owner steps (bucket-scoped R2 API token, env variables, kit checkout, publishing a real book) in the root README

## 6. Integration

- [ ] 6.1 Publish the fixture to production R2 and verify home, book, reader pages and media on the live domains, and that no private file is reachable on `libra-media.zifter.dev`
- [ ] 6.2 Run `openspec validate --strict add-walking-skeleton` and verify it passes

## Workflow follow-up

- After the PR merges: archive the change (`openspec archive add-walking-skeleton`) so specs land in `openspec/specs/`.
- When kit `add-catalog-metadata` merges: move `publish/kit.lock.json` to that commit with `--require-catalog`.
- When kit `add-external-assets-edition` merges: build a real edition and check it against the fixture contract, then publish a real book.
