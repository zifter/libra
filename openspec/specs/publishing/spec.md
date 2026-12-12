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
