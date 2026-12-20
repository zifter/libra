# Tasks

## 1. Dependabot

- [x] 1.1 Add the `typescript` semver-major ignore to the npm `/site` entry, with a comment to remove it once `@astrojs/check` supports TypeScript 7
- [x] 1.2 Check that `.github/dependabot.yml` still parses as YAML and that the ignore sits under the `/site` npm entry only

## 2. Verification

- [x] 2.1 No site or publish code changed, so no new automated tests are needed; CI runs the existing checks
- [x] 2.2 Run `openspec validate --all --strict` and verify it passes

## Workflow follow-up

- Once `@astrojs/check` (or its replacement) supports TypeScript 7, remove the ignore in a new change and take the TypeScript 7 update.
