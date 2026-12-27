# Design

## What the browser actually loads

Pages are rendered by the Worker from R2. The browser never requests
`edition.json`: the reader's HTML *is* the edition's text, and its `<img>`
URLs contain the edition's content hash
(`books/<id>/editions/<hash>/images/…`, `Cache-Control: immutable`). So the
offline copy of an edition is the reader's HTML plus the images it references,
and the hash in the URLs makes image caching safe.

## Caching

| Request | Strategy | Cache |
| --- | --- | --- |
| `/`, `/books/<id>`, `/books/<id>/read` | Network first; the stored copy when offline, on a 5xx, or after 4 s without an answer (the network answer still refreshes the copy) | `libra-pages-v1` |
| Images on `libra-media.zifter.dev` | Cache first (content-hashed URLs) | `libra-images-v1` |
| `/_astro/*` | Cache first (hashed) | `libra-assets-v1` |
| `/offline`, icons, manifest | Precached on install | `libra-shell-<version>` |
| Everything else (robots, sitemap, other origins, non-GET) | Not handled | – |

**Opening a reader stores the whole edition**, not only the illustrations
scrolled into view: they load lazily, and a book with half its pictures is not
readable at bedtime. Published editions are 5–39 MB. With the browser's data
saver on, only the illustrations actually shown are stored; the explicit save
button always stores everything. The book page in the same language is stored
too, so "О книге" and the home page's links lead somewhere.

**Never a stale edition**: online, the reader always comes from the network.
The stored copy is replaced by the new edition once the new illustrations have
arrived; if the connection drops halfway, the complete old copy stays until
the next time the book is opened. A 404 for a book removes its copies, so
an unpublished book disappears.

**Languages**: copies are keyed by path and language (from
`Content-Language`), not by the URL as typed. `/read` and `/read?lang=ru` of a
Russian-first book are one copy. A bare URL offline shows the most recently
opened language; `?lang=en` never silently shows Russian, it shows the offline
page with the list of saved books.

**Limits and cleanup**: after each stored page the worker keeps the 10 most
recently opened books, and fewer if they reference more than 240 images
(about 150 MB with typical images). Then it deletes every image and asset
that no stored page references, which also removes images of replaced
editions and stylesheets of old deploys. The count is used, not bytes,
because sizes of opaque responses are hidden. If the browser reports that
storage is full, the oldest book is dropped and the download retried.

All writes to the caches of pages go through one queue in the worker, so cleanup cannot
run between storing a book's images and its page.

## Cross-origin images

`libra-media.zifter.dev` sends `Cache-Control: public, max-age=31536000,
immutable` but no `Access-Control-Allow-Origin`. The worker therefore fetches
with `no-cors` and stores opaque responses, which `<img>` shows normally.
Costs: the status is hidden, so a failed download could be stored as if it
were an image; and Chrome counts each opaque response as several megabytes of
quota (quota is a large share of the disk, so 240 images fit). For the first,
the page reports an image that fails to display and the worker deletes that
entry, so the next view downloads it again.

Adding a CORS rule (`GET` from `https://libra.zifter.dev`) to `libra-books`
would allow `cors` requests with visible status and size. That is an owner's
change to a production bucket and is not needed for this to work, so it is
left as a possible follow-up. Proxying images through the site Worker was
rejected: the media domain exists to avoid that.

## Updates: take over at once

`install` calls `skipWaiting()`, `activate` deletes old shells and calls
`clients.claim()`. An update prompt protects apps whose running code would
break when the worker changes under them. Libra has no such code: every
navigation is a full page from the network, assets have hashed names, and the
page script only talks to the worker through a few messages. So a prompt would
only add a question at bedtime. The page is not reloaded on takeover, which
keeps the reading position.

The browser checks `/sw.js` on navigation, bypassing the HTTP cache
(`updateViaCache: "none"`). The build puts a hash of the site's sources in the
file, so every changed deploy installs a new worker and a fresh offline page.

## Building and security

An Astro integration bundles `src/sw/sw.ts` with esbuild into the static
assets at the end of the build, so the output of `astro build` stays complete
for `cf deploy --prebuilt`. `astro dev` has no worker.

A worker's own requests obey the CSP of *its script's* response. Static assets
get `default-src 'none'`, which would block every fetch, so `_headers` gives
`/sw.js` its own policy: `connect-src` for the site and the media domain, and
nothing else. The pages' CSP is unchanged; Vite's script inlining is turned
off because the CSP forbids inline scripts.

## Verification

The browser tests drive Chrome (`playwright-core` with the installed Chrome,
present on GitHub's Ubuntu runners) against the built Worker. The fixture's
images are answered by the test in place of the media domain. Lighthouse
removed its PWA category in version 12, so installability is checked with
Chrome's own `Page.getInstallabilityErrors`.
