## ADDED Requirements

### Requirement: Reader in every language
`/books/<id>/read?lang=<tag>` SHALL render the edition of that language with the same scene anchors and illustrations as the primary reader, mark the text with that language, and offer a switcher to the reader in the book's other languages.

#### Scenario: English reader of a Russian book
- **GIVEN** a book in `ru` (primary) and `en` with scenes `S01`–`S03`
- **WHEN** a visitor opens `/books/<id>/read?lang=en`
- **THEN** the page shows the English headings and paragraphs in sections `S01`, `S02`, `S03` with `lang="en"`
- **AND** each image has the same `src` as in `/books/<id>/read`
- **AND** the page links to `/books/<id>/read?lang=ru`
