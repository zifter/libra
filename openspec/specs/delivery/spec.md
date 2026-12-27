# delivery Specification

## Purpose

How Libra reaches visitors and search engines: domains, HTTP caching,
indexing signals and page metadata.

## Requirements

### Requirement: Domains
The site SHALL be served at `https://libra.zifter.dev` and public book objects at `https://libra-media.zifter.dev/<key>`.

#### Scenario: Media URL
- **WHEN** the site renders an image for key `books/<id>/covers/<hash>.jpg`
- **THEN** the image URL is `https://libra-media.zifter.dev/books/<id>/covers/<hash>.jpg`

### Requirement: HTML caching
HTML pages SHALL be sent with a `Cache-Control` of at most 300 seconds and MUST NOT be marked immutable.

#### Scenario: Home page headers
- **WHEN** `/` is requested
- **THEN** the response `Cache-Control` has a max-age of at most 300 and does not contain `immutable`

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

### Requirement: Non-production hosts are not indexed
Responses served on any host other than `libra.zifter.dev` SHALL carry `X-Robots-Tag: noindex` and their `robots.txt` MUST disallow all paths.

#### Scenario: Preview host
- **WHEN** a page is requested on a `workers.dev` host
- **THEN** the response has `X-Robots-Tag: noindex`

### Requirement: Page metadata
Every page SHALL have a unique `<title>`, a meta description, a canonical URL on `https://libra.zifter.dev`, and Open Graph `og:title`, `og:description`, `og:url` and `og:type`. Book and reader pages SHALL use the book's summary as description, its cover as `og:image`, and its language as the `lang` of the book content.

#### Scenario: Book page metadata
- **WHEN** `/books/<id>` is requested
- **THEN** the page has `og:title` equal to the book title, `og:image` equal to the absolute cover URL, and `link rel="canonical"` with `https://libra.zifter.dev/books/<id>`

### Requirement: Unknown paths
Unknown paths SHALL respond with status 404, a page linking to `/`, and `noindex` robots meta.

#### Scenario: Not found
- **WHEN** `/no-such-page` is requested
- **THEN** the response status is 404 and the page has `<meta name="robots" content="noindex">`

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

### Requirement: Media in local development
Only the local development server SHALL link images on `/dev-media` and serve them from the local copy of the public bucket. Every built, previewed or deployed Worker MUST link images on `https://libra-media.zifter.dev` and MUST NOT serve `/dev-media`.

#### Scenario: Development server
- **GIVEN** the fixture book seeded into the local bucket
- **WHEN** the home page is requested from `astro dev`
- **THEN** the cover links `/dev-media/books/<id>/covers/<hash>.jpg` and that URL returns the image

#### Scenario: Built Worker
- **WHEN** the production build is served locally or deployed
- **THEN** images link `https://libra-media.zifter.dev/` and `/dev-media/<key>` responds with status 404

### Requirement: Media is readable by the site across origins
The media domain SHALL allow cross-origin `GET` and `HEAD` requests from `https://libra.zifter.dev` and from no other origin.

#### Scenario: Request from the site
- **WHEN** an illustration is requested with `Origin: https://libra.zifter.dev`
- **THEN** the response has `Access-Control-Allow-Origin: https://libra.zifter.dev`

#### Scenario: Request from another origin
- **WHEN** an illustration is requested with `Origin: https://example.com`
- **THEN** the response has no `Access-Control-Allow-Origin`
