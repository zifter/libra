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
| Worker `libra` | Custom domain `libra.zifter.dev`; binding `BOOKS` → `libra-books`. Deploy: `cd site && npm run deploy`. |

## Publishing a book (owner)

1. R2 credentials (an R2 API token with *Object Read & Write* on
   `libra-books` and `libra-sources` only) live in the macOS login Keychain
   under the service `libra-r2`, never in the repository; see
   [publish/README.md#credentials](publish/README.md#credentials).
   `publish/bin/libra-publish-keychain` loads them and runs `libra-publish`.
2. Point `LIBRA_KIT_DIR` at a storybook-kit checkout at the commit in
   `publish/kit.lock.json`.

3. In the book, build an external-assets edition with the kit and point
   `artifacts.edition` at it; fill `genre`, `age`, `language`, `summary` and
   `artifacts.cover`.
4. Publish:

   ```sh
   publish/bin/libra-publish-keychain check   ~/proj/storybook-kit/library/<id>
   publish/bin/libra-publish-keychain publish ~/proj/storybook-kit/library/<id> --dry-run
   publish/bin/libra-publish-keychain publish ~/proj/storybook-kit/library/<id>
   ```

The book appears on the site within a minute (page cache), without a deploy.
