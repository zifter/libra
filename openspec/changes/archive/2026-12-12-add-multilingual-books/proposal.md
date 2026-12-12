# Proposal

## Why

A Libra book is one book that can be read in several languages. "The Ugly
Duckling" was published as two books, `the-ugly-duckling` (en) and
`the-ugly-duckling-ru` (ru), with the same 20 illustrations, so the home page
shows the same story twice and search engines see two unrelated books.
storybook-kit now keeps translations in one project (`translations` in
`project.json`, one external-assets edition directory with
`edition.<lang>.json` per language sharing `images/`). Libra must publish and
show all languages of a book under one book id.

## What Changes

- `publish/kit.lock.json` pins the kit commit with translations
  (`38f302f`); the audit then checks every language.
- `libra-publish check`/`publish` read `translations`: each language needs a
  valid distinct tag, title, summary and an edition whose scenes are exactly
  the primary scenes with the same illustrations. Every language's public
  edition document is stored in the one content-addressed edition folder next
  to the shared images.
- `book.json` keeps the primary `title`, `language`, `summary` and `edition`
  at the top level (old readers keep working) and adds `languages`: one entry
  per language with `language`, `title`, `summary` and `edition` (id, key,
  scenes). The catalog index keeps one entry per book with its languages.
- Site: one card per book on the home page (title in the visitor's language
  when the book has it); book page and reader with a language switcher;
  language URLs `/books/<id>?lang=<tag>` and `/books/<id>/read?lang=<tag>`
  (the primary language at the bare URL); the bare URL redirects to the
  visitor's `Accept-Language` when it matches another language of the book;
  `hreflang` alternates, canonical per language, sitemap entries per language.
- Records without `languages` (every book published before this change) keep
  working as single-language books.
- Fixture `moon-lantern` gets an English translation built with the pinned kit,
  so CI covers the multilingual path end to end.

Out of scope: per-language covers, translating the site UI (stays Russian),
remembering a visitor's language choice in a cookie, and the content migration
of "The Ugly Duckling" (an owner operation with `libra-publish` after this
change is deployed: publish the merged book, then `unpublish
the-ugly-duckling-ru`).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `book-package`: book record lists the languages; edition folder holds one
  public edition document per language with shared images.
- `publishing`: readiness check covers translations.
- `storefront`: one card per book; book page language switcher and
  negotiation.
- `reader`: reader per language with a switcher.
- `delivery`: hreflang, canonical and sitemap per language; `Vary:
  Accept-Language` on negotiated pages.

## Impact

- `publish/src/libra_publish/{check,package,cli}.py`, tests, README.
- `site/src/lib/catalog.ts`, `seo.ts`, pages, `Base.astro`, tests.
- `fixtures/library/moon-lantern` (English translation, rebuilt edition).
- External dependency: storybook-kit commit `38f302f` (merged in
  zifter/storybook-kit#4). No new Cloudflare resources.
