# Proposal

## Why

Parents read Libra books to children at bedtime on a phone or tablet, often
in a bedroom or on a trip with a weak connection or none. Today the site is
an ordinary web page: it cannot be installed, has no home-screen icon on iOS,
and shows the browser's error page when the connection drops, even for a book
that was open a minute ago.

## What Changes

- **Installable app**: a web app manifest (`/manifest.webmanifest`), an
  original icon (open book under a crescent moon, in the site's purple and
  cream) as 192/512 PNG, maskable 512 PNG and a 180 px `apple-touch-icon`,
  iOS meta tags and `theme-color` for the light and dark theme.
- **Service worker** (`/sw.js`): an offline page, network-first pages, and
  offline copies of opened books: opening a reader stores that language's
  reader and book page and all illustrations of the edition. At most 10 books
  and 240 illustrations are kept; older books are removed first.
- **"Сохранить на устройство"** on the book page stores a book without opening it
  and reports progress and the saved state.
- **Updates**: each build has its own worker version, which takes over at once
  (`skipWaiting` + `clients.claim`); nothing reloads under the reader.
- Book and reader responses name their language in `Content-Language`, which
  the worker uses to find the right offline copy.
- A real-browser test (Chrome) of installability, offline reading in Russian
  and English, a new edition, a new deploy and an unpublished book, run in CI.

Out of scope: push notifications, background sync, an install button of our
own (browsers offer installation themselves), managing or deleting single
saved books, smaller image variants for phones (a later change to publishing),
and store listings.

## External dependencies

- None required. The media domain `libra-media.zifter.dev` sends no CORS
  headers, so illustrations are stored as opaque responses; `design.md`
  describes an optional CORS rule for the bucket that the owner may add later.
- No storybook-kit change.

## Capabilities

### New Capabilities

- `installable-app`: manifest, icons, iOS metadata, and how a new deploy
  reaches installed copies.
- `offline-reading`: what is readable without a connection, freshness of
  catalog and editions, storage limits, saving a book on request.

### Modified Capabilities

None.
