# Proposal

## Why

`add-kit-release-updates` assumed that a pull request opened with
`GITHUB_TOKEN` starts no `pull_request` workflows, so the update job
dispatched CI, Secret scan and CodeQL itself. The first real run (PR #12,
storybook-kit v0.6.0) showed otherwise: GitHub created the `pull_request` runs
but held them as `action_required`, because the repository requires approval
for first-time contributors and the author `github-actions[bot]` counts as
one. Those empty held suites replaced the passing dispatched checks in the
pull request's check rollup, so the required checks counted as missing and
the PR stayed blocked until a maintainer clicked *Approve and run*.

## What Changes

- After pushing the update branch and opening or updating its pull request,
  the Update storybook-kit job waits for the `pull_request` runs of the pushed
  commit. It approves the held ones (`POST actions/runs/{id}/approve`) only
  when every condition holds: the PR head branch is `storybook-kit-update` in
  this repository (not a fork) and the PR targets this repository, the PR
  author is `github-actions[bot]`, the only changed file is
  `publish/kit.lock.json`, the PR head is the commit the job just pushed, and
  every held run is a `pull_request` run from this repository and branch for
  that commit. If any condition fails it approves nothing and fails with
  every reason.
- The guard is a small Python script, `.github/scripts/kit_update_guard.py`,
  with unit tests in the publish test suite.
- Dispatching CI, Secret scan and CodeQL stays as the fallback when GitHub
  creates no `pull_request` runs (and for the issue fallback, which has no
  pull request). When the runs start without being held, nothing else is done.
- The PR body, workflow comments, `publish/README.md` and the `publishing`
  spec are corrected.

Out of scope: changing the repository's fork/first-time contributor approval
policy (owner setting; the guard works with either value); approving runs of
any other pull request.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `publishing`: "Checks and permissions of kit updates" now approves the
  held runs of the update pull request under a guard, with dispatch as the
  fallback.

## Impact

- `.github/scripts/update-storybook-kit.sh`, new
  `.github/scripts/kit_update_guard.py`, new
  `publish/tests/test_kit_update_guard.py`, comments in
  `.github/workflows/update-kit.yml`, `ci.yml`, `gitleaks.yml`, `codeql.yml`,
  `publish/README.md`.
- Permissions are unchanged: the job's existing `actions: write` covers
  approving runs. No new secrets.
- Owner decision: approved letting the workflow approve its own held runs
  under the guard above.
