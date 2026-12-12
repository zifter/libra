# storefront Specification

## Purpose

The public pages that let a visitor discover books: the home page grouped by
genre and a page per book that leads into the reader.

## Requirements

### Requirement: Home page grouped by genre
The home page SHALL list every book in the catalog index in sections per genre, ordered by the genre dictionary's sort position, with books in a section ordered by title. Genres without books MUST NOT be shown.

#### Scenario: One book, one section
- **GIVEN** a catalog index with one `fairy-tale` book
- **WHEN** a visitor opens `/`
- **THEN** the page shows one genre section titled with the dictionary name for `fairy-tale`
- **AND** the section shows the book's cover, title and age and links to `/books/<id>`

#### Scenario: Empty catalog
- **GIVEN** the catalog index is missing or lists no books
- **WHEN** a visitor opens `/`
- **THEN** the page responds with status 200 and says that no books are published yet

### Requirement: Book page
`/books/<id>` SHALL show the book's cover, title, genre name, age, language and summary, and a link to the reader at `/books/<id>/read`.

#### Scenario: Published book
- **WHEN** a visitor opens `/books/<id>` for a published book
- **THEN** the page shows its title and summary and a link to `/books/<id>/read`

#### Scenario: Unknown book
- **WHEN** a visitor opens `/books/does-not-exist`
- **THEN** the response status is 404 and the page links back to `/`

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
