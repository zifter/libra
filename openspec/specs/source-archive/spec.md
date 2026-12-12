# source-archive Specification

## Purpose

Keeps a private, complete copy of every published book folder so that the
library survives the loss of the machine where books are written.

## Requirements

### Requirement: Full folder archive on publish
Every successful publish SHALL store a compressed archive of the complete book folder, including working material, in the private bucket at `books/<id>/<content-hash>.tar.gz`. The archive MUST be written before any public object.

#### Scenario: Archive contains working material
- **WHEN** the fixture book is published
- **THEN** the private bucket holds an archive for it that contains `project.json`, `studio/comments.json` and the scene attempts

#### Scenario: Unchanged folder is not uploaded again
- **GIVEN** a book whose folder has not changed since its last publish
- **WHEN** it is published again
- **THEN** the archive key is the same and the archive is not uploaded again

### Requirement: Archive excludes local clutter
The archive SHALL skip symbolic links and operating-system clutter files (`.DS_Store`, `Thumbs.db`) and MUST NOT follow links outside the book folder.

#### Scenario: Symlink outside the book
- **GIVEN** a book folder containing a symbolic link to a file outside it
- **WHEN** the archive is built
- **THEN** the linked file is not in the archive

### Requirement: Sources are never public
The private bucket MUST have no public domain and no public development URL, and the site MUST have no binding to it.

#### Scenario: No public route to sources
- **WHEN** the deployed configuration is inspected
- **THEN** the private bucket has public access disabled and the Worker configuration does not reference it
