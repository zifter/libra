# Tasks

## 1. Adapter 15 migration

- [x] 1.1 Rebase the Dependabot branch (`@astrojs/cloudflare` 15.0.0) on `main` and read the failing CI log (no `cloudflare.config.ts`)
- [x] 1.2 Generate `site/cloudflare.config.ts` with `cf migrate`. Restore the `libra-sources` comment, make media vars depend on the mode, and remove `wrangler.jsonc` and `worker-configuration.d.ts`
- [x] 1.3 Add `cf` as a dev dependency. Switch `check` to `cf workers types`, `preview` to `astro preview` and `deploy` to `cf deploy --prebuilt`. Point the tsconfig at `.cloudflare/types`
- [x] 1.4 Integration setup: run `astro preview --ignore-lock` with `persistState` taken from `LIBRA_PERSIST_TO`. Make `seed-local.mjs` default to `.cloudflare/state`
- [x] 1.5 *Deploy site* workflow: `npx cf deploy --prebuilt` with the existing secrets
- [x] 1.6 Ignore `.cloudflare/` in git and gitleaks. Update the site README, the root README, `docs/public-release.md` and the `add-public-release-hygiene` scenarios

## 2. Tests

- [x] 2.1 Unit tests in `tests/unit/cloudflare-config.test.ts`: media domain outside development, `/dev-media` in development, only `libra-books` bound
- [x] 2.2 Run the existing integration tests (media domain, `/dev-media` 404 in production configuration) against `astro preview`
- [x] 2.3 Manual check: seed the local bucket, run `astro dev`, and see that a `/dev-media` cover returns `image/jpeg`. Run `cf deploy --prebuilt --dry-run` and check that the bindings are `BOOKS` (libra-books), `ASSETS`, `MEDIA_BASE_URL` (media domain) and `DEV_MEDIA` ("0")

## 3. Verification

- [x] 3.1 `npm ci`, `npm run check`, `npm test`, publish the fixture, `npm run test:integration`, `npm run build`
- [x] 3.2 Run `openspec validate --all --strict` and verify it passes

## Workflow follow-up

- After the merge, watch the *Deploy site* run on `main`: `cf deploy` succeeds and the smoke test passes.
