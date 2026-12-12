# Spec Delta

## ADDED Requirements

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
