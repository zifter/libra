# Proposal

## Why

`libra-publish` needs an R2 API token. The owner asked that the secret never
live in the repository, shell history or chat, and that the way publish gets
it is documented. The Cloudflare login that Wrangler uses cannot create API
tokens, so the owner creates the token in the dashboard once and it has to be
kept somewhere safe on the publishing Mac.

## What Changes

- `publish/bin/libra-publish-keychain`: reads `endpoint`, `access-key-id` and
  `secret-access-key` from the macOS login Keychain (service `libra-r2`) into
  its own environment and runs `libra-publish` with the same arguments.
  Variables that are already set take precedence.
- README sections on creating, storing and rotating the bucket-scoped token.

Out of scope: other secret stores (1Password, CI secrets) — added when
publishing moves off the owner's Mac.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. `libra-publish` still reads credentials only from the environment, as
the `publishing` spec requires; this change only adds a launcher and docs, so
it sets `skip_specs: true`.

## Impact

- New file `publish/bin/libra-publish-keychain`; `README.md`,
  `publish/README.md`.
- Owner action: create an R2 Account API token (Object Read & Write on
  `libra-books`, `libra-sources`) and store its two values in the Keychain.
