# Proposal

## Why

Libra can put a book on the site but cannot take one off. The test book
`moon-lantern` (the repository fixture) was published to production to verify
the pipeline and should not stay in the public catalog. Removing objects by
hand in the Cloudflare dashboard is error-prone: a missed `book.json` keeps the
book page alive, and a stale index keeps it on the home page.

## What Changes

- `libra-publish unpublish <book-id>`: deletes every object under
  `books/<id>/` in `libra-books` (the record, every edition with its images,
  every cover), then rebuilds `catalog/index.json` from the listing.
  `--dry-run` lists what would be deleted and writes nothing. The private
  archive in `libra-sources` is kept unless `--purge-sources` is given.
  Unpublishing a book that is not published succeeds and still rebuilds the
  index. Works against R2 and against `--store-dir`.
- `Publish book` workflow: new `unpublish` command with a `book_id` input and
  a `purge_sources` input (default off), runnable only from `main` in the
  `production` environment; dry run stays the default.
- After merge: unpublish `moon-lantern` from production (sources kept). The
  fixture folder stays in the repository for tests.

Out of scope: purging Cloudflare's edge cache for immutable images already
served from `libra-media.zifter.dev` (needs a zone-scoped API token; not
requested); unpublishing a single edition while keeping the book (a later
change if editions need retiring).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `publishing`: adds the unpublish command and its workflow.
- `storefront`: the request-time catalog requirement gains a scenario for a
  book that is taken off the site.

## Impact

- `publish/src/libra_publish/` (`stores.py`, new `unpublish.py`, `cli.py`),
  tests, `publish/README.md`.
- `.github/workflows/publish.yml`.
- External dependencies: the existing R2 token must allow object deletes
  (R2 "Object Read & Write" does). No storybook-kit change.
