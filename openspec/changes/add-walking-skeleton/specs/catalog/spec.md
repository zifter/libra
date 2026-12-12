# Spec Delta

## Purpose

Defines the catalog metadata of a book, the closed genre dictionary, and the
catalog index that the site reads, rebuilt in full from the published records.

## ADDED Requirements

### Requirement: Catalog fields
A book SHALL be catalogued with `genre` (a key of the genre dictionary), `age` (`N+` or `N-M` with whole years, N < M), `language` (a BCP 47 tag such as `ru` or `en-GB`) and a non-empty `summary` of at most 500 characters, all read from the top level of the book's `project.json`.

#### Scenario: Valid catalog fields
- **GIVEN** a manifest with `genre` `fairy-tale`, `age` `4+`, `language` `ru` and a two-sentence summary
- **WHEN** the catalog fields are checked
- **THEN** no catalog problem is reported

#### Scenario: Malformed age
- **GIVEN** a manifest with `age` `for kids`
- **WHEN** the catalog fields are checked
- **THEN** a problem naming the `age` field is reported

### Requirement: Closed genre dictionary
Genres SHALL come from one dictionary kept in the Libra repository, mapping a kebab-case key to a display name per site language and a sort position. Publishing and the site MUST use the same dictionary.

#### Scenario: Unknown genre is rejected
- **GIVEN** a manifest with `genre` `cyberpunk` that is not in the dictionary
- **WHEN** the catalog fields are checked
- **THEN** a problem naming the unknown genre and listing the allowed keys is reported

#### Scenario: Site shows the dictionary name
- **WHEN** the home page shows a book with genre `fairy-tale`
- **THEN** the section heading is the dictionary's display name for that genre, not the key

### Requirement: Index rebuilt from listing
The catalog index `catalog/index.json` SHALL be produced only by listing every `books/<id>/book.json` in the public bucket and writing the complete result. It MUST never be produced by reading the previous index and amending it.

#### Scenario: Index reflects every record
- **GIVEN** the public bucket holds records for books `a` and `b` and an index that only lists `a`
- **WHEN** the index is rebuilt
- **THEN** the index lists exactly `a` and `b`

#### Scenario: Stale entry disappears
- **GIVEN** an index that lists book `c` whose `book.json` no longer exists
- **WHEN** the index is rebuilt
- **THEN** the index does not list `c`

### Requirement: Index rebuild settles concurrent publishes
After writing the index, the rebuild SHALL list the records again and rebuild once more if the set of records changed, up to a bounded number of attempts, and report failure if it does not settle.

#### Scenario: Record added during rebuild
- **GIVEN** another publish writes a new `book.json` after the first listing
- **WHEN** the rebuild finishes
- **THEN** the written index includes that book
