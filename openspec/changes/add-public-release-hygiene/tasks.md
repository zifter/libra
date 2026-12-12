# Tasks

## 1. Secret scanning

- [x] 1.1 Scan the full git history (all refs) and the working tree with gitleaks; record the result (no leaks in published history)
- [x] 1.2 Add `.gitleaks.toml` extending default rules with path-only allow-lists
- [x] 1.3 Add `.github/workflows/gitleaks.yml` with a pinned, checksum-verified gitleaks scanning history and working tree
- [x] 1.4 Add `.pre-commit-config.yaml` with the gitleaks hook pinned by commit; verify it rejects a staged fake token

## 2. Private data audit

- [x] 2.1 Check tracked files and history for account/zone IDs, tokens, local paths, personal emails and non-fixture books
- [x] 2.2 Keep `account_id` out of `wrangler.jsonc`; document `wrangler login` / `CLOUDFLARE_ACCOUNT_ID` and GitHub Secrets for CI
- [x] 2.4 Read the account ID and R2 endpoint as secrets (fallback to variables) in deploy/publish workflows; add the variables→secrets move and old-log cleanup to the opening checklist
- [x] 2.3 Extend `.gitignore` (`.dev.vars.*`, keys) and remove the stray empty `site/x`

## 3. Repository documents

- [x] 3.1 Add MIT `LICENSE`
- [x] 3.2 README section: code is MIT, book texts and illustrations are AI-generated and not MIT
- [x] 3.3 Add `SECURITY.md` (private vulnerability reporting) and `CONTRIBUTING.md`

## 4. Supply chain

- [x] 4.1 Pin every action in workflows by commit SHA; `persist-credentials: false`; read-only top-level permissions
- [x] 4.2 Add `.github/dependabot.yml` for npm (`site/`), uv (`publish/`) and GitHub Actions
- [x] 4.3 Add `.github/workflows/codeql.yml` for actions, JavaScript/TypeScript and Python

## 5. Site security headers

- [x] 5.1 Add pure `securityHeaders` (CSP, nosniff, Referrer-Policy, X-Frame-Options, Permissions-Policy, HSTS over HTTPS) with unit tests
- [x] 5.2 Apply it in the middleware to every Worker response, including 404, robots and sitemap
- [x] 5.3 Emit stylesheets as files so CSP forbids inline styles; add `public/_headers` for static assets
- [x] 5.4 Integration tests: headers on pages, 404, robots, sitemap and static assets; no inline styles; no HSTS over HTTP

## 6. Opening checklist and validation

- [x] 6.1 Write `docs/public-release.md`: visibility, secret scanning + push protection, private vulnerability reporting, ruleset for `main`, Actions settings (not applied)
- [x] 6.2 Run `openspec validate --all --strict`
