# Libra

Public library of illustrated books made with
[storybook-kit](https://github.com/zifter/storybook-kit): <https://libra.zifter.dev>.

```
library/<id>/ (kit book) ──publish──▶ R2 libra-sources  (private full-folder archive)
                                  └─▶ R2 libra-books    (public allow-list, libra-media.zifter.dev)
                                          │ catalog/index.json, books/<id>/book.json, editions, covers
                                          ▼
                         Worker "libra" (Astro) ──▶ libra.zifter.dev
```

| Path | What |
| --- | --- |
| `openspec/` | Specs and changes. All work goes through OpenSpec changes. |
| `publish/` | `libra-publish` — Python command that checks and publishes a book. See [publish/README.md](publish/README.md). |
| `site/` | Astro site on Cloudflare Workers. See [site/README.md](site/README.md). |
| `catalog/genres.json` | Genre ids (the kit vocabulary) with Russian/English names and order. |
| `fixtures/library/moon-lantern/` | Fixture book in the kit format, including private working material. |

## Development workflow

Every change follows OpenSpec: `openspec new change <name>` → proposal, delta
specs with scenarios, design, tasks → implementation →
`npx @fission-ai/openspec@2.4.0 validate --all --strict` → archive after merge.
Do not edit `openspec/specs/` by hand; specs come from archived deltas.

## Cloudflare resources

| Resource | Notes |
| --- | --- |
| R2 `libra-books` | Public via custom domain `libra-media.zifter.dev` only; r2.dev URL disabled. |
| R2 `libra-sources` | Private: no custom domain, r2.dev disabled, not bound to the Worker. |
| Worker `libra` | Custom domain `libra.zifter.dev`; binding `BOOKS` → `libra-books`. Deployed by GitHub Actions (below). |

## Deploy and publish from GitHub

- **Deploy site** (`.github/workflows/deploy.yml`): every push to `main` that
  touches `site/` or `catalog/genres.json`, or by hand. Tests, builds,
  `wrangler deploy`, smoke-tests the live domain.
- **Publish book** (`.github/workflows/publish.yml`, manual): `publish` a book
  folder committed to this repository (dry run by default) or `rebuild-index`.

Both run in the GitHub environment `production` (deployments from `main`
only):

| Name | Kind | What |
| --- | --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | variable | Cloudflare account id |
| `LIBRA_R2_ENDPOINT` | variable | `https://<account-id>.r2.cloudflarestorage.com` |
| `CLOUDFLARE_API_TOKEN` | secret | API token from the *Edit Cloudflare Workers* template, limited to this account and the zone `zifter.dev` |
| `LIBRA_R2_ACCESS_KEY_ID` | secret | Access Key ID of the R2 token (Object Read & Write on `libra-books`, `libra-sources`) |
| `LIBRA_R2_SECRET_ACCESS_KEY` | secret | Secret Access Key of the same R2 token |

Set a secret: `gh secret set <NAME> -R zifter/libra --env production` (prompts
for the value). Manual deploy from a laptop (`cd site && npm run deploy`)
remains possible but should be the exception.

## Publishing a book (owner)

1. Create an R2 API token (Cloudflare dashboard → R2 → Manage API tokens →
   *Object Read & Write*, restricted to the buckets `libra-books` and
   `libra-sources`). Keep the access key and secret outside the repository,
   for example in a password manager or a git-ignored `.env`.
2. Export the variables (the endpoint is
   `https://<account-id>.r2.cloudflarestorage.com`):

   ```sh
   export LIBRA_R2_ENDPOINT=...
   export LIBRA_R2_ACCESS_KEY_ID=...
   export LIBRA_R2_SECRET_ACCESS_KEY=...
   export LIBRA_KIT_DIR=~/proj/storybook-kit   # checked out at the commit in publish/kit.lock.json
   ```

3. In the book, build an external-assets edition with the kit and point
   `artifacts.edition` at it; fill `genre`, `age`, `language`, `summary` and
   `artifacts.cover`.
4. Publish:

   ```sh
   cd publish
   uv run libra-publish check   ~/proj/storybook-kit/library/<id>
   uv run libra-publish publish ~/proj/storybook-kit/library/<id> --dry-run
   uv run libra-publish publish ~/proj/storybook-kit/library/<id>
   ```

The book appears on the site within a minute (page cache), without a deploy.
