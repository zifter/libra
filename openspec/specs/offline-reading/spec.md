# offline-reading Specification

## Purpose

Reading without a connection: which books stay on the device, how fresh they
are, and how much space they may take.

## Requirements

### Requirement: Opened books are readable offline
Opening a reader page SHALL store that edition's text, all its illustrations, its styles and the book page in the same language on the device. With the browser's data saver on, only illustrations that were shown are stored.

#### Scenario: Reload without a connection
- **GIVEN** a visitor opened `/books/<id>/read` and its illustrations were stored
- **WHEN** the connection is lost and the page is reloaded
- **THEN** the reader shows every scene with its text and illustration

#### Scenario: English edition
- **GIVEN** a visitor opened `/books/<id>/read?lang=en`
- **WHEN** the same URL is opened offline
- **THEN** the reader shows the English text and all illustrations

#### Scenario: First visit
- **GIVEN** a visitor without the service worker opens a reader page directly
- **WHEN** the service worker has started
- **THEN** that book is stored without opening it again

### Requirement: Offline copies respect the language
A request for a language offline SHALL be answered only with a copy in that language. A URL without `lang` SHALL show the most recently opened stored language.

#### Scenario: Language not stored
- **GIVEN** only the Russian edition of a book is stored
- **WHEN** `/books/<id>/read?lang=en` is opened offline
- **THEN** the offline page is shown, not the Russian text

### Requirement: Offline page
A page that is not stored SHALL, without a connection, be answered with a Libra page that says there is no connection and lists the stored books with links to their readers.

#### Scenario: Book never opened
- **GIVEN** one book is stored
- **WHEN** another book is opened offline
- **THEN** the offline page is shown with a link to the stored book's reader

### Requirement: Fresh catalog and editions
Pages SHALL be requested from the network first. A stored page is shown only when the network fails, answers with a server error, or does not answer within 4 seconds. A newer edition SHALL replace the stored one, together with its illustrations, when the book is opened online.

#### Scenario: New book
- **GIVEN** the home page is stored
- **WHEN** a book is published and the home page is opened online
- **THEN** the new book is listed

#### Scenario: New edition
- **GIVEN** a stored book whose record now names a new edition
- **WHEN** the reader is opened online and later offline
- **THEN** both show the new edition, and the old edition's illustrations are no longer stored

#### Scenario: Connection lost during an update
- **GIVEN** a stored book with a new edition
- **WHEN** the connection is lost before the new illustrations are stored
- **THEN** the complete previous edition remains readable offline

#### Scenario: Unpublished book
- **GIVEN** a stored book
- **WHEN** it is unpublished and its page is opened online
- **THEN** the 404 page is shown and the stored copy is deleted

### Requirement: Storage limits
The device SHALL keep at most the 10 most recently opened books, and fewer when they have more than 240 illustrations together, always keeping the newest. Illustrations and styles that no stored page uses SHALL be deleted. When storage is full, the least recently opened book SHALL be deleted to make room.

#### Scenario: Eleventh book
- **GIVEN** 10 stored books
- **WHEN** an eleventh is opened
- **THEN** the least recently opened book and its illustrations are deleted

### Requirement: Save a book for offline reading
Where offline storage is available, the book page SHALL offer an action that stores the shown language of the book, shows progress, and says when the book is available offline or that saving failed. The action MUST NOT be shown where it cannot work.

#### Scenario: Save from the book page
- **WHEN** a visitor chooses to save a book on its page
- **THEN** the page reports that the book can be read without a connection
- **AND** its reader opens offline with all illustrations, although it was never opened

#### Scenario: Already stored
- **WHEN** the page of a stored book is opened
- **THEN** it says that the book can be read without a connection

### Requirement: Only successful downloads are stored
An illustration SHALL be stored only when the media domain answered with success. A book with an illustration that could not be stored MUST NOT be reported as readable offline. Illustrations stored without a visible status by an earlier version SHALL stay readable and be downloaded again when their book is stored again.

#### Scenario: Media domain is failing
- **GIVEN** the media domain answers 503
- **WHEN** a visitor saves a book on its page
- **THEN** the page says that saving failed, and no illustration is stored
- **AND** saving again after the domain has recovered succeeds

#### Scenario: Cross-origin access is refused
- **GIVEN** the media domain does not allow the site's origin
- **WHEN** a reader page is opened online
- **THEN** its illustrations are shown, and none is stored
