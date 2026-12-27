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
| R2 `libra-books` | Public via custom domain `libra-media.zifter.dev` only; r2.dev URL disabled. CORS policy: `publish/r2-cors.json`. |
| R2 `libra-sources` | Private: no custom domain, r2.dev disabled, not bound to the Worker. |
| Worker `libra` | Custom domain `libra.zifter.dev`; binding `BOOKS` → `libra-books`. Deployed by GitHub Actions (below). |

## Deploy and publish from GitHub

- **Deploy site** (`.github/workflows/deploy.yml`): every push to `main` that
  touches `site/` or `catalog/genres.json`, or by hand. Tests, builds,
  `cf deploy`, smoke-tests the live domain.
- **Publish book** (`.github/workflows/publish.yml`, manual): `publish` a book
  folder committed to this repository (dry run by default) or `rebuild-index`.

Both run in the GitHub environment `production` (deployments from `main`
only):

| Name | Kind | What |
| --- | --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | secret | Cloudflare account id (a secret so it is masked in public Actions logs) |
| `LIBRA_R2_ENDPOINT` | secret | `https://<account-id>.r2.cloudflarestorage.com` (contains the account id) |
| `CLOUDFLARE_API_TOKEN` | secret | API token from the *Edit Cloudflare Workers* template, limited to this account and the zone `zifter.dev` |
| `LIBRA_R2_ACCESS_KEY_ID` | secret | Access Key ID of the R2 token (Object Read & Write on `libra-books`, `libra-sources`) |
| `LIBRA_R2_SECRET_ACCESS_KEY` | secret | Secret Access Key of the same R2 token |

Set a secret: `gh secret set <NAME> -R zifter/libra --env production` (prompts
for the value). Manual deploy from a laptop (`cd site && npm run deploy`)
remains possible but should be the exception.

## Publishing a book (owner)

1. R2 credentials (an R2 API token with *Object Read & Write* on
   `libra-books` and `libra-sources` only) live in the macOS login Keychain
   under the service `libra-r2`, never in the repository; see
   [publish/README.md#credentials](publish/README.md#credentials).
   `publish/bin/libra-publish-keychain` loads them and runs `libra-publish`.
2. Point `LIBRA_KIT_DIR` at a storybook-kit checkout at the release pinned in
   `publish/kit.lock.json` (`git checkout <tag>`; the tag must be fetched).
3. Make the book pass the kit's release check (storybook-kit v0.12.0 and
   later; `audit_project.py <book> --release --quiet`, the kit's
   `story-workflow/references/release.md`). Publishing runs it and refuses
   the book otherwise. In particular the book needs:
   - **a fresh-eyes review record for every selected scene image**
     (`renders/<job>/attempts/vNN.review.json`, written with the kit's
     `review_record.py start`/`compare` by another agent session than the one
     that generated the image, with faces and hands described and every check
     passed; `review_record.py check <book>` verifies them);
   - an `Emotion:` line with body language for every visible character in each
     scene spec, and a Must not show bullet ruling out the default face;
   - current approvals of every language (`approval.py record`) with a passing
     check, and an external-assets edition built from the approved words
     (`build_edition.py --release --external-assets`); point
     `artifacts.edition` at it and fill `genre`, `age`, `language`, `summary`
     and `artifacts.cover`. A book read in several languages is one folder
     with `translations` (title, summary, manuscript and `edition` per
     language, see the kit's `project.md#translations`), never a second book.

   Books already on the site stay published: nothing re-audits them (deploys
   and `rebuild-index` only read the stored `book.json` records). The check
   applies the next time a book is published, including a republish.
4. Publish:

   ```sh
   publish/bin/libra-publish-keychain check   ~/proj/storybook-kit/library/<id>
   publish/bin/libra-publish-keychain publish ~/proj/storybook-kit/library/<id> --dry-run
   publish/bin/libra-publish-keychain publish ~/proj/storybook-kit/library/<id>
   ```

The book appears on the site within a minute (page cache), without a deploy.

## Reading offline

The site is an installable app (PWA). A book that was opened, or saved with
"Сохранить на устройство" on its page, stays readable without a connection; see
[site/README.md](site/README.md#installable-app-and-offline-reading).

## Licence and book content

The code in this repository is released under the [MIT licence](LICENSE).

The books shown on the site — their texts and illustrations — are generated
with AI (via storybook-kit) and are **not** covered by the MIT licence. The
same applies to the fixture book in `fixtures/`, the only book content in this
repository, which exists for tests. All rights to book content are reserved;
do not reuse it on the assumption that it is MIT-licensed.

See [CONTRIBUTING.md](CONTRIBUTING.md) to contribute and
[SECURITY.md](SECURITY.md) to report a vulnerability.
