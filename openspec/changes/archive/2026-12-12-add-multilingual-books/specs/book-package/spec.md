## MODIFIED Requirements

### Requirement: Public allow-list
The public bucket SHALL contain, per book, only: the book record `book.json`, the edition documents (`edition.json` and one `edition.<lang>.json` per translation), the edition's scene images, the cover image and cover thumbnails. Manuscript drafts, scene specs, prompts, attempts, render receipts, references, art book files, Studio comments, `story.md`, `review.md` and the raw `project.json` MUST NOT be uploaded to the public bucket.

#### Scenario: Working material stays private
- **GIVEN** a book folder that contains `studio/comments.json`, `references/`, `scenes/S01/attempts/` and `renders/`
- **WHEN** the book is published
- **THEN** the public bucket contains no object derived from those files
- **AND** every public object key for the book is a `book.json`, an edition document, a scene image or a cover image

#### Scenario: Raw manifest is not published
- **WHEN** a book is published
- **THEN** no public object contains the book's `project.json` verbatim

### Requirement: Book record
Each published book SHALL have one record at `books/<id>/book.json` with `schema_version` 1, `id`, `title`, `genre`, `age`, `language`, `summary`, `cover` (key, width, height), `edition` (id, key, scenes), `languages` and `published_at`. Top-level `title`, `language`, `summary` and `edition` describe the primary language; `languages` lists every language, primary first, each with `language`, `title`, `summary` and `edition`. The record MUST point only at existing public objects.

#### Scenario: Record describes the current edition
- **WHEN** a book is published
- **THEN** `books/<id>/book.json` contains the catalog fields from the book's manifest
- **AND** its `edition.key` and `cover.key` name objects that exist in the public bucket

#### Scenario: Book with a translation
- **GIVEN** a book with primary language `ru` and an `en` translation
- **WHEN** it is published
- **THEN** `book.json` has `language` `ru` and the Russian title and summary at the top level
- **AND** `languages` is `ru` then `en`, the `en` entry has the English title and summary and an `edition.key` ending in `edition.en.json` in the same edition folder as the primary

### Requirement: Public edition document
Each public edition document SHALL keep only `schema_version`, `id`, `language`, `title`, `credit` and, per scene, `id`, `heading`, `alt`, `paragraphs`, `image`, `width` and `height`, with `image` relative to the edition folder. Any other field from the kit edition MUST be dropped.

#### Scenario: Unknown kit fields are dropped
- **GIVEN** a kit `edition.json` with extra top-level fields `html` and `translations` and an extra scene field `notes`
- **WHEN** the book is published
- **THEN** the public `edition.json` contains none of `html`, `translations` or `notes`

## ADDED Requirements

### Requirement: Languages share one edition folder
All languages of a book SHALL be stored in one edition folder whose edition id is derived from every language's edition document and the images. Scene images SHALL be stored once and referenced by every language.

#### Scenario: Changed translation produces a new edition
- **GIVEN** a published book with an `en` translation
- **WHEN** one English paragraph changes and the book is published again
- **THEN** every language's edition document is stored under a new edition id

#### Scenario: Images stored once
- **WHEN** a book with three scenes and one translation is published
- **THEN** its edition folder holds three images, `edition.json` and `edition.en.json`
