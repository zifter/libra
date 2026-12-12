# libra-publish

Checks a storybook-kit book folder and publishes it to Libra.

```sh
uv run libra-publish [--kit-dir DIR] [--store-dir DIR] check <book>
uv run libra-publish [--kit-dir DIR] [--store-dir DIR] publish <book> [--dry-run]
uv run libra-publish [--store-dir DIR] rebuild-index
```

- `check` — storefront readiness (manifest, catalog fields, genre from
  `catalog/genres.json`, cover, external-assets edition with every scene image)
  plus `audit_project.py` from the kit commit pinned in `kit.lock.json`.
  Every problem is listed at once.
- `publish` — `check`, then in order: full-folder archive to `libra-sources`,
  edition images and `edition.json`, cover, `books/<id>/book.json`, and a full
  rebuild of `catalog/index.json` from the listing. Content-addressed keys make
  a repeated publish upload nothing new. `--dry-run` prints the keys only.
- `rebuild-index` — rebuild `catalog/index.json` (safe to run any time).
- `--store-dir DIR` writes `DIR/libra-books` and `DIR/libra-sources` on disk
  instead of R2 (tests, local development).

Environment: `LIBRA_R2_ENDPOINT`, `LIBRA_R2_ACCESS_KEY_ID`,
`LIBRA_R2_SECRET_ACCESS_KEY` (R2 S3 API token limited to the two buckets),
`LIBRA_KIT_DIR`; optional `LIBRA_BOOKS_BUCKET` / `LIBRA_SOURCES_BUCKET` for a
test environment.

Updating the kit pin: change `commit` (and `audit_args`) in `kit.lock.json`,
then run the tests with `LIBRA_KIT_DIR` pointing at that commit; they check the
fixture against the real audit and the genre ids against the kit vocabulary.

Tests: `uv run python -m unittest discover -s tests -t .`
