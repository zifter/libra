# Design

## Context

`zifter/libra` goes public with its full git history. The site is an Astro
Worker without client-side scripts; publishing credentials live on the owner's
machine. A gitleaks scan of the whole history before this change found no
leaks, so history is not rewritten.

## Decisions

### gitleaks CLI instead of gitleaks-action
The workflow downloads a pinned gitleaks release and verifies its SHA-256
before running it, then scans full history and the working tree with
`--redact`. This avoids the licence key gitleaks-action requires for
organisation accounts and keeps the version explicit; Dependabot does not
update it, so bumping `GITLEAKS_VERSION`/`GITLEAKS_SHA256` is manual. The same
version is pinned by commit in `.pre-commit-config.yaml`.

`.gitleaks.toml` extends the default rules. Allow-lists are by path only:
lockfiles (integrity hashes), Wrangler's generated `worker-configuration.d.ts`
(example hashes in doc comments), binary fixture images and git-ignored build
directories. No rule is disabled and no regex allow-list hides real values.

### Account ID stays out of `wrangler.jsonc`
A Cloudflare account ID is not a credential, but it identifies the account
and is useful for targeted phishing and API enumeration, and the project rule
is "never specify account identifiers". Wrangler resolves the account from
`wrangler login` or `CLOUDFLARE_ACCOUNT_ID`, so nothing is lost by omitting
it. The deploy and publish workflows (add-github-deploy) read the account ID
and the R2 endpoint, which contains it, as `secrets.X || vars.X`: secrets are
masked in Actions logs, which become public with the repository, while the
fallback keeps deploys working until the owner moves the values from
environment variables to secrets (step in `docs/public-release.md`).

### Strict CSP without nonces
Pages ship no scripts, so `script-src 'self'` with no `'unsafe-inline'` costs
nothing. Astro inlines small stylesheets by default; setting
`build.inlineStylesheets: "never"` emits them as hashed files so `style-src
'self'` works without hashes or nonces. `img-src` adds only the origin of
`MEDIA_BASE_URL`, so a local `/dev-media` setup stays same-origin. CSP is not
sent under `astro dev`, whose toolbar and HMR inject inline scripts.

HSTS is sent only on HTTPS requests by the Worker (`max-age` one year,
`includeSubDomains`, no `preload`: preload is hard to undo and concerns the
whole `zifter.dev` zone, which is the owner's call). Static assets get the
headers from `public/_headers`, which `@astrojs/cloudflare` merges with its
immutable `Cache-Control` rule for `/_astro/*`.

### CodeQL: advanced setup
CodeQL runs for `actions`, `javascript-typescript` and `python` with
`build-mode: none` and `security-extended` queries on PRs, pushes to `main`
and weekly. Advanced setup keeps the configuration reviewable in git. Code
scanning on a private repository needs GitHub Advanced Security, so while the
repository is private the analysis runs but the SARIF upload is skipped
(`upload: never`); alerts appear once the repository is public.

### Supply chain
All actions are pinned to full commit SHAs with the version in a comment, at
the major versions already in use (upgrades come through Dependabot PRs).
Checkout uses `persist-credentials: false`. Workflows declare
`permissions: contents: read`; only CodeQL widens to `security-events: write` and `actions: read`
per job. Dependabot uses the `uv` ecosystem for `publish/` because the project
is locked with `uv.lock`.

## Risks

- A strict CSP can break future features that add inline scripts; tests assert
  no inline styles and the site README documents the constraint.
- `persist-credentials: false` means jobs cannot push; none do.
