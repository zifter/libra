# Design

## What belongs to a book

Every public object of a book is written under `books/<id>/`: the record
`books/<id>/book.json`, editions `books/<id>/editions/<edition-id>/...` and
covers `books/<id>/covers/<hash>.<ext>`. Content-addressed keys are hashed per
book and never shared between books, so the prefix `books/<id>/` (with the
trailing slash, so `moon` never matches `moon-lantern`) is exactly the set to
delete. The private archive lives at `books/<id>/<hash>.tar.gz` in
`libra-sources`.

## Order

1. Delete `books/<id>/book.json` first. The book page reads the record at
   request time, so it returns 404 from this moment.
2. Rebuild `catalog/index.json` from the listing (the existing full rebuild;
   the record is gone, so the book drops out of the home page and sitemap).
3. Delete the remaining objects under `books/<id>/` (editions, images,
   covers). Nothing the site still links to points at them any more.
4. With `--purge-sources` only: delete `books/<id>/` in `libra-sources`.

A failure at any step leaves the catalog consistent (no indexed book without a
record) and running the command again finishes the job: every step is
"delete what is listed", so a repeat run is a no-op apart from the index
rebuild.

## Site

The site has no static catalog: `/`, `/books/<id>`, `/books/<id>/read` and
`/sitemap.xml` read the index or the record from R2 on each request and send
`Cache-Control: public, max-age=60`; `book.json` and the index are stored with
`max-age=60`. A removed book therefore disappears within about a minute without
a redeploy. Images were stored as immutable and may stay in Cloudflare's edge
cache until it evicts them; nothing links to them after unpublishing.

## Workflow

The existing `Publish book` workflow gains `command: unpublish` with inputs
`book_id` and `purge_sources`. The job already runs in the `production`
environment (deployable only from `main`); the unpublish step additionally
refuses to run unless `github.ref` is `refs/heads/main`. The book id is
validated against the id pattern in the shell step and again by the command.
