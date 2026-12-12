# Spec Delta

## MODIFIED Requirements

### Requirement: Catalog read at request time
Pages SHALL read the catalog from the public bucket when they are requested, so a book published after the last site deployment appears, and a book unpublished after it disappears, without redeploying the site.

#### Scenario: New book without redeploy
- **GIVEN** a deployed site
- **WHEN** a book is published and its index rebuilt
- **THEN** the home page lists the book within the pages' cache lifetime, without a new deployment

#### Scenario: Unpublished book without redeploy
- **GIVEN** a deployed site showing a book
- **WHEN** the book is unpublished
- **THEN** within the pages' cache lifetime the home page and sitemap no longer list it and `/books/<id>` responds with status 404, without a new deployment
