# book-package Specification

## Purpose

Defines what a published book is in the public bucket: its `book.json`, the
edition and cover keys, and the allow-list of files that may ever be public.

## Requirements

### Requirement: Public allow-list
The public bucket SHALL contain, per book, only: the book record `book.json`, the edition document `edition.json`, the edition's scene images, the cover image and cover thumbnails. Manuscript drafts, scene specs, prompts, attempts, render receipts, references, art book files, Studio comments, `story.md`, `review.md` and the raw `project.json` MUST NOT be uploaded to the public bucket.

#### Scenario: Working material stays private
- **GIVEN** a book folder that contains `studio/comments.json`, `references/`, `scenes/S01/attempts/` and `renders/`
- **WHEN** the book is published
- **THEN** the public bucket contains no object derived from those files
- **AND** every public object key for the book is a `book.json`, an `edition.json`, a scene image or a cover image

#### Scenario: Raw manifest is not published
- **WHEN** a book is published
- **THEN** no public object contains the book's `project.json` verbatim

### Requirement: Book record
Each published book SHALL have exactly one record at `books/<id>/book.json` with `schema_version` 1, `id`, `title`, `genre`, `age`, `language`, `summary`, `cover` (key, width, height), `edition` (id, key, scene count) and `published_at` (UTC ISO 8601). The record MUST point only at objects that already exist in the public bucket.

#### Scenario: Record describes the current edition
- **WHEN** a book is published
- **THEN** `books/<id>/book.json` contains the catalog fields from the book's manifest
- **AND** its `edition.key` and `cover.key` name objects that exist in the public bucket

### Requirement: Immutable edition keys
An edition SHALL be stored under `books/<id>/editions/<edition-id>/`, where `<edition-id>` is derived from the content of the edition document and its images. Objects under an edition key MUST never be overwritten with different content; a changed edition gets a new edition id.

#### Scenario: Changed text produces a new edition
- **GIVEN** a published book
- **WHEN** one paragraph of its edition changes and the book is published again
- **THEN** the new edition is stored under a different edition id
- **AND** the objects of the previous edition are unchanged

#### Scenario: Unchanged content keeps its edition id
- **WHEN** the same book content is published twice
- **THEN** both publishes produce the same edition id

### Requirement: Public edition document
The public `edition.json` SHALL keep only `schema_version`, `id`, `title`, `credit` and, per scene, `id`, `heading`, `alt`, `paragraphs`, `image`, `width` and `height`, with `image` relative to the edition folder. Any other field from the kit edition MUST be dropped.

#### Scenario: Unknown kit fields are dropped
- **GIVEN** a kit `edition.json` with an extra top-level field `html` and an extra scene field `notes`
- **WHEN** the book is published
- **THEN** the public `edition.json` contains neither `html` nor `notes`

### Requirement: Content-addressed cover
The cover SHALL be stored at `books/<id>/covers/<content-hash>.<ext>` with its pixel width and height recorded in `book.json`.

#### Scenario: Cover key follows content
- **WHEN** a book is republished with a different cover image
- **THEN** the new cover has a new key and `book.json` points to it
