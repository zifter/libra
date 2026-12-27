# Spec Delta

## REMOVED Requirements

### Requirement: Broken illustrations are not kept
**Reason**: The worker sees whether a download succeeded, so a failed one is never stored.
**Migration**: Entries stored before this change are downloaded again when their book is opened online.

## ADDED Requirements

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
