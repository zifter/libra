#!/usr/bin/env bash
# Keep publish/kit.lock.json on the latest storybook-kit release.
# Run by .github/workflows/update-kit.yml from a checkout of main; see
# publish/README.md ("Keeping the kit up to date") for the behaviour.
# Needs GH_TOKEN, GITHUB_REPOSITORY and, on Actions, GITHUB_STEP_SUMMARY.
set -euo pipefail

KIT_REPO=${KIT_REPO:-zifter/storybook-kit}
BRANCH=${BRANCH:-storybook-kit-update}
BASE=${BASE:-main}
LOCK=publish/kit.lock.json
TITLE_PREFIX="Update storybook-kit to"
CHECKS=(ci.yml gitleaks.yml codeql.yml)
summary=${GITHUB_STEP_SUMMARY:-/dev/null}

errors=$(mktemp)
trap 'rm -f "$errors"' EXIT

report() { echo "$1"; echo "$1" >>"$summary"; }

release=$(gh api "repos/$KIT_REPO/releases/latest") # newest non-draft, non-prerelease
tag=$(jq -r .tag_name <<<"$release")
notes=$(jq -r .html_url <<<"$release")
if ! [[ $tag =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "::error::latest $KIT_REPO release has unexpected tag '$tag'" >&2
  exit 1
fi
commit=$(gh api "repos/$KIT_REPO/commits/refs/tags/$tag" --jq .sha)
if ! [[ $commit =~ ^[0-9a-f]{40}$ ]]; then
  echo "::error::could not resolve $KIT_REPO tag $tag to a commit" >&2
  exit 1
fi
git fetch --quiet origin "$BASE"
current=$(git show "origin/$BASE:$LOCK" | jq -r .tag)

open_pr=$(gh pr list --base "$BASE" --head "$BRANCH" --state open --json number --jq '.[0].number // empty')
open_issue=$(gh issue list --state open --author app/github-actions --json number,title \
  --jq "[.[] | select(.title | startswith(\"$TITLE_PREFIX\"))][0].number // empty")

if [[ $tag == "$current" ]]; then
  for pr in $open_pr; do
    gh pr close "$pr" --delete-branch --comment "$BASE already pins storybook-kit $tag."
  done
  for issue in $open_issue; do
    gh issue close "$issue" --comment "$BASE already pins storybook-kit $tag."
  done
  report "storybook-kit is up to date: $LOCK pins $tag ($commit), the latest release."
  exit 0
fi

if git fetch --quiet origin "$BRANCH" 2>/dev/null \
  && git merge-base --is-ancestor "origin/$BASE" FETCH_HEAD \
  && [[ $(git show "FETCH_HEAD:$LOCK" | jq -r .tag) == "$tag" ]] \
  && [[ -n $open_pr || -n $open_issue ]]; then
  report "storybook-kit $tag is already proposed on $BRANCH (pull request ${open_pr:-none}, issue ${open_issue:-none}); nothing to do."
  exit 0
fi

git switch --quiet -C "$BRANCH" "origin/$BASE"
jq --arg tag "$tag" --arg commit "$commit" '.tag = $tag | .commit = $commit' "$LOCK" >"$LOCK.new"
mv "$LOCK.new" "$LOCK"
git -c user.name="github-actions[bot]" \
  -c user.email="41898583+github-actions[bot]@users.noreply.github.com" \
  commit --quiet -m "$TITLE_PREFIX $tag" -m "Release notes: $notes" -- "$LOCK"
git push --quiet --force origin "$BRANCH"
pushed=$(git rev-parse HEAD)

title="$TITLE_PREFIX $tag"
body="Updates \`$LOCK\` from storybook-kit $current to [$tag]($notes) (commit $commit).

Release notes: $notes

Opened by the *Update storybook-kit* workflow, which approves the CI, Secret
scan and CodeQL runs GitHub holds for this pull request (only this branch,
only \`$LOCK\` changed, only commit $pushed). If the genre vocabulary or the
audit arguments changed, the publish tests fail here; fix
\`catalog/genres.json\` or \`audit_args\` on this branch."

pr=""
if [[ -n $open_pr ]]; then
  gh pr edit "$open_pr" --title "$title" --body "$body"
  pr=$open_pr
  report "Updated pull request #$open_pr: $title."
elif url=$(gh pr create --base "$BASE" --head "$BRANCH" --title "$title" --body "$body" 2>"$errors"); then
  pr=${url##*/}
  report "Opened $url: $title."
  for issue in $open_issue; do
    gh issue close "$issue" --comment "Superseded by $url."
  done
elif grep -q "not permitted to create or approve pull requests" "$errors"; then
  compare="https://github.com/$GITHUB_REPOSITORY/compare/$BASE...$BRANCH?expand=1"
  issue_body="$body

GitHub Actions may not open pull requests in this repository (Settings →
Actions → General → *Allow GitHub Actions to create and approve pull
requests*), so the branch is pushed and this issue stands in for the pull
request. Open it here: $compare"
  if [[ -n $open_issue ]]; then
    gh issue edit "$open_issue" --title "$title" --body "$issue_body"
    report "Updated issue #$open_issue instead of a pull request: $compare"
  else
    url=$(gh issue create --title "$title" --body "$issue_body")
    report "Opened $url instead of a pull request: $compare"
  fi
  echo "::warning::GitHub Actions may not create pull requests here; opened an issue with the compare link instead."
else
  cat "$errors" >&2
  exit 1
fi

# Start the checks on the pushed commit. GitHub creates pull_request runs for
# the job token's pull request but may hold them for approval (the author,
# github-actions[bot], counts as a first-time contributor). Approve those after
# kit_update_guard.py confirms they belong to this update; dispatch the checks
# only when GitHub created no pull_request runs at all.
dispatch_checks() {
  for workflow in "${CHECKS[@]}"; do
    gh workflow run "$workflow" --ref "$BRANCH"
  done
  report "Dispatched ${CHECKS[*]} on $BRANCH."
}

if [[ -z $pr ]]; then
  dispatch_checks
  exit 0
fi

runs='[]'
for _ in $(seq 1 "${POLL_ATTEMPTS:-12}"); do
  runs=$(gh api "repos/$GITHUB_REPOSITORY/actions/runs?head_sha=$pushed&per_page=100" --jq .workflow_runs)
  [[ -n $runs ]] || runs='[]'
  (( $(jq '[.[] | select(.event == "pull_request")] | length' <<<"$runs") >= ${#CHECKS[@]} )) && break
  sleep 10
done
held=$(jq '[.[] | select(.conclusion == "action_required")]' <<<"$runs")

if (( $(jq length <<<"$held") == 0 )); then
  if (( $(jq '[.[] | select(.event == "pull_request")] | length' <<<"$runs") > 0 )); then
    report "pull_request checks started on $pushed without approval."
  else
    dispatch_checks
  fi
  exit 0
fi

work=$(mktemp -d)
gh api "repos/$GITHUB_REPOSITORY/pulls/$pr" >"$work/pr.json"
gh api --paginate "repos/$GITHUB_REPOSITORY/pulls/$pr/files" --jq '.[]' | jq -s . >"$work/files.json"
printf '%s' "$held" >"$work/runs.json"
if ! ids=$(python3 "$(dirname "$0")/kit_update_guard.py" --repo "$GITHUB_REPOSITORY" \
  --branch "$BRANCH" --sha "$pushed" --pr "$work/pr.json" --files "$work/files.json" \
  --runs "$work/runs.json"); then
  echo "::error::held runs on $pushed were not approved: the guard refused pull request #$pr (reasons above); review it and approve its runs by hand"
  exit 1
fi
for id in $ids; do
  if ! gh api --silent -X POST "repos/$GITHUB_REPOSITORY/actions/runs/$id/approve"; then
    echo "::error::could not approve run https://github.com/$GITHUB_REPOSITORY/actions/runs/$id; approve it by hand"
    exit 1
  fi
done
report "Approved $(wc -w <<<"$ids" | tr -d ' ') held pull_request runs on $pushed for pull request #$pr."
