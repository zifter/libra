# Design

## The lock

```json
{ "repository": "...", "tag": "v0.5.0", "commit": "fbf3d17...", ... }
```

The commit stays the thing that is checked out: a tag can be moved or deleted
upstream, a commit cannot change. The tag records which release the commit is
and is verified wherever the kit is checked out:

- `libra-publish` (`kit.run_audit`): the checkout's `HEAD` must equal
  `commit`, and `refs/tags/<tag>^{commit}` in the checkout must exist and
  equal `commit`. Errors name the tag and both commits and say what to run
  (`git fetch --tags`, `git checkout <commit>`). A lock without `tag` is an
  error.
- `publish/bin/checkout-kit DIR`: clones the repository, checks out `commit`
  and fails unless the tag resolves to it. CI and `Publish book` call it, so
  the pin is read in one place.

If the tag were ever moved upstream, every checkout fails loudly instead of
silently publishing with a different kit.

## Quiet audit

kit v0.5.0 adds `--quiet` to `audit_project.py`: one line
`audit passed|failed: N problem(s)` and then `section: message` per problem.
The exit status and the checks are unchanged, and the default output is still
the JSON report. Libra adds `--quiet` to `audit_args`, so a failed publish
prints e.g. `catalog: age '99+' must be ...` under `kit audit failed`, and
`-v` shows `audit passed: 0 problems` instead of a page of JSON.

## Update workflow

`.github/workflows/update-kit.yml` runs daily (05:23 UTC) and on
`workflow_dispatch`, one run at a time. Top-level permissions are empty; the
single job gets `contents: write` (push the branch), `pull-requests: write`
(open or edit the PR), `issues: write` (fallback below) and `actions: write`
(dispatch checks, see below). Actions are pinned by SHA, the checkout does
not persist credentials (`gh auth setup-git` lends the job token to `git push`
only), and the only secret is `GITHUB_TOKEN`. The logic is a shell script,
`.github/scripts/update-storybook-kit.sh`:

1. `GET repos/zifter/storybook-kit/releases/latest` (GitHub returns the
   newest release that is neither draft nor prerelease). The tag must look
   like `vX.Y.Z`; it is resolved to a commit with
   `GET commits/refs/tags/<tag>`.
2. Compare with `tag` in the lock on `main` (read from `origin/main`, not the
   working tree). Equal: close a leftover update PR or issue, write
   "storybook-kit is up to date: ... pins vX.Y.Z" to the log and the job
   summary, stop.
3. If `storybook-kit-update` already contains `main` and pins this tag, and its
   PR is open, stop: nothing changed since the last run, so no new commits and
   no re-run of the checks every day.
4. Otherwise recreate the branch from `main`, rewrite `tag` and `commit` with
   `jq` (the lock is kept in `jq` formatting so the diff is two lines),
   commit as `github-actions[bot]`, force-push, and open the PR (or edit the
   title and body of the open one): title `Update storybook-kit to vX.Y.Z`,
   body with the old and new tag, commit and release notes link. One branch
   and one PR at a time; a newer release replaces the proposal in place.

### Checks on a GITHUB_TOKEN pull request

Events caused by `GITHUB_TOKEN` do not start workflows, so the PR gets no
`pull_request` runs, while the `main` ruleset requires `openspec`, `publish`,
`site`, `gitleaks` and the three CodeQL `Analyze` checks. `workflow_dispatch`
is the documented exception: a dispatch made with `GITHUB_TOKEN` does start a
run. CI, Secret scan and CodeQL therefore gain `workflow_dispatch`, and the
update job dispatches all three on the branch after pushing. Their check runs
attach to the branch head, which is the PR head, under the same names, so the
PR shows (and the ruleset sees) the full suite: the real test suite against
the new kit commit, including the fixture audit and the genre vocabulary
check.

Rejected alternatives:
- Running the tests inside the update job: duplicates CI, and its result is
  not a required check, so the PR would still be unmergeable.
- A personal access token or GitHub App token for the push: a long-lived
  secret, which this repository avoids.
- `workflow_call` of CI from the update job: the reusable run is reported
  under the update workflow's check names, not the required ones.

### Fallback when Actions may not open pull requests

If `gh pr create` fails with "GitHub Actions is not permitted to create or
approve pull requests" (repository setting off), the branch is already
pushed; the script opens (or updates) one issue `Update storybook-kit to
vX.Y.Z` with the release link and a compare link to open the PR by hand,
emits a warning and still dispatches the checks. Any other failure fails the
job.

## Rollback

Revert the lock to the previous `tag`/`commit`. Disabling the workflow stops
proposals without touching the pin.
