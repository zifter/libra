# Proposal

## Why

The site was deployed by hand from a laptop with the owner's Wrangler login.
The owner wants production deploys to come from GitHub, so what runs on
`libra.zifter.dev` is always what is on `main`, and publishing that does not
need a local book folder (the index, books committed to this repository) can
run from GitHub as well.

## What Changes

- `.github/workflows/deploy.yml`: on push to `main` touching the site (or by
  hand), runs the site unit tests, builds and runs `wrangler deploy` in the
  `production` environment, then smoke-tests `/`, `/robots.txt`,
  `/sitemap.xml` on the live domain. One deploy at a time.
- `.github/workflows/publish.yml`: manual `workflow_dispatch` that runs
  `libra-publish publish <book in this repo>` (dry run by default) or
  `rebuild-index` against production R2 with the pinned kit. One publish at a
  time, so index rebuilds never overlap.
- Both workflows: actions pinned by commit SHA, `permissions: contents:
  read`, `persist-credentials: false`, secrets only from the `production`
  environment, which only `main` may deploy to. Inputs reach shell steps as
  environment variables, never interpolated into scripts.
- GitHub `production` environment with non-secret variables
  `CLOUDFLARE_ACCOUNT_ID` and `LIBRA_R2_ENDPOINT` (created).

Out of scope: publishing books that exist only on the owner's Mac (they are
published locally with `publish/bin/libra-publish-keychain`); preview deploys
for pull requests.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None: site and publish behaviour are unchanged (`skip_specs: true`).

## Impact

- New workflows; README deploy section.
- Owner action: GitHub secrets `CLOUDFLARE_API_TOKEN` (Workers deploy),
  `LIBRA_R2_ACCESS_KEY_ID` and `LIBRA_R2_SECRET_ACCESS_KEY` (R2 bucket token)
  in the `production` environment.
