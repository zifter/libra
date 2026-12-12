# Libra site

Astro (server output) on Cloudflare Workers with `@astrojs/cloudflare` 14
(Wrangler config). Pages read `catalog/index.json`, `books/<id>/book.json` and
`edition.json` from R2 (`BOOKS` binding) on each request and link images on
`MEDIA_BASE_URL` (`https://libra-media.zifter.dev`).

| Route | |
| --- | --- |
| `/` | Books grouped by genre, one card per book (title in the visitor's language) |
| `/books/<id>` | Book page in the primary language |
| `/books/<id>?lang=<tag>` | Book page in another language of the book |
| `/books/<id>/read` | Reader (`#<scene-id>` anchors); `?lang=<tag>` as above |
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
# publish the fixture into a local store, then copy it into Wrangler's local R2
(cd ../publish && uv run libra-publish --kit-dir "$LIBRA_KIT_DIR" --store-dir ../site/.local-r2 publish ../fixtures/library/moon-lantern)
npm run seed:local -- .local-r2 --persist-to .wrangler/state
npm run build
npx wrangler dev -c dist/server/wrangler.json --persist-to .wrangler/state \
  --local-upstream localhost:8787 --var MEDIA_BASE_URL:/dev-media --var DEV_MEDIA:1
```

## Tests

- `npm test` — unit tests (catalog shaping, URLs, robots, sitemap).
- `npm run test:integration` — builds the Worker, seeds a throwaway local R2
  from `.local-r2` (or `LIBRA_TEST_STORE`) plus an XSS probe book, runs
  `wrangler dev` and checks pages, headers and metadata.
- `npm run check` — types.

## Security headers

`src/middleware.ts` adds a Content-Security-Policy (no inline script or style;
images from the site and the `MEDIA_BASE_URL` origin), `X-Content-Type-Options`,
`Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy` and, over HTTPS,
`Strict-Transport-Security` to every Worker response. Static assets get the
same from `public/_headers`. Stylesheets are emitted as files
(`build.inlineStylesheets: "never"`) so the CSP can stay strict; adding an
inline `<script>` or `style=""` will be blocked by the browser.

## Deploy

`npm run deploy` with Wrangler logged in to the account (`wrangler login`).
The account ID is deliberately not in `wrangler.jsonc`; set
`CLOUDFLARE_ACCOUNT_ID` in the environment if the login has several accounts.
The *Deploy site* workflow takes `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID` from GitHub Secrets of the `production` environment.
