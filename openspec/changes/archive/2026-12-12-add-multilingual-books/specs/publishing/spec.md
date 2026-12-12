## ADDED Requirements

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
