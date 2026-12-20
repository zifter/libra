# Opening the repository (owner checklist)

Steps to apply **after** the `add-public-release-hygiene` change is merged and
the owner approves making `zifter/libra` public. Nothing here is applied by
code in this repository. Commands use the GitHub CLI as the repository owner.

## 0. Before switching visibility

- [ ] The last runs of *CI*, *Secret scan* and *CodeQL* on `main` are green.
- [ ] `gitleaks git --redact .` on a fresh clone reports no leaks (history is
      published together with the code).
- [ ] Only `main` (and branches you are happy to publish) exist on GitHub;
      delete stale remote branches first:
      `git ls-remote --heads origin`.
- [ ] Move the account ID from environment variables to secrets (the
      workflows read `secrets.X || vars.X`, so this needs no code change):

      ```sh
      gh secret set CLOUDFLARE_ACCOUNT_ID -R zifter/libra --env production
      gh secret set LIBRA_R2_ENDPOINT     -R zifter/libra --env production
      gh variable delete CLOUDFLARE_ACCOUNT_ID -R zifter/libra --env production
      gh variable delete LIBRA_R2_ENDPOINT     -R zifter/libra --env production
      ```

- [ ] Delete workflow runs whose logs show the account ID unmasked (they
      become public with the repository). At the time of writing that is the
      *Deploy site* run `48938824682`; re-check any deploy/publish run made
      before the move above:

      ```sh
      gh run list -R zifter/libra -w "Deploy site"
      gh run list -R zifter/libra -w "Publish book"
      gh run delete <run-id> -R zifter/libra
      ```

- [ ] Never push local tool refs (for example `refs/orca/*` checkpoints):
      they may contain ignored files such as `.wrangler/` caches. Push only
      branches.

## 1. Make the repository public

```sh
gh repo edit zifter/libra --visibility public --accept-visibility-change-consequences
```

Branch protection and rulesets on a personal free account need a public
repository, so steps 2–4 come after this one.

## 2. Security features

```sh
# Secret scanning + push protection (free for public repositories)
gh api -X PATCH repos/zifter/libra --input - <<'JSON'
{"security_and_analysis": {
  "secret_scanning": {"status": "enabled"},
  "secret_scanning_push_protection": {"status": "enabled"}
}}
JSON

# Private vulnerability reporting (used by SECURITY.md)
gh api -X PUT repos/zifter/libra/private-vulnerability-reporting

# Dependabot alerts and security updates
gh api -X PUT repos/zifter/libra/vulnerability-alerts
gh api -X PUT repos/zifter/libra/automated-security-fixes
```

CodeQL runs from `.github/workflows/codeql.yml` (advanced setup); leave
*Code scanning → Default setup* disabled to avoid duplicate analyses.

## 3. Protect `main` (ruleset)

Required checks are the job names of the workflows: `openspec`, `publish`,
`site` (CI), `gitleaks` (Secret scan), and `Analyze (actions)`,
`Analyze (javascript-typescript)`, `Analyze (python)` (CodeQL).

```sh
gh api -X POST repos/zifter/libra/rulesets --input - <<'JSON'
{
  "name": "main",
  "target": "branch",
  "enforcement": "active",
  "conditions": {"ref_name": {"include": ["~DEFAULT_BRANCH"], "exclude": []}},
  "rules": [
    {"type": "deletion"},
    {"type": "non_fast_forward"},
    {"type": "pull_request", "parameters": {
      "required_approving_review_count": 0,
      "dismiss_stale_reviews_on_push": true,
      "require_code_owner_review": false,
      "require_last_push_approval": false,
      "required_review_thread_resolution": true
    }},
    {"type": "required_status_checks", "parameters": {
      "strict_required_status_checks_policy": true,
      "required_status_checks": [
        {"context": "openspec"}, {"context": "publish"}, {"context": "site"},
        {"context": "gitleaks"},
        {"context": "Analyze (actions)"},
        {"context": "Analyze (javascript-typescript)"},
        {"context": "Analyze (python)"}
      ]
    }}
  ]
}
JSON
```

No bypass actors are listed, so force pushes and deletion of `main` are
blocked for everyone, including the owner. Raise
`required_approving_review_count` once there is a second maintainer.

## 4. Repository settings

```sh
gh repo edit zifter/libra \
  --delete-branch-on-merge \
  --enable-wiki=false \
  --enable-projects=false
# Actions: let workflows request only what they declare (read-only default)
gh api -X PUT repos/zifter/libra/actions/permissions/workflow \
  -f default_workflow_permissions=read -F can_approve_pull_request_reviews=false
# Fork PRs from first-time contributors need approval before workflows run
gh api -X PUT repos/zifter/libra/actions/permissions/fork-pr-contributor-approval \
  -f approval_policy=first_time_contributors
```

## 5. Verify

- [ ] `gh api repos/zifter/libra --jq .security_and_analysis` shows secret
      scanning and push protection enabled.
- [ ] Security tab shows *Report a vulnerability*.
- [ ] A test push of a fake token to a branch is blocked by push protection.
- [ ] A direct push to `main` and `git push --force` to `main` are rejected.

## Cloudflare credentials

The Cloudflare account ID is not stored in the repository
(`site/cloudflare.config.ts` has no `accountId`). Manual deploys use
`cf auth login`. The *Deploy site* and
*Publish book* workflows read everything from the GitHub environment
`production`, and the account ID must be a **secret**, not a variable: Actions
logs of a public repository are public, and variables are printed unmasked
(the step's `env:` block is echoed in the log). R2 publishing from the laptop
keeps credentials in the macOS Keychain.
