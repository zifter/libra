# Proposal

## Why

The repository `zifter/libra` is about to become public. Before that, it needs
guards that keep secrets and private data out of git, a clear licence split
between code and AI-generated book content, a way to report vulnerabilities,
supply-chain hygiene for dependencies and CI, and baseline browser security
headers on the public site.

## What Changes

- Secret scanning: gitleaks in CI on every push and pull request with a pinned
  version, a repository `.gitleaks.toml` that extends the default rules and
  allow-lists generated/lock files only, and a `pre-commit` hook that runs the
  same scanner locally.
- Repository documents: `LICENSE` (MIT, code only), a README section stating
  that book texts and illustrations are AI-generated and not MIT-licensed,
  `SECURITY.md` (GitHub private vulnerability reporting), `CONTRIBUTING.md`.
- Supply chain: Dependabot for npm (`site/`), pip/uv (`publish/`) and GitHub
  Actions; every third-party action pinned by commit SHA; workflows default
  to read-only `permissions`; CodeQL for JavaScript/TypeScript and Python.
- Secrets policy: no account or zone identifiers, tokens or local paths in the
  repo; deploy credentials only in the environment, GitHub Secrets or
  Cloudflare; `.gitignore` covers `.env*`, `.dev.vars*`, `.wrangler/`.
- Site security headers on every Worker response: CSP, `X-Content-Type-Options`,
  `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`, HSTS; the same
  headers for static assets through `_headers`.
- Owner checklist for opening the repository (`docs/public-release.md`):
  branch protection, secret scanning and push protection, private
  vulnerability reporting. Not applied by this change.

## Capabilities

### New Capabilities

- `repository-hygiene`: what the public repository guarantees about secrets,
  licensing, vulnerability reporting and CI supply chain.
- `site-security`: browser security headers served by the site.

### Modified Capabilities

None.

## Impact

- New files: `.gitleaks.toml`, `.pre-commit-config.yaml`, `LICENSE`,
  `SECURITY.md`, `CONTRIBUTING.md`, `.github/dependabot.yml`,
  `.github/workflows/{gitleaks,codeql}.yml`, `site/public/_headers`,
  `docs/public-release.md`.
- Changed: `.github/workflows/ci.yml` (actions pinned by SHA),
  `site/src/middleware.ts`, `.gitignore`, `README.md`.
- External dependencies: none in storybook-kit. The owner applies the GitHub
  settings from the checklist and keeps Cloudflare credentials in GitHub
  Secrets if CI deploys are added later.

Out of scope: changing repository visibility and applying GitHub settings
(owner, after approval); CI deployment of the Worker (a later delivery
change); rewriting git history (no leaks were found).
