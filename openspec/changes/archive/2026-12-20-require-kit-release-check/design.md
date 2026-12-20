# Design

## What changed in the kit since v0.7.0 that touches publishing

| Kit | Change | Effect on Libra |
| --- | --- | --- |
| v0.9.0 | `--require-approval` needs a current passing check per approved text and every requested translation | Part of `--release`; the fixture records approvals and a translation check |
| v0.11.0 | `--release`: one release check (approvals, catalog, aligned scenes, verified illustrations, current editions, compatibility) | Becomes the pinned audit |
| v0.11.0 | A selected image that names a receipt must be that receipt's succeeded result (SHA-256); `edition.json` records `source.text_sha256` | Fixture gets receipts and a rebuilt edition |
| v0.11.0 | Studio previews use Pillow | None: the audit and `build_edition.py` use the standard library; publish needs no new dependency |
| v0.12.0 | `--release` adds `--require-emotions` and `--require-review` (review records, faces, hands) | Publishing needs review records |

`--release` already contains `--require-catalog`, so `audit_args` is
`["--release", "--quiet"]`; `--quiet` keeps one line per problem in a refused
publish. The audit needs Python 3.11+, which `publish/pyproject.toml` already
requires and every workflow runs with 3.12.

The catalog vocabulary (`genres.json`) is unchanged between v0.7.0 and
v0.12.0; `test_genres` compares it against the checkout in CI.

## Fixture

The fixture must pass the pinned audit, because CI publishes it to a local
store for the site integration tests. It is made release-ready with the kit's
scripts rather than by hand where a script exists:

- `brief/v01.md` (`Text: supplied`, so the primary text needs no story-craft
  report; reader age 6 so the translation's sentence lengths pass),
  `story_check.py brief`.
- `checks/manuscript-v01.en.review.json` and `story_check.py translation
  --language en --write`; `approval.py record` for `ru` and `en`.
- `characters/index.json` (Asya visible in S01 and S03, S02 has a `reason`),
  scene specs with `Emotion:` lines and Must not show bullets, attempt
  `checks.json` in the composer's format.
- `renders/s0N/attempts/v01.json` receipts (generator session
  `fixture-generator-session`) whose results are the existing `scenes/S0N.jpg`,
  and `artbook/render-inventory.json` selecting them.
- `review_record.py start` (session `fixture-reviewer-session`), blind faces
  and hands, `compare`, verdicts; `review_record.py check` passes.
- `build_edition.py --release --external-assets` into `editions/v01`: the
  same `edition.json`, images and text as before plus `source`, and `<head>`
  in the HTML, so storefront tests keep their expectations.

Private markers stay in the private files (brief, spec, prompt, checks); the
new files are only in the private source archive, never in `libra-books`
(the existing allow-list tests cover this).

## Published books stay online

Nothing in Libra re-audits published books:

- `deploy.yml` builds and deploys the Worker; the site reads
  `catalog/index.json` and `books/<id>/book.json` from R2 per request.
- `rebuild-index` lists `books/*/book.json` in R2 and rewrites the index; it
  never runs the audit or deletes books.
- `update-kit.yml` changes only `tag` and `commit` in the lock on its branch.
- `unpublish` runs only by hand.

So the stricter audit gates future publishes only. A new spec requirement
pins this down, and the README tells the owner that a republish of an
existing book needs review records.

## Daily kit updates

`update-storybook-kit.sh` rewrites the lock with
`jq '.tag = $tag | .commit = $commit'`, which keeps `audit_args`, and its
guard still allows only `publish/kit.lock.json` to change. After merge the
latest release equals the pin and the workflow reports "up to date"; a later
release is proposed as before, and its CI runs the fixture through the new
release's `--release` check, so a stricter release fails its pull request
instead of silently weakening the gate. A test applies the same jq filter to
the lock and checks `audit_args` survive.

## Alternatives

- Keep `--require-catalog` and add only `--require-review`: diverges from the
  kit's single release procedure and misses approvals, verified illustrations
  and current editions; the kit documents `--release` as what a catalog such
  as Libra runs.
- Exempt the fixture (publish it without the audit in CI): would test a path
  the owner never takes and leave no release-ready example.
