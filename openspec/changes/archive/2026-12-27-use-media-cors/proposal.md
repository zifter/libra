# Proposal

## Why

The service worker stores illustrations from `libra-media.zifter.dev`. That
domain sent no CORS headers, so the worker got opaque responses: it could not
see a failed download and might store an error as an illustration, and could
call a book saved when a picture was missing. The page had to report pictures
that did not display.

## What Changes

- **Bucket rule**: `libra-books` allows `GET` and `HEAD` from
  `https://libra.zifter.dev` only. The rule is recorded in
  `publish/r2-cors.json`. It is bucket configuration and was set on
  2026-12-27 with the Cloudflare CLI; the bucket had no CORS policy before.
- The worker downloads illustrations with CORS and stores only successful
  ones. A book is reported as saved only when every illustration has arrived.
- Opaque copies stored by the first version stay readable and are downloaded
  again the next time the book is opened online.
- The page's broken-picture report and its worker message are removed.

Out of scope: a size limit in bytes instead of a number of illustrations
(possible now that sizes are visible), and CORS on `libra-sources`.

## External dependencies

- Cloudflare: the CORS rule on `libra-books`, needed before this change is
  deployed (done, see above).

## Capabilities

### Modified Capabilities

- `delivery`: the media domain allows the site to read images across origins.
- `offline-reading`: failed downloads are never stored.
