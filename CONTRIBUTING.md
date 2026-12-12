# Contributing

Thanks for your interest in Libra. Issues and small pull requests are welcome;
for anything larger, open an issue first so we can agree on the approach.

## Workflow

- Changes go through [OpenSpec](https://github.com/Fission-AI/OpenSpec): add a
  change under `openspec/changes/` (proposal, delta specs with scenarios,
  tasks), implement it, and run
  `npx @fission-ai/openspec@2.4.0 validate --all --strict`.
- Site (`site/`): `npm ci`, `npm run check`, `npm test`, and
  `npm run test:integration` (see [site/README.md](site/README.md)).
- Publish script (`publish/`): `uv run python -m unittest discover -s tests -t .`
  (see [publish/README.md](publish/README.md)).
- CI must be green: tests, OpenSpec validation, secret scan and CodeQL.

## Secrets and private data

Never commit credentials, `.env` / `.dev.vars` files, Cloudflare account or
zone IDs, or local machine paths. Install the secret-scanning hook once:

```sh
pre-commit install   # runs gitleaks on every commit
```

The only book in the repository is the fixture under `fixtures/`; do not add
real books or their working material.

## Licence

By contributing you agree that your code is released under the
[MIT licence](LICENSE). Book texts and illustrations are not accepted through
pull requests.

Security issues: see [SECURITY.md](SECURITY.md), not the issue tracker.
