# reader Specification

## Purpose

Libra's own reader that shows a book's current external-assets edition as a
readable, indexable page with separately served illustrations.

## Requirements

### Requirement: Reader renders the current edition
`/books/<id>/read` SHALL render the edition that the book's `book.json` currently points to as HTML: the title, the credit, a table of contents linking to every scene, and every scene in order with its heading, paragraphs and illustration.

#### Scenario: All scenes in order
- **GIVEN** a published book whose edition has scenes `S01`, `S02` and `S03`
- **WHEN** a visitor opens `/books/<id>/read`
- **THEN** the page contains the three scene headings in that order and their paragraphs as text

#### Scenario: Unknown book
- **WHEN** a visitor opens `/books/does-not-exist/read`
- **THEN** the response status is 404

### Requirement: Stable scene anchors
Each scene SHALL be addressable at `/books/<id>/read#<scene-id>` using the scene id from the edition, so links keep working across editions.

#### Scenario: Deep link to a scene
- **WHEN** a visitor opens `/books/<id>/read#S02`
- **THEN** the page has an element with id `S02` that contains that scene

### Requirement: Illustrations without layout shift
Scene images SHALL be loaded from the public media domain by URL, never embedded in the page, carry the edition's width and height and the scene's alt text, and load lazily except for the first scene.

#### Scenario: Image attributes
- **WHEN** the reader renders a scene with an image of 1600×1200 pixels
- **THEN** its `img` element has `width="1600"`, `height="1200"`, a non-empty `alt` and a `src` on the media domain

### Requirement: Readable on phones
The reader SHALL fit a 360 px wide viewport without horizontal scrolling, with illustrations scaled to the column width.

#### Scenario: Narrow screen
- **WHEN** the reader is opened in a 360 px wide viewport
- **THEN** no element is wider than the viewport

### Requirement: Untrusted edition text
All text from the edition SHALL be rendered as text, never as HTML.

#### Scenario: Markup in a paragraph
- **GIVEN** a paragraph containing `<script>alert(1)</script>`
- **WHEN** the reader renders it
- **THEN** the page shows the characters literally and contains no injected script element

### Requirement: Reader in every language
`/books/<id>/read?lang=<tag>` SHALL render the edition of that language with the same scene anchors and illustrations as the primary reader, mark the text with that language, and offer a switcher to the reader in the book's other languages.

#### Scenario: English reader of a Russian book
- **GIVEN** a book in `ru` (primary) and `en` with scenes `S01`–`S03`
- **WHEN** a visitor opens `/books/<id>/read?lang=en`
- **THEN** the page shows the English headings and paragraphs in sections `S01`, `S02`, `S03` with `lang="en"`
- **AND** each image has the same `src` as in `/books/<id>/read`
- **AND** the page links to `/books/<id>/read?lang=ru`
