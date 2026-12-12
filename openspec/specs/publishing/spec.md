# publishing Specification

## Purpose

The publish command takes one `library/<id>/` book folder made by
storybook-kit and makes it appear in the Libra catalog safely and repeatably.

## Requirements

### Requirement: Storefront readiness check
Before any upload, publish SHALL check that the manifest has `schema_version` 1, an `id` equal to the folder name, a title, valid catalog fields, an existing raster cover (`artifacts.cover`: jpg, png or webp) and an external-assets edition (`artifacts.edition`) whose scenes all have an existing image inside the edition folder. All problems MUST be reported together and nothing uploaded.

#### Scenario: Ready book passes
- **GIVEN** the fixture book
- **WHEN** publish runs the readiness check
- **THEN** no problems are reported

#### Scenario: Several problems reported at once
- **GIVEN** a book with no cover and an unknown genre
- **WHEN** publish runs
- **THEN** it exits with a non-zero status listing both problems
- **AND** no object is written to either bucket

#### Scenario: Missing scene image
- **GIVEN** an edition whose scene `S02` has `image` null
- **WHEN** publish runs
- **THEN** it fails naming scene `S02`

#### Scenario: Path escapes the book folder
- **GIVEN** a manifest whose `artifacts.cover` is `../other/cover.jpg`
- **WHEN** publish runs
- **THEN** it fails reporting that the path lies outside the book

### Requirement: Pinned kit audit
Publish SHALL run `audit_project.py` from a storybook-kit checkout whose commit equals the commit pinned in the Libra repository, with the audit arguments pinned alongside it, and fail if the checkout is at another commit or the audit fails.

#### Scenario: Kit checkout at another commit
- **GIVEN** a kit checkout whose HEAD differs from the pinned commit
- **WHEN** publish runs
- **THEN** it fails naming both commits before uploading anything

#### Scenario: Audit reports problems
- **WHEN** the kit audit exits with a non-zero status
- **THEN** publish fails, shows the audit output and uploads nothing

### Requirement: Upload order
Publish SHALL upload in this order: the source archive, the edition images and edition document, the cover, then `book.json`, then rebuild the catalog index. If any step fails, later steps MUST NOT run, so the published record never points at a missing object.

#### Scenario: Failure before the record
- **GIVEN** a previously published book
- **WHEN** a republish fails while uploading edition images
- **THEN** `books/<id>/book.json` still points at the previous edition and cover

### Requirement: Idempotent republishing
Publishing unchanged content again SHALL skip objects whose immutable keys already exist and leave the site showing the same edition. Publishing changed content SHALL switch `book.json` to the new edition.

#### Scenario: Second publish uploads nothing new
- **GIVEN** a book that was just published
- **WHEN** it is published again without changes
- **THEN** no image, edition or cover object is uploaded again

#### Scenario: Republish switches the edition
- **GIVEN** a published book
- **WHEN** a new edition is built and the book is published again
- **THEN** `book.json` and the catalog index point to the new edition

### Requirement: Cache headers on upload
Publish SHALL store scene images and covers with `Cache-Control: public, max-age=31536000, immutable`, and store `book.json`, `edition.json` and the catalog index with a `Cache-Control` that is not immutable and has a max-age of at most 300 seconds.

#### Scenario: Image headers
- **WHEN** a scene image is uploaded
- **THEN** its stored `Cache-Control` is `public, max-age=31536000, immutable` and its content type matches its format

#### Scenario: Record headers
- **WHEN** `book.json` is uploaded
- **THEN** its stored `Cache-Control` does not contain `immutable`

### Requirement: Credentials from the environment
Publish SHALL read the R2 endpoint, access key and secret only from environment variables and MUST fail with a message naming the missing variables when they are absent. Credentials MUST never be printed.

#### Scenario: Missing credentials
- **GIVEN** no R2 environment variables are set
- **WHEN** publish runs against R2
- **THEN** it fails before uploading and names the missing variables without printing any secret

