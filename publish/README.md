# libra-publish

Checks a storybook-kit book folder and publishes it to Libra.

```sh
uv run libra-publish [--kit-dir DIR] [--store-dir DIR] check <book>
uv run libra-publish [--kit-dir DIR] [--store-dir DIR] publish <book> [--dry-run]
uv run libra-publish [--store-dir DIR] rebuild-index
uv run libra-publish [--store-dir DIR] unpublish <book-id> [--dry-run] [--purge-sources]
```

- `check` — storefront readiness (manifest, catalog fields, genre from
  `catalog/genres.json`, cover, external-assets edition with every scene image)
  plus `audit_project.py` from the kit commit pinned in `kit.lock.json`.
  Every problem is listed at once.
- `publish` — `check`, then in order: full-folder archive to `libra-sources`,
  edition images and `edition.json`, cover, `books/<id>/book.json`, and a full
  rebuild of `catalog/index.json` from the listing. Content-addressed keys make
  a repeated publish upload nothing new. `--dry-run` prints the keys only.
- A book with `translations` in `project.json` (storybook-kit) is checked and
  published in every language under one book id: each translation needs a
  `title`, `summary` and `edition` (`edition.<lang>.json` of the same
  external-assets build) whose scenes and images are the primary ones. The
  edition folder holds `edition.json`, `edition.<lang>.json` and the shared
  `images/`; `book.json` keeps the primary language at the top level and lists
  every language in `languages` (`language`, `title`, `summary`, `edition`).
- `rebuild-index` — rebuild `catalog/index.json` (safe to run any time).
- `unpublish` — take a book off the site: delete `books/<id>/book.json`,
  rebuild the index, then delete everything else under `books/<id>/` in
  `libra-books` (editions, images, covers). The archive in `libra-sources` is
  kept unless `--purge-sources` is given. `--dry-run` lists the keys and
  changes nothing. Safe to repeat and safe for a book that is not published.
  The site reads the catalog per request, so the book disappears within the
  60-second cache without a redeploy. From GitHub: run the *Publish book*
  workflow on `main` with `command: unpublish`, `book_id`, and `dry_run` off.
- `--store-dir DIR` writes `DIR/libra-books` and `DIR/libra-sources` on disk
  instead of R2 (tests, local development).

Environment: `LIBRA_R2_ENDPOINT`, `LIBRA_R2_ACCESS_KEY_ID`,
`LIBRA_R2_SECRET_ACCESS_KEY` (R2 S3 API token limited to the two buckets),
`LIBRA_KIT_DIR`; optional `LIBRA_BOOKS_BUCKET` / `LIBRA_SOURCES_BUCKET` for a
test environment.

## Credentials

`libra-publish` itself reads the three `LIBRA_R2_*` variables only. On the
owner's Mac they live in the login Keychain under the service `libra-r2`, and
`bin/libra-publish-keychain` loads them into its own environment and runs
`libra-publish` with the same arguments (variables already set win):

```sh
# once; each command prompts for the value, nothing lands in shell history
security add-generic-password -U -s libra-r2 -a endpoint -w          # https://<account-id>.r2.cloudflarestorage.com
security add-generic-password -U -s libra-r2 -a access-key-id -w     # R2 token Access Key ID
security add-generic-password -U -s libra-r2 -a secret-access-key -w # R2 token Secret Access Key

publish/bin/libra-publish-keychain --kit-dir ~/proj/storybook-kit publish library/<id>
```

The token is an R2 *Account API token* with **Object Read & Write** limited to
`libra-books` and `libra-sources` (Cloudflare dashboard → R2 → Manage API
tokens). To rotate it, create a new token, overwrite the two Keychain items
with `-U`, publish once to verify, then revoke the old token.

Updating the kit pin: change `commit` (and `audit_args`) in `kit.lock.json`,
then run the tests with `LIBRA_KIT_DIR` pointing at that commit; they check the
fixture against the real audit and the genre ids against the kit vocabulary.

Tests: `uv run python -m unittest discover -s tests -t .`
