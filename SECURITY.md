# Security policy

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub:
**[Report a vulnerability](https://github.com/zifter/libra/security/advisories/new)**
(Security tab → *Report a vulnerability*). Do not open a public issue, pull
request or discussion for a security problem.

Include what is affected, steps to reproduce and the impact you expect. You
should get a first reply within 7 days. Once a fix is released we publish an
advisory and credit you unless you ask us not to.

## Scope

- The site at <https://libra.zifter.dev> and its code in `site/`.
- Public book objects at <https://libra-media.zifter.dev>, in particular any
  way to read files that are meant to stay private (prompts, references,
  drafts, the private source archive).
- The `libra-publish` script in `publish/`, including handling of credentials.
- CI workflows in `.github/`.

Out of scope: denial-of-service and volumetric tests, social engineering,
findings in Cloudflare or GitHub themselves (report those to the vendor), and
the content of the books.

Only the latest commit on `main` is supported.
