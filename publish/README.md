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
  plus the kit's release check `audit_project.py --release --quiet` from the kit
  release pinned in `kit.lock.json` (one line per audit problem; `-v` also
  prints the audit summary on success). Every problem is listed at once.
  `--release` (kit v0.12.0) includes `--require-catalog`,
  `--require-approval`, `--require-emotions` and `--require-review`: current
  approvals, scene emotions, a passing fresh-eyes review record
  (`renders/<job>/attempts/vNN.review.json`, by another session than the
  generator's) for every selected scene image, illustrations that match their
  receipts, and editions built from the approved words. See *What a book needs
  to be published* below.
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

## What a book needs to be published

The pinned audit is the kit's release check (`audit_args`: `--release`), the
same one `build_edition.py --release` runs (kit
`story-workflow/references/release.md`). A book that fails it is refused
before anything is uploaded. Since kit v0.12.0 that means, besides the catalog
fields:

- **Review records.** Every scene image selected in the render inventory
  (`artifacts.render_inventory`) has a fresh-eyes review record next to its
  receipt, `renders/<job>/attempts/vNN.review.json`, for its exact bytes,
  written by another agent session than the receipt's `generator_session`
  (`review_record.py start`, describe faces and hands, `compare`, give every
  check a verdict). No character may show the same observed face across
  scenes; hands with a wrong finger count or a mirrored copy fail. Check with
  `review_record.py check <book> --quiet`.
- **Emotions.** Every character the register (`artifacts.characters`) shows in
  a scene has an `Emotion: <name> — <emotion>; <body language>` line in Must
  show and a Must not show bullet ruling out the default turnaround face.
- **Approvals.** Every language is approved and unchanged
  (`approval.py record`), with a current passing check (a supplied primary text
  is exempt; a translation needs `story_check.py translation --write` with its
  bilingual review).
- **Assets and editions.** Each selected image is its receipt's succeeded
  result (SHA-256), and each `edition.json` records the words it was built
  from (`source`); rebuild with `build_edition.py --release --external-assets`.

The fixture `fixtures/library/moon-lantern` is a complete example (synthetic
receipts and review records). Pillow, which kit v0.11.0 added for Studio
previews, is not needed to publish: the audit uses the standard library only.

Books published before the v0.12.0 pin (for example *The Ugly Duckling* and
*yarik-troll-trail*) stay on the site. The audit runs only when a book is
checked or published; the site deploy, `rebuild-index` and the kit update
workflow never re-audit or remove published books, and `unpublish` runs only
by hand. Republishing such a book needs its review records first.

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

## CORS policy of libra-books

The site's service worker reads illustrations across origins to store them
for offline reading. `r2-cors.json` is the policy of the bucket: `GET` and
`HEAD` from `https://libra.zifter.dev` only. The publishing token cannot
change bucket settings; use the Cloudflare CLI login that deploys the site.
`set` replaces the whole policy, so compare it with the file first:

```sh
cd site
npx wrangler r2 bucket cors list libra-books
npx wrangler r2 bucket cors set libra-books --file ../publish/r2-cors.json
curl -sI -H 'Origin: https://libra.zifter.dev' https://libra-media.zifter.dev/catalog/index.json | grep -i access-control-allow-origin
```

The last command prints the site's origin, and nothing for any other `Origin`.

## The storybook-kit pin

`kit.lock.json` pins a kit **release**: `tag` (e.g. `v0.5.0`) and `commit`, the
commit that tag points to. The commit is what gets checked out; the tag says
which release it is and is verified everywhere: `libra-publish` refuses a kit
checkout whose `HEAD` is not `commit`, or that lacks `tag`, or where `tag`
points elsewhere (`git -C <kit> fetch --tags` fixes a checkout without tags).
`bin/checkout-kit DIR` clones the kit at the pin and checks the tag; CI and the
`Publish book` workflow use it.

```sh
publish/bin/checkout-kit /tmp/kit
LIBRA_KIT_DIR=/tmp/kit uv run python -m unittest discover -s tests -t .
```

With `LIBRA_KIT_DIR` set the tests also run the fixture through the real audit
and compare `catalog/genres.json` with the kit genre vocabulary.

### Keeping the kit up to date

The `Update storybook-kit` workflow (`.github/workflows/update-kit.yml`, daily
at 05:23 UTC and by hand from the Actions tab) looks up the latest
storybook-kit release that is not a draft or prerelease:

- Same tag as `kit.lock.json` on `main`: the run log and summary say
  `storybook-kit is up to date: ... pins vX.Y.Z`, and a leftover update pull
  request is closed.
- Different tag: it rewrites `tag` and `commit` on the branch
  `storybook-kit-update` (recreated from `main`) and opens, or updates, one
  pull request `Update storybook-kit to vX.Y.Z` that links the release notes.
  A later run with no new release and an unchanged `main` does nothing.
- Checks: GitHub does create `pull_request` runs for the job token's pull
  request, but holds them for approval (`action_required`), because its
  author `github-actions[bot]` counts as a first-time contributor. Held runs
  hide any other checks on the commit, so the job approves them itself
  (`POST actions/runs/{id}/approve`), and only when all of these hold: the
  pull request's head is `storybook-kit-update` in this repository (not a
  fork), its author is `github-actions[bot]`, it changes only
  `publish/kit.lock.json`, and every held run is a `pull_request` run of this
  repository for exactly the commit the job just pushed
  (`.github/scripts/kit_update_guard.py`). Otherwise it approves nothing and
  the run fails with the reasons; review the pull request and use *Approve
  and run workflows* yourself. If GitHub creates no `pull_request` runs at all,
  the job dispatches `CI`, `Secret scan` and `CodeQL` on the branch instead.
- If GitHub Actions may not open pull requests (Settings → Actions → General
  → *Allow GitHub Actions to create and approve pull requests*), it opens an
  issue with the same title and a compare link instead.

Review and merge the pull request like any other. The update rewrites only
`tag` and `commit`; `audit_args` (`--release --quiet`) and the other fields
stay as they are. If its tests fail, the kit release changed something Libra
depends on: fix it on the branch (for example new genre ids in
`catalog/genres.json`, `audit_args`, or the fixture when the release check
gets stricter). The logic is in
`.github/scripts/update-storybook-kit.sh`; the job token is the only
credential it uses.

To pin by hand (another release, or a rollback), set `tag` and `commit`
together (`gh api repos/zifter/storybook-kit/commits/<tag> --jq .sha`) and run
the tests against `bin/checkout-kit`.

Tests: `uv run python -m unittest discover -s tests -t .`
