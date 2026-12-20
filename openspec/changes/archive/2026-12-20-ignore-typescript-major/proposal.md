# Proposal

## Why

Dependabot PR #7 (typescript 6.0.3 → 7.0.2 in `/site`) cannot pass CI.
`@astrojs/check` 0.9.12, the latest release, declares
`typescript "^5.0.0 || ^6.0.0"`, so `npm ci` fails with ERESOLVE. Forcing the
install does not help: `astro check` refuses to run with "astro check does not
currently support TypeScript 7.0". The only alternative Astro offers,
`@astrojs/ts-content-mapper`, is experimental and needs TypeScript 7.1 or
later. Without an ignore, Dependabot keeps reopening a pull request that
cannot pass.

## What Changes

- The npm `/site` entry in `.github/dependabot.yml` ignores
  `version-update:semver-major` for `typescript`. A comment there says why and
  asks for the entry to be removed once `@astrojs/check` supports TypeScript 7.
  Minor and patch updates of TypeScript 6 keep coming in the grouped PR.

Out of scope: moving type checking to `@astrojs/ts-content-mapper`. No later
change is planned yet; it can be proposed once TypeScript 7 support in Astro's
tooling is stable.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is dependency-update configuration only; site and publishing
behaviour do not change.

## Impact

- `.github/dependabot.yml` only. No external dependencies, Cloudflare
  resources or secrets.
- Dependabot closes PR #7 itself once the ignore is on `main`.
