# Tasks

## 1. Pin and audit arguments

- [x] 1.1 Pin `tag: v0.12.0`, `commit: dfea12c39160462c00a02ca85987aa5d99df7337` in `publish/kit.lock.json` (verified with `gh api repos/zifter/storybook-kit/commits/v0.12.0` and the latest release) and set `audit_args` to `["--release", "--quiet"]`
- [x] 1.2 Read the v0.8.0-v0.12.0 CHANGELOG for publish-contract changes (stricter approval audit, `--release`, receipt verification, edition `source`, Pillow for Studio only) and record them in `design.md`

## 2. Fixture

- [x] 2.1 Brief, translation review and check, approvals of `ru` and `en` with the kit scripts
- [x] 2.2 Character register, scene specs with emotions, attempt checks, receipts and render inventory
- [x] 2.3 Fresh-eyes review records with `review_record.py start`/`compare`; `review_record.py check` passes
- [x] 2.4 Rebuild `editions/v01` with `build_edition.py --release --external-assets`; `audit_project.py --release --quiet` passes

## 3. Tests

- [x] 3.1 Real-kit tests: publish refuses a book without a review record, with a review by the generating session, and with a scene spec missing an emotion, and writes nothing
- [x] 3.2 Unit tests: pinned args `--release --quiet`; the lock pins `--release`; the update script's jq rewrite keeps `audit_args`

## 4. Documentation

- [x] 4.1 Root README: a book needs review records (and the rest of the release check) before publishing; published books stay online
- [x] 4.2 `publish/README.md`: the release check, what a book needs, no re-audit of published books, kit updates keep `audit_args`

## 5. Verification

- [x] 5.1 Run the publish tests against a v0.12.0 checkout (`LIBRA_KIT_DIR`) and the site tests with the fixture published to a local store
- [x] 5.2 Confirm `deploy.yml`, `rebuild-index` and `update-kit.yml` never run the audit or delete published books
- [x] 5.3 Run `openspec validate --all --strict` and verify it passes
