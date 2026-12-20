# Spec Delta

## ADDED Requirements

### Requirement: Media in local development
Only the local development server SHALL link images on `/dev-media` and serve them from the local copy of the public bucket. Every built, previewed or deployed Worker MUST link images on `https://libra-media.zifter.dev` and MUST NOT serve `/dev-media`.

#### Scenario: Development server
- **GIVEN** the fixture book seeded into the local bucket
- **WHEN** the home page is requested from `astro dev`
- **THEN** the cover links `/dev-media/books/<id>/covers/<hash>.jpg` and that URL returns the image

#### Scenario: Built Worker
- **WHEN** the production build is served locally or deployed
- **THEN** images link `https://libra-media.zifter.dev/` and `/dev-media/<key>` responds with status 404
