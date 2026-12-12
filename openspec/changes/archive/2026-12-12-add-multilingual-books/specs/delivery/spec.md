## MODIFIED Requirements

### Requirement: Search-engine indexing
The production site SHALL serve `/robots.txt` that allows crawling and names the sitemap, and `/sitemap.xml` listing `/`, and every book page and reader page from the catalog index in every language of the book with absolute `https://libra.zifter.dev` URLs.

#### Scenario: Sitemap lists the book
- **GIVEN** a catalog with book `moon-lantern`
- **WHEN** `/sitemap.xml` is requested
- **THEN** it lists `https://libra.zifter.dev/books/moon-lantern` and `https://libra.zifter.dev/books/moon-lantern/read`

#### Scenario: Robots
- **WHEN** `/robots.txt` is requested on the production host
- **THEN** it allows all paths and contains `Sitemap: https://libra.zifter.dev/sitemap.xml`

#### Scenario: Sitemap lists every language
- **GIVEN** book `moon-lantern` in `ru` (primary) and `en`
- **WHEN** `/sitemap.xml` is requested
- **THEN** it also lists `https://libra.zifter.dev/books/moon-lantern?lang=en` and `https://libra.zifter.dev/books/moon-lantern/read?lang=en`

## ADDED Requirements

### Requirement: Language alternates
Book and reader pages of a book with several languages SHALL link every language version with `link rel="alternate" hreflang="<tag>"` plus `hreflang="x-default"` for the URL without `lang`. The canonical URL SHALL be the page's own language URL, the URL without `lang` for the primary language. Responses whose content or redirect depends on `Accept-Language` SHALL carry `Vary: Accept-Language`.

#### Scenario: Alternates on the English page
- **GIVEN** book `moon-lantern` in `ru` (primary) and `en`
- **WHEN** `/books/moon-lantern?lang=en` is requested
- **THEN** the canonical is `https://libra.zifter.dev/books/moon-lantern?lang=en`
- **AND** the page has alternates `hreflang="ru"` to `https://libra.zifter.dev/books/moon-lantern`, `hreflang="en"` to `https://libra.zifter.dev/books/moon-lantern?lang=en` and `hreflang="x-default"` to `https://libra.zifter.dev/books/moon-lantern`

#### Scenario: Explicit primary language
- **WHEN** `/books/moon-lantern?lang=ru` is requested
- **THEN** the page is the Russian page with canonical `https://libra.zifter.dev/books/moon-lantern`
