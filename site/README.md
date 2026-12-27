# Libra site

Astro (server output) on Cloudflare Workers with `@astrojs/cloudflare` 15.
The Worker is configured in `cloudflare.config.ts` and deployed with the `cf`
CLI; Wrangler is only used by `scripts/seed-local.mjs` to copy objects into R2. Pages read `catalog/index.json`, `books/<id>/book.json` and
`edition.json` from R2 (`BOOKS` binding) on each request and link images on
`MEDIA_BASE_URL` (`https://libra-media.zifter.dev`).

| Route | |
| --- | --- |
| `/` | Books grouped by genre, one card per book (title in the visitor's language) |
| `/books/<id>` | Book page in the primary language |
| `/books/<id>?lang=<tag>` | Book page in another language of the book |
| `/books/<id>/read` | Reader (`#<scene-id>` anchors); `?lang=<tag>` as above |
| `/offline` | Shown without a connection for pages that are not stored; lists stored books |
| `/robots.txt`, `/sitemap.xml` | Indexing; any host other than `libra.zifter.dev` gets `noindex` |
| `/dev-media/<key>` | Local development only (`DEV_MEDIA=1`) |

A book with several languages (`languages` in `book.json`) gets a language
switcher, `hreflang` alternates and a canonical per language. A bare book or
reader URL redirects (302, `Vary: Accept-Language`) to `?lang=<tag>` when the
visitor's `Accept-Language` prefers another language of the book; an unknown
`lang` redirects to the bare URL. Records without `languages` are shown as
single-language books.

## Local development

```sh
npm ci
# publish the fixture into a local store, then copy it into the local R2
(cd ../publish && uv run libra-publish --kit-dir "$LIBRA_KIT_DIR" --store-dir ../site/.local-r2 publish ../fixtures/library/moon-lantern)
npm run seed:local -- .local-r2
npm run dev       # astro dev: images served from the local bucket at /dev-media
npm run preview   # production build in workerd: images link libra-media.zifter.dev
```

`cloudflare.config.ts` switches `MEDIA_BASE_URL` to `/dev-media` and
`DEV_MEDIA` to `1` only in the `development` mode of `astro dev`. Local state
lives in `.cloudflare/state` (`LIBRA_PERSIST_TO` overrides it). Types for
`env` are generated into `.cloudflare/types` by `npm run check` and by builds.

## Tests

- `npm test` — unit tests (catalog shaping, URLs, robots, sitemap).
- `npm run test:integration` — builds the Worker, seeds a throwaway local R2
  from `.local-r2` (or `LIBRA_TEST_STORE`) plus an XSS probe book, serves
  the build with `astro preview` (workerd) and checks pages, headers and metadata.
- `npm run test:browser` — the same build in the installed Google Chrome with a
  phone profile: installability, offline reading, updates, saving a book. Run
  it after, not alongside, the integration tests: both start `astro preview`.
- `npm run check` — types.

## Installable app and offline reading

`public/manifest.webmanifest` and the tags in `Base.astro` make the site
installable. The icon is drawn in `icons/icon.svg`; after changing it run
`node scripts/icons.mjs` and commit `public/icons/`.

`src/sw/` is the service worker, bundled to `/sw.js` by
`scripts/service-worker.mjs` during `astro build` (`astro dev` has none):

- Pages come from the network first, and from the device when the network
  fails, answers 5xx or takes longer than 4 seconds.
- Opening a reader stores its text, all illustrations and the book page in
  that language (with the browser's data saver on: only illustrations shown).
- A new edition replaces the stored one when its illustrations have arrived.
  A 404 deletes the stored book.
- Illustrations are downloaded with CORS and stored only when the download
  succeeded. This needs the CORS policy of `libra-books`
  ([publish/README.md](../publish/README.md#cors-policy-of-libra-books));
  without it pictures show online but are not stored.
- The 10 most recently opened books are kept, fewer above 240 illustrations;
  files no stored page uses are deleted (`src/sw/policy.ts`).
- Every changed build has a new version that takes over at once and does not
  reload open pages.

`src/client/pwa.ts` is the only page script. Keep it one module without
shared chunks: the worker stores the files a page names, not their imports.
The media domain is written in `src/sw/policy.ts` and in the `/sw.js` policy
in `public/_headers`; a test compares both with `cloudflare.config.ts`.

## Security headers

`src/middleware.ts` adds a Content-Security-Policy (no inline script or style;
images from the site and the `MEDIA_BASE_URL` origin), `X-Content-Type-Options`,
`Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy` and, over HTTPS,
`Strict-Transport-Security` to every Worker response. Static assets get the
same from `public/_headers`. Stylesheets are emitted as files
(`build.inlineStylesheets: "never"`) so the CSP can stay strict; adding an
inline `<script>` or `style=""` will be blocked by the browser.

## Deploy

`npm run deploy` (`astro build && cf deploy --prebuilt`) with `cf` logged in to
the account (`cf auth login`). The account ID is deliberately not in
`cloudflare.config.ts`; set
`CLOUDFLARE_ACCOUNT_ID` in the environment if the login has several accounts.
The *Deploy site* workflow takes `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID` from GitHub Secrets of the `production` environment.
