# Tasks

## 1. Workflows

- [x] 1.1 Add `deploy.yml` (push to main on site paths + manual, production environment, SHA-pinned actions, read-only permissions, smoke test) and verify it parses (`gh workflow view` after push)
- [x] 1.2 Add `publish.yml` (manual, publish or rebuild-index, dry run by default, inputs passed via env and validated) and verify it parses
- [x] 1.3 Create the `production` environment restricted to `main` with variables `CLOUDFLARE_ACCOUNT_ID`, `LIBRA_R2_ENDPOINT` and verify with `gh variable list --env production`
- [x] 1.4 Document deploy and secrets in the README

## 2. Verification after the owner sets the secrets

- [ ] 2.1 Run the deploy workflow on `main` and verify it deploys and the smoke test passes
- [ ] 2.2 Run the publish workflow with the fixture (dry run, then real) and verify `libra-sources` holds the archive and private files are 404 on `libra-media.zifter.dev`
- [x] 2.3 Run `openspec validate --all --strict` and verify it passes

## Workflow follow-up

- Archive the change after merge and after 2.1–2.2 pass.
