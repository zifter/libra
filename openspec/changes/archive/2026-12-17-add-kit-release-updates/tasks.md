# Tasks

## 1. Pin by release

- [x] 1.1 Add `tag: v0.5.0` and `commit: fbf3d1772f6c45d7b064e4edcdb36a6a614eea37` to `publish/kit.lock.json` (verified with `gh api repos/zifter/storybook-kit/commits/v0.5.0`) and `--quiet` to `audit_args`
- [x] 1.2 Verify the tag in `kit.run_audit` (tag in the lock, tag present in the checkout, tag at the pinned commit)
- [x] 1.3 Add `publish/bin/checkout-kit` and use it in `ci.yml` (`publish`, `site`) and `publish.yml`
- [x] 1.4 Unit tests: commit mismatch names the tag, missing tag in the checkout, tag at another commit, lock without tag, quiet problem lines in the failure, pinned args and tag lookup, lock file shape

## 2. Update workflow

- [x] 2.1 Add `workflow_dispatch` to `ci.yml`, `gitleaks.yml` and `codeql.yml`
- [x] 2.2 Add `.github/scripts/update-storybook-kit.sh` (latest release, compare, branch, PR or issue fallback, dispatch checks) and `.github/workflows/update-kit.yml` (daily + dispatch, job-level permissions, SHA-pinned actions)
- [x] 2.3 Exercise the script against a local bare repository with a stubbed `gh`: opens the PR and dispatches checks, a second run is a no-op, the issue fallback when PR creation is refused, "up to date" closes a stale PR
- [x] 2.4 Document the pin, `checkout-kit` and the update workflow in `publish/README.md`

## 3. Verification

- [x] 3.1 Run the publish tests against a v0.5.0 checkout (`LIBRA_KIT_DIR`) and the site tests; `shellcheck` and `actionlint` pass on the new files
- [x] 3.2 Run `openspec validate --all --strict` and verify it passes

## Workflow follow-up

- After merge, run `Update storybook-kit` by `workflow_dispatch` on `main` and verify it reports "storybook-kit is up to date" for v0.5.0.
