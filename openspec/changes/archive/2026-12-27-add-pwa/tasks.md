# Tasks

## 1. Installable app

- [x] 1.1 Draw the icon (`site/icons/*.svg`), render the PNG sizes with `scripts/icons.mjs`
- [x] 1.2 Add the manifest, `apple-touch-icon`, iOS meta tags and `theme-color`

## 2. Service worker

- [x] 2.1 Page keys, HTML references and storage limits as pure functions with unit tests
- [x] 2.2 Offline library (store, find, replace, remove, clean up) with unit tests on a fake cache
- [x] 2.3 Worker events, versioned shell, immediate takeover; bundle it in the Astro build
- [x] 2.4 `/offline` page with the list of stored books; `Content-Language` on book and reader pages
- [x] 2.5 CSP for `/sw.js`; no inlined scripts

## 3. Pages

- [x] 3.1 Register the worker, report a first visit and broken images
- [x] 3.2 Save action on the book page

## 4. Verification

- [x] 4.1 Integration tests: manifest, icons, head tags, worker headers, offline page
- [x] 4.2 Chrome tests with a phone profile: installability, offline reading in Russian and English, new edition, new deploy, unpublished book, save action
- [x] 4.3 Try the build against the published catalog and media domain
- [x] 4.4 Document in `site/README.md` and the root README
- [x] 4.5 Run `openspec validate --all --strict`
