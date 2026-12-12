# catalog Specification

## Purpose

Defines the catalog metadata of a book, the closed genre dictionary, and the
catalog index that the site reads, rebuilt in full from the published records.

## Requirements

### Requirement: Catalog fields
A book SHALL be catalogued with `genre` (an id of the genre dictionary), `age` (`N+` or `N-M`, integers 0–18 without leading zeros, N < M), `language` (a BCP 47 tag in canonical case such as `ru` or `en-GB`) and `summary` (one non-empty paragraph of at most 400 characters), read from the top level of `project.json` as defined by storybook-kit.

#### Scenario: Valid catalog fields
- **GIVEN** a manifest with `genre` `fairy-tale`, `age` `4+`, `language` `ru` and a two-sentence summary
- **WHEN** the catalog fields are checked
- **THEN** no catalog problem is reported

#### Scenario: Malformed age
- **GIVEN** a manifest with `age` `for kids` or `3-19`
- **WHEN** the catalog fields are checked
- **THEN** a problem naming the `age` field is reported

### Requirement: Closed genre dictionary
Genre ids SHALL be exactly the storybook-kit genre vocabulary at the pinned kit commit. Libra keeps one dictionary that adds a display name per site language and a sort position to each id; publishing and the site MUST use that same dictionary.

#### Scenario: Unknown genre is rejected
- **GIVEN** a manifest with `genre` `cyberpunk` that is not in the dictionary
- **WHEN** the catalog fields are checked
- **THEN** a problem naming the unknown genre and listing the allowed ids is reported

#### Scenario: Dictionary follows the kit
- **GIVEN** the kit vocabulary at the pinned commit
- **WHEN** Libra's tests run against that kit checkout
- **THEN** the set of ids in Libra's dictionary equals the kit's set of ids

#### Scenario: Site shows the dictionary name
- **WHEN** the home page shows a book with genre `fairy-tale`
- **THEN** the section heading is the dictionary's display name for that genre, not the id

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
