# Design

## Context

The kit's multilingual project keeps the primary language at the top level of
`project.json` and adds `translations[]` with `language`, `title`, `summary`,
`manuscript` and `edition` (`editions/vNN/edition.<lang>.json`). Every
edition manifest is a complete schema-1 edition with the same image paths.
Libra publishes a content-addressed edition folder per book, `book.json` per
book, and an index rebuilt from all records. The site reads them per request.

## Decisions

- **One edition id for all languages.** The edition id hashes every language's
  public edition document plus the images, so a change in any language yields
  a new immutable folder `books/<id>/editions/<edition-id>/` holding
  `edition.json` (primary), `edition.<lang>.json` per translation and the
  shared `images/`. Images are uploaded once.
- **Shared illustrations are enforced at publish.** Each translation edition
  must have exactly the primary scene IDs in order, and each scene image must
  be byte-identical to the primary's. Otherwise check fails; nothing is
  uploaded.
- **Record shape is additive.** Top-level `title`, `language`, `summary`,
  `edition` stay the primary language, so an older site build (and any old
  reader) shows the primary language. `languages` lists every language, the
  primary first. The site treats a record without `languages` as one language
  built from the top-level fields.
- **The public edition document gains `language`.** The allow-list stays
  otherwise the same (no `translations`, no `html`).
- **URLs: query parameter, primary at the bare URL.** `/books/<id>` and
  `/books/<id>/read` show the primary language; `?lang=<tag>` shows another.
  `?lang=<primary>` is accepted (the switcher always links explicitly) and its
  canonical is the bare URL. An unknown `?lang` redirects (302) to the bare
  URL. A query parameter keeps every existing URL and the reader's scene
  anchors valid; a path segment would also work but adds routes for no gain.
- **Negotiation by redirect.** A request to a bare URL of a multilingual book
  without `?lang` whose `Accept-Language` best matches a non-primary language
  of the book gets a 302 to `?lang=<tag>`; otherwise the primary page. Both
  carry `Vary: Accept-Language`. Content at every URL is therefore fixed,
  which keeps canonical and hreflang honest; crawlers (no Accept-Language)
  see the primary language. Matching: language ranges in q order, exact tag
  first, then a range and a tag that share the primary subtag (`ru-RU` ↔ `ru`).
- **Home page.** One card per book. Its title and link follow the visitor's
  negotiated language when the book has it (with `Vary: Accept-Language`), and
  the card lists the language codes when there are several. Sorting uses the
  displayed title.
- **Indexing.** Each language page has `link rel=alternate hreflang=<tag>` for
  every language plus `x-default` (the bare URL), and its own canonical. The
  sitemap lists book and reader URLs for every language.

## Risks / Trade-offs

- [The same title in two scripts sorts differently per visitor] → acceptable;
  sorting is by the title the visitor sees.
- [A visitor whose browser prefers Russian but who wants the English original
  from a bare link is redirected] → the switcher links to `?lang=en`
  explicitly and is on every page.
