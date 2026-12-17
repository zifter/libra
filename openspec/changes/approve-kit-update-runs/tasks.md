# Tasks

## 1. Guard and approval

- [x] 1.1 Add `.github/scripts/kit_update_guard.py` (pure checks over PR, changed files and held runs; prints run ids or exits 1 with every reason)
- [x] 1.2 Unit tests in `publish/tests/test_kit_update_guard.py`: own update PR approved; fork, other branch, other author, other base, extra file, lock not changed, PR head moved, run for another commit, run from a fork or another event, no runs, CLI output and exit status
- [x] 1.3 In `update-storybook-kit.sh`, after pushing: poll the runs of the pushed commit, approve held runs through the guard, fail without approving on refusal, dispatch only when there are no `pull_request` runs (or no pull request)
- [x] 1.4 Exercise the script with a stubbed `gh` against a local bare repository: held runs approved, run for another commit refused (no approval, exit 1), extra changed file refused, no runs dispatched

## 2. Docs

- [x] 2.1 Correct the PR body, workflow comments and `publish/README.md` about the dispatch-only assumption

## 3. Verification

- [x] 3.1 Run the publish tests; `shellcheck` and `actionlint` pass
- [x] 3.2 Run `openspec validate --all --strict` and verify it passes

## Workflow follow-up

- On the next storybook-kit release, check that the update PR's held runs are approved by the workflow and its required checks pass without manual approval.
