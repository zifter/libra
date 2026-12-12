# Tasks

## 1. Kit and fixture

- [x] 1.1 Pin storybook-kit `38f302f` in `publish/kit.lock.json`
- [x] 1.2 Add an English translation to the `moon-lantern` fixture and rebuild its edition with the pinned kit; the kit audit with `--require-catalog` passes

## 2. Publish

- [x] 2.1 Readiness check reads `translations` (tag, title, summary, edition, scene IDs and byte-identical images) and reports every problem; tests
- [x] 2.2 Package one edition folder with an edition document per language and shared images; `book.json` gains `languages`; public edition documents gain `language`; tests for keys, ids, record and allow-list
- [x] 2.3 Publish, dry run and index with a multilingual book; tests for idempotent republish and a changed translation; README

## 3. Site

- [x] 3.1 Catalog helpers: languages of a record (legacy fallback), Accept-Language negotiation, language URLs; unit tests
- [x] 3.2 Home page: one card per book in the visitor's language with language codes; `Vary: Accept-Language`
- [x] 3.3 Book page and reader: `?lang`, negotiation redirect, unknown `lang` redirect, switcher, `lang` attributes, canonical and hreflang alternates
- [x] 3.4 Sitemap lists every language; unit and integration tests (fixture in two languages, legacy probe record)

## 4. Verification

- [x] 4.1 `uv run python -m unittest` in `publish/` with the pinned kit, `npm test`, `npm run check` and `npm run test:integration` in `site/`
- [x] 4.2 `npx @fission-ai/openspec@2.4.0 validate --all --strict`; archive the change in the same PR
