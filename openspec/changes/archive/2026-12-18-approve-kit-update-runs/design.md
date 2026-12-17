# Design

## What GitHub actually does

A pull request created with the job token gets `pull_request` (and, after a
force-push, `synchronize`) runs of CI, Secret scan and CodeQL, created with
conclusion `action_required` and no jobs, because the repository's approval
policy is `first_time_contributors` and `github-actions[bot]` is treated as a
first-time contributor. The pull request's check rollup takes the newest
suite per workflow, so these empty held suites hide checks from
`workflow_dispatch` runs of the same workflows on the same commit. The
dispatch-only design of `add-kit-release-updates` was therefore wrong: its
checks passed but did not count.

Approving the held runs is what a maintainer does with *Approve and run
workflows*; after approval they run as ordinary `pull_request` runs and report
under the required names.

## Flow after the push

`pushed` is the commit the job just created on `storybook-kit-update`.

1. No pull request (issue fallback): dispatch the three workflows, as before.
2. Poll `GET actions/runs?head_sha=<pushed>` every 10 s, up to 2 min, until at
   least three `pull_request` runs exist.
3. No held runs:
   - some `pull_request` runs exist (approval not required any more): done;
   - none: dispatch the three workflows (fallback).
4. Held runs: fetch the pull request and its changed files and pass them with
   the held runs to `kit_update_guard.py`. If it prints run ids, approve each;
   an approval error fails the job naming the run. If it refuses, the job
   approves nothing, prints every reason and fails (`::error::`), so the
   owner sees a red run and approves by hand after review.

## Guard

All must hold, otherwise nothing is approved:

- PR `head.ref` is `storybook-kit-update`, `head.repo.full_name` and
  `base.repo.full_name` are this repository (no fork);
- PR author `user.login` is `github-actions[bot]`;
- the PR's changed files are exactly `publish/kit.lock.json`;
- PR `head.sha` equals `pushed`;
- there is at least one held run, and every held run has `event`
  `pull_request`, `head_branch` `storybook-kit-update`, `head_repository`
  this repository and `head_sha` equal to `pushed`.

Checking the head SHA against the commit the job pushed closes the window in
which someone pushes to the branch between the job's push and the approval:
their commit would have a different SHA and its runs would not be approved.
Because the job only ever writes `publish/kit.lock.json` on top of `main`,
an approved run executes `main`'s workflows and code with a new kit pin; the
kit itself is only cloned and run by the tests, exactly as for any update PR
a maintainer approves.

The guard is pure Python over the API JSON so it can be unit tested; the
shell script only fetches the JSON and performs the approvals.

## Permissions

Unchanged: `actions: write` on the job (it already had it for dispatch)
covers `POST actions/runs/{id}/approve`. Nothing else is granted.
