# Proposal

## Why

Dependabot PR #15 bumps `@astrojs/cloudflare` from 14.4.11 to 15.0.0 and fails
CI. Version 15 builds with v2 of `@cloudflare/vite-plugin` and deploys with
the `cf` CLI. It reads the Worker configuration only from
`cloudflare.config.ts`, and its build fails when a `wrangler.jsonc` exists
without one. The build output moves from `dist/` (with
`dist/server/wrangler.json`) to `.cloudflare/output/v1/`, so `wrangler dev` and
`wrangler deploy` no longer have a configuration to run. The dev, test and
deploy commands therefore have to move to the new toolchain together with the
version bump.

## What Changes

- `site/cloudflare.config.ts` (from `cf migrate`) replaces `site/wrangler.jsonc`.
  It has the same Worker name, compatibility date and flags, custom domain,
  `workers.dev`/preview URL settings, observability, `BOOKS` → `libra-books`
  binding (still no `libra-sources`), assets and plain-text vars. It still
  has no account ID.
- The config is mode-dependent. `astro dev` (mode `development`) sets
  `MEDIA_BASE_URL=/dev-media` and `DEV_MEDIA=1`, so images come from the local
  bucket. Every other mode uses `https://libra-media.zifter.dev` and
  `DEV_MEDIA=0`. This replaces the `--var` flags that were passed to
  `wrangler dev`.
- Generated `env` types move from the committed `worker-configuration.d.ts`
  (`wrangler types`) to the git-ignored `.cloudflare/types` (`cf workers types`
  and builds).
- `npm run preview` is `astro build && astro preview` (workerd).
  `npm run deploy` and the *Deploy site* workflow use
  `cf deploy --prebuilt`. The workflow takes the same
  `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` secrets.
- The integration tests serve the build with `astro preview --ignore-lock`.
  Local R2 state comes from the `LIBRA_PERSIST_TO` directory, which the
  adapter's `persistState` reads.
- `scripts/seed-local.mjs` seeds `.cloudflare/state` by default. It still uses
  `wrangler r2 object put`, because `cf r2 objects put` cannot set
  `Cache-Control` on remote uploads. Wrangler stays a dev dependency for that
  one use only.
- `cf` is added as a dev dependency. `.cloudflare/` is git-ignored and
  excluded from gitleaks. The READMEs and `docs/public-release.md` are
  updated.

Out of scope: TypeScript 7 (Dependabot PR #7). `@astrojs/check` 0.9.12 (the
latest) declares `typescript@^5 || ^6`, so that update waits for an Astro
release. Replacing Wrangler in `seed-local.mjs` waits until `cf` can set object
metadata. No later change is planned for either yet.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery`: adds "Media in local development". It states that only the
  local development server serves images from the local bucket, and that
  every built or deployed Worker links the media domain.

## Impact

- `site/cloudflare.config.ts` (new), `site/wrangler.jsonc` and
  `site/worker-configuration.d.ts` (removed), `site/astro.config.mjs`,
  `site/package.json`, `site/package-lock.json`, `site/tsconfig.json`,
  `site/tests/integration/setup.ts`, new
  `site/tests/unit/cloudflare-config.test.ts`, `site/scripts/seed-local.mjs`,
  `site/README.md`, `.github/workflows/deploy.yml`, `.gitignore`,
  `.gitleaks.toml`, `README.md`, `docs/public-release.md`.
- The pending change `add-public-release-hygiene` has a scenario that reads
  `site/wrangler.jsonc`. It now reads `site/cloudflare.config.ts`, and its
  ignored-files scenario also covers `site/.cloudflare/`.
- External: there are no new Cloudflare resources or secrets. The existing API
  token deploys through the same Workers API. The first deploy from `main`
  after the merge must be watched (*Deploy site* plus its smoke test).
