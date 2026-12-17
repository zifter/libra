#!/usr/bin/env python3
"""Decide which held pull_request runs the storybook-kit update may approve.

The Update storybook-kit workflow approves the runs GitHub holds for its own
pull request (the job token's author, github-actions[bot], counts as a
first-time contributor) only when every condition below holds; otherwise it
approves nothing and fails.

  kit_update_guard.py --repo OWNER/NAME --branch BRANCH --sha PUSHED_SHA \
      --pr pr.json --files files.json --runs runs.json

pr.json is GET pulls/{n}, files.json the list from GET pulls/{n}/files and
runs.json the list of held runs (workflow_runs from GET actions/runs).
Prints the run ids to approve, one per line, or exits 1 listing every reason.
"""

import argparse
import json
import sys
from pathlib import Path

AUTHOR = "github-actions[bot]"
ALLOWED_FILES = ["publish/kit.lock.json"]


class GuardError(Exception):
    def __init__(self, reasons):
        super().__init__("; ".join(reasons))
        self.reasons = reasons


def approvable_runs(repo, branch, sha, pr, files, runs):
    """Return the ids of runs to approve; raise GuardError with every failed condition."""
    reasons = []
    head = pr.get("head") or {}
    if head.get("ref") != branch:
        reasons.append(f"pull request head branch is {head.get('ref')!r}, not {branch!r}")
    if (head.get("repo") or {}).get("full_name") != repo:
        reasons.append(f"pull request head is in {(head.get('repo') or {}).get('full_name')!r}, not {repo!r}")
    if ((pr.get("base") or {}).get("repo") or {}).get("full_name") != repo:
        reasons.append(f"pull request does not target {repo!r}")
    if (pr.get("user") or {}).get("login") != AUTHOR:
        reasons.append(f"pull request author is {(pr.get('user') or {}).get('login')!r}, not {AUTHOR!r}")
    if head.get("sha") != sha:
        reasons.append(f"pull request head is {head.get('sha')}, not the pushed commit {sha}")
    changed = sorted(item.get("filename") for item in files)
    if changed != ALLOWED_FILES:
        reasons.append(f"pull request changes {changed}, not only {ALLOWED_FILES}")
    if not runs:
        reasons.append("no held runs to approve")
    for run in runs:
        name = f"run {run.get('id')} ({run.get('name')})"
        if run.get("event") != "pull_request":
            reasons.append(f"{name} was triggered by {run.get('event')!r}, not pull_request")
        if run.get("head_branch") != branch:
            reasons.append(f"{name} is on branch {run.get('head_branch')!r}, not {branch!r}")
        if (run.get("head_repository") or {}).get("full_name") != repo:
            reasons.append(f"{name} comes from {(run.get('head_repository') or {}).get('full_name')!r}, not {repo!r}")
        if run.get("head_sha") != sha:
            reasons.append(f"{name} is for {run.get('head_sha')}, not the pushed commit {sha}")
    if reasons:
        raise GuardError(reasons)
    return [run["id"] for run in runs]


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    for option in ("--repo", "--branch", "--sha", "--pr", "--files", "--runs"):
        parser.add_argument(option, required=True)
    args = parser.parse_args(argv)
    load = lambda path: json.loads(Path(path).read_text(encoding="utf-8"))  # noqa: E731
    try:
        ids = approvable_runs(args.repo, args.branch, args.sha,
                              load(args.pr), load(args.files), load(args.runs))
    except GuardError as error:
        for reason in error.reasons:
            print(f"refusing to approve: {reason}", file=sys.stderr)
        return 1
    print("\n".join(str(run_id) for run_id in ids))
    return 0


if __name__ == "__main__":
    sys.exit(main())