### Requirement: Dry run
Publish SHALL support a dry run that performs every check and prints the objects it would write, without contacting either bucket.

#### Scenario: Dry run writes nothing
- **WHEN** publish runs with the dry-run option
- **THEN** it prints the planned keys and writes no object

### Requirement: Unpublish a book
`libra-publish unpublish <book-id>` SHALL delete every object under `books/<id>/` in the public bucket, and only those, then rebuild the catalog index from the listing. The record `books/<id>/book.json` MUST be deleted and the index rebuilt before the book's edition and cover objects are deleted. The command MUST reject an id that does not match the book id pattern without touching either bucket.

#### Scenario: Published book is removed
- **GIVEN** books `moon-lantern` and `moon` are published
- **WHEN** `unpublish moon-lantern` runs
- **THEN** no object under `books/moon-lantern/` remains in the public bucket
- **AND** every object of `moon` is still there
- **AND** the catalog index lists only `moon`

#### Scenario: Book that is not published
- **GIVEN** no object exists under `books/ghost/`
- **WHEN** `unpublish ghost` runs
- **THEN** it exits with status 0, deletes nothing and rebuilds the index

#### Scenario: Running twice
- **GIVEN** a book that was just unpublished
- **WHEN** `unpublish` runs again for it
- **THEN** it exits with status 0 and deletes nothing

#### Scenario: Invalid id
- **WHEN** `unpublish ../catalog` runs
- **THEN** it exits with a non-zero status and no object is deleted

### Requirement: Unpublish keeps the source archive by default
Unpublish SHALL keep the book's archive in the private bucket unless the purge-sources option is given, in which case every object under `books/<id>/` in the private bucket MUST be deleted as well.

#### Scenario: Default keeps sources
- **WHEN** a published book is unpublished without the purge-sources option
- **THEN** its archive is still in the private bucket

#### Scenario: Purge sources
- **WHEN** a published book is unpublished with the purge-sources option
- **THEN** no object under `books/<id>/` remains in the private bucket

### Requirement: Unpublish dry run
Unpublish SHALL support a dry run that lists the objects it would delete in each bucket and deletes or writes nothing, including the index.

#### Scenario: Dry run deletes nothing
- **GIVEN** a published book
- **WHEN** unpublish runs with the dry-run option
- **THEN** it prints the keys under `books/<id>/` and every object, including the catalog index, is unchanged

### Requirement: Unpublish from GitHub
The `Publish book` workflow SHALL offer an `unpublish` command taking a book id and a purge-sources choice (off by default), run it in the `production` environment, and refuse to run it from any ref other than `main`. Dry run MUST remain the default.

#### Scenario: Run from a branch
- **WHEN** the workflow is dispatched with `unpublish` from a branch other than `main`
- **THEN** it fails before contacting either bucket

### Requirement: Translations readiness check
When the manifest has `translations`, the readiness check SHALL also require for each translation: a canonical BCP 47 `language` different from the primary and from other translations, a non-empty `title`, a valid `summary` (the catalog summary rules) and an `edition` inside the book whose scenes have exactly the primary edition's scene IDs in the same order, each with an image byte-identical to the primary's. All problems MUST be reported together and nothing uploaded.

#### Scenario: Translation ready
- **GIVEN** the fixture book with its `en` translation
- **WHEN** publish runs the readiness check
- **THEN** no problems are reported and the book has languages `ru` and `en`

#### Scenario: Translation with a different illustration
- **GIVEN** a translation edition whose scene `S02` image differs from the primary `S02` image
- **WHEN** publish runs
- **THEN** it fails naming the translation and scene `S02` and uploads nothing

#### Scenario: Translation without edition or summary
- **GIVEN** a translation without `edition` and without `summary`
- **WHEN** publish runs
- **THEN** it fails listing both problems for that translation
