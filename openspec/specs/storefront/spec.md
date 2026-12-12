# storefront Specification

## Purpose

The public pages that let a visitor discover books: the home page grouped by
genre and a page per book that leads into the reader.

## Requirements

### Requirement: Home page grouped by genre
The home page SHALL list every book in the catalog index once, in sections per genre, ordered by the genre dictionary's sort position, with books in a section ordered by the displayed title. A book with several languages SHALL be shown as one card whose title is in the language chosen for the visitor and which names the book's languages. Genres without books MUST NOT be shown.

#### Scenario: One book, one section
- **GIVEN** a catalog index with one `fairy-tale` book
- **WHEN** a visitor opens `/`
- **THEN** the page shows one genre section titled with the dictionary name for `fairy-tale`
- **AND** the section shows the book's cover, title and age and links to `/books/<id>`

#### Scenario: Empty catalog
- **GIVEN** the catalog index is missing or lists no books
- **WHEN** a visitor opens `/`
- **THEN** the page responds with status 200 and says that no books are published yet

#### Scenario: Book in two languages
- **GIVEN** a catalog with one book in `ru` (primary) and `en`
- **WHEN** a visitor whose browser prefers English opens `/`
- **THEN** the page shows one card for the book with the English title linking to `/books/<id>?lang=en`, naming both languages

### Requirement: Book page
`/books/<id>` SHALL show the book's cover, title, genre name, age, language and summary, and a link to the reader, in the selected language. A book with several languages SHALL show a language switcher linking to the page in each language.

#### Scenario: Published book
- **WHEN** a visitor opens `/books/<id>` for a published book
- **THEN** the page shows its title and summary and a link to `/books/<id>/read`

#### Scenario: Unknown book
- **WHEN** a visitor opens `/books/does-not-exist`
- **THEN** the response status is 404 and the page links back to `/`

#### Scenario: Switch language
- **GIVEN** a book in `ru` (primary) and `en`
- **WHEN** a visitor opens `/books/<id>?lang=en`
- **THEN** the page shows the English title and summary, links to `/books/<id>/read?lang=en`, and the switcher links to `/books/<id>?lang=ru`

### Requirement: Catalog read at request time
Pages SHALL read the catalog from the public bucket when they are requested, so a book published after the last site deployment appears, and a book unpublished after it disappears, without redeploying the site.

#### Scenario: New book without redeploy
- **GIVEN** a deployed site
- **WHEN** a book is published and its index rebuilt
- **THEN** the home page lists the book within the pages' cache lifetime, without a new deployment

#### Scenario: Unpublished book without redeploy
- **GIVEN** a deployed site showing a book
- **WHEN** the book is unpublished
- **THEN** within the pages' cache lifetime the home page and sitemap no longer list it and `/books/<id>` responds with status 404, without a new deployment

### Requirement: Language selection
A book page or reader URL with `?lang=<tag>` SHALL show that language when the book has it, and redirect to the URL without `lang` when it does not. Without `lang`, a book with several languages SHALL redirect to `?lang=<tag>` when the visitor's `Accept-Language` best matches a non-primary language of the book, and otherwise show the primary language. A record without `languages` SHALL be shown as a single-language book.

#### Scenario: Accept-Language matches the translation
- **GIVEN** a book in `ru` (primary) and `en`
- **WHEN** a visitor with `Accept-Language: en-US,en;q=0.9` opens `/books/<id>`
- **THEN** the response is a redirect to `/books/<id>?lang=en` with `Vary: Accept-Language`

#### Scenario: No matching language
- **WHEN** a visitor with `Accept-Language: de` opens `/books/<id>`
- **THEN** the page shows the primary language with status 200

#### Scenario: Unknown language parameter
- **WHEN** a visitor opens `/books/<id>?lang=fr` for a book without French
- **THEN** the response redirects to `/books/<id>`

#### Scenario: Record from before translations
- **GIVEN** a `book.json` without `languages`
- **WHEN** a visitor opens the book page and reader
- **THEN** they show the top-level title, summary and edition without a language switcher
