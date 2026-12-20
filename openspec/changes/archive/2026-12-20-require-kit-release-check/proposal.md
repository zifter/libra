# Proposal

## Why

storybook-kit v0.12.0 closes the gap that let a book with the same face in
every scene, or with mirrored or wrong hands, pass its gates: a per-image
fresh-eyes review record written by another agent session, faces and hands in
that review, and scene emotions, all inside the kit's one release check
`audit_project.py --release` (release notes F1-F4). Libra is pinned at v0.7.0
and audits books with `--require-catalog` only, so a book that the kit itself
would refuse to release can still be published to the public site.

## What Changes

- Pin storybook-kit **v0.12.0** (`dfea12c39160462c00a02ca85987aa5d99df7337`)
  in `publish/kit.lock.json`, skipping v0.8.0-v0.11.0 (no intermediate pin
  was ever proposed; no update pull request is open).
- Set the pinned `audit_args` to `["--release", "--quiet"]`. `--release`
  includes `--require-catalog`, `--require-approval`, `--require-emotions` and
  `--require-review`, plus verified illustrations (selected image equals its
  receipt's result), current editions (`edition.json` records the words it was
  built from) and folder compatibility. Publishing a book now requires review
  records for every selected scene image and an emotion for every visible
  character.
- Make the fixture `fixtures/library/moon-lantern` a release-ready book built
  with the kit's own scripts: a confirmed brief (`Text: supplied`), owner
  approvals of both languages, the English translation check with its
  bilingual review, a character register, scene specs with emotions,
  synthetic receipts and a render inventory, fresh-eyes review records, and
  the edition rebuilt with `build_edition.py --release --external-assets`
  (same text and images, plus `source`). CI publishes it to a local store as
  before.
- Tests: the real-kit publish refuses a book without a review record, with a
  review by the generating session, or with a scene spec missing an emotion,
  and writes nothing; the lock pins `--release`; the daily update's lock
  rewrite keeps `audit_args`.
- Documentation: the root README and `publish/README.md` say what a book needs
  before publishing (review records first of all), and that books already on
  the site stay published.

Published books are not touched. The audit runs only in `libra-publish check`
and `publish`; the site deploy reads R2 at request time, `rebuild-index` only
lists stored `book.json` records, and the kit update workflow only edits the
lock on a branch. *The Ugly Duckling* and *yarik-troll-trail* stay online; a
republish of either needs review records first.

Out of scope: writing review records for the two published books (done in the
kit checkout when they are next republished); a Libra-side review UI; running
the release check in CI against books outside this repository; Pillow (kit
v0.11.0 needs it for Studio previews only, not for the audit).

## External dependencies

- storybook-kit release v0.12.0 (tag `v0.12.0`, commit `dfea12c`), its
  `audit_project.py --release` and `review_record.py`. No Cloudflare resource
  changes.

## Capabilities

### Modified Capabilities

- `publishing`: the pinned kit audit is the kit's release check; published
  books are not re-audited by deploys, index rebuilds or kit updates; kit
  updates keep the pinned audit arguments.
