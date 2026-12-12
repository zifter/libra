# Tasks

## 1. Publish command

- [x] 1.1 Add `delete` to `DirStore` and `R2Store` (batched `DeleteObjects` on R2, errors reported per key)
- [x] 1.2 Add `unpublish.py`: id check, delete record, rebuild index, delete remaining `books/<id>/` objects, optional source purge, dry run
- [x] 1.3 Add the `unpublish <book-id> [--dry-run] [--purge-sources]` subcommand
- [x] 1.4 Tests with the local store: removal of one book among two (prefix `moon` vs `moon-lantern`), absent book, repeat run, invalid id, sources kept by default and purged on request, dry run changes nothing, record deleted before other objects

## 2. Workflow and docs

- [x] 2.1 Add `unpublish` to `.github/workflows/publish.yml` (inputs `book_id`, `purge_sources`; main-only guard; id validated; inputs via environment)
- [x] 2.2 Document `unpublish` in `publish/README.md`
- [x] 2.3 Add a site test that a book missing from the index and without a record is not listed and its page is 404

## 3. Verification

- [x] 3.1 Run publish and site tests
- [x] 3.2 Run `openspec validate --all --strict` and verify it passes

## Workflow follow-up

- After merge, run `Publish book` with `unpublish`, `book_id=moon-lantern`, `dry_run=false`, `purge_sources=false` on `main`; verify the home page no longer shows the book and `https://libra-media.zifter.dev/books/moon-lantern/book.json` returns 404.
