# Spec Delta

## MODIFIED Requirements

### Requirement: Pinned kit audit
Publish SHALL run `audit_project.py` from a storybook-kit checkout whose commit equals the commit pinned in the Libra repository, with the audit arguments pinned alongside it, and fail if the checkout is at another commit or the audit fails. The pinned audit arguments SHALL request the kit's release check (`--release`) and the quiet audit output.

#### Scenario: Kit checkout at another commit
- **GIVEN** a kit checkout whose HEAD differs from the pinned commit
- **WHEN** publish runs
- **THEN** it fails naming both commits and the pinned tag before uploading anything

#### Scenario: Audit reports problems
- **WHEN** the kit audit exits with a non-zero status
- **THEN** publish fails, shows the audit output with one line per problem and uploads nothing

## ADDED Requirements

### Requirement: Review records and emotions before publishing
A book SHALL be published only when the pinned release check passes for it, which since storybook-kit v0.12.0 requires a passing fresh-eyes review record, from another session than the generator's, for every selected scene image and an emotion for every visible character in every scene spec.

#### Scenario: Selected image without a review record
- **GIVEN** a book whose selected illustration for scene S03 has no review record
- **WHEN** publish runs with the pinned kit
- **THEN** it fails with the line `review: S03: selected image has no review record` and uploads nothing

#### Scenario: Review written by the generating session
- **GIVEN** a book whose review record for S01 names the receipt's generator session as the reviewer session
- **WHEN** publish runs with the pinned kit
- **THEN** it fails with a `review: S01: reviewed by the generating session` line and uploads nothing

#### Scenario: Visible character without an emotion
- **GIVEN** a book whose scene spec for S03 has no `Emotion:` line for a character the register shows in S03
- **WHEN** publish runs with the pinned kit
- **THEN** it fails with an `emotions: S03:` line and uploads nothing

#### Scenario: Release-ready book
- **GIVEN** the fixture book with approvals, scene emotions, receipts, review records and an edition built from the approved words
- **WHEN** publish runs with the pinned kit
- **THEN** the audit passes and the book is published

### Requirement: Published books are not re-audited
The kit audit SHALL run only when a book is checked or published. Site deploys, catalog index rebuilds and kit pin updates MUST NOT run the audit against published books and MUST NOT remove or hide a published book, so a stricter pinned audit applies to future publishes only.

#### Scenario: Stricter kit pinned with books already online
- **GIVEN** books published before the release check was pinned, without review records
- **WHEN** the new pin is merged, the site is deployed and the index is rebuilt
- **THEN** every published book is still listed in the catalog index and its pages still load

#### Scenario: Republishing an older book
- **GIVEN** a book published before the release check was pinned that has no review records
- **WHEN** the owner publishes it again
- **THEN** publish fails with the audit's review lines and the version on the site stays as it was

### Requirement: Kit updates keep the audit arguments
The kit update workflow SHALL change only the pinned tag and commit; the pinned audit arguments and other lock fields MUST stay as they are, so a newer kit release is proposed with the release check still in force and its tests run the fixture through that release's check.

#### Scenario: Newer kit release after the release check is pinned
- **GIVEN** the lock pins `v0.12.0` with `audit_args` `--release --quiet` and the latest kit release is newer
- **WHEN** the update workflow runs
- **THEN** the update branch pins the newer tag and its commit and `audit_args` is still `--release --quiet`
