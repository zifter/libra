# Proposal

## Why

Libra pins storybook-kit by a bare commit in `publish/kit.lock.json`. Nothing
says which kit release that commit is, and nobody notices when the kit ships
a new release, so the pin drifts and kit fixes (such as the `--quiet` audit in
v0.5.0) reach Libra only when someone remembers to bump it by hand.

## What Changes

- `publish/kit.lock.json` pins a release: a `tag` (`v0.5.0`) next to the
  `commit` that tag points to (`fbf3d17`). Everything that checks out the kit
  keeps checking out the commit and verifies that the tag points to it:
  `libra-publish` (before running the audit) and a new
  `publish/bin/checkout-kit`, used by CI (`publish` and `site` jobs) and the
  `Publish book` workflow instead of three copies of inline clone commands.
- The pin moves from 38f302f to v0.5.0, and the pinned audit arguments gain
  `--quiet`: the audit prints `audit passed: 0 problems` or one summary line
  plus one line per problem, so a failing publish shows readable reasons
  instead of a JSON report.
- New scheduled workflow `Update storybook-kit` (daily and
  `workflow_dispatch`): if the latest non-draft, non-prerelease kit release
  differs from the lock, it rewrites `tag` and `commit` on the branch
  `storybook-kit-update` and opens or updates one pull request
  `Update storybook-kit to vX.Y.Z` with the release notes link, then
  dispatches CI, Secret scan and CodeQL on that branch. If the lock already
  pins the latest release it reports "up to date" and closes a stale update
  pull request.
- `CI`, `Secret scan` and `CodeQL` gain a `workflow_dispatch` trigger.
- `publish/README.md` documents the pin, the checkout script and the update
  workflow.

Out of scope: auto-merging the update pull request (the owner reviews and
merges; required checks and review threads still apply); adapting
`catalog/genres.json` or `audit_args` automatically when a kit release changes
them (the update pull request fails its tests and is fixed by hand on its
branch); updating to prereleases.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `publishing`: the pinned kit audit pins a release tag and verifies it, runs
  the audit in quiet mode, and the pin is kept on the latest kit release by a
  scheduled workflow.

## Impact

- `publish/kit.lock.json`, `publish/src/libra_publish/kit.py`,
  `publish/tests/test_kit.py`, new `publish/bin/checkout-kit`,
  `publish/README.md`.
- `.github/workflows/ci.yml`, `publish.yml`, `gitleaks.yml`, `codeql.yml`,
  new `update-kit.yml` and `.github/scripts/update-storybook-kit.sh`.
- External dependencies: storybook-kit release v0.5.0 (tag `v0.5.0` at
  `fbf3d1772f6c45d7b064e4edcdb36a6a614eea37`, adds `--quiet`). The repository
  setting "Allow GitHub Actions to create and approve pull requests" must be
  on for the workflow to open pull requests (the owner enabled it); without
  it the workflow falls back to an issue with a compare link.
