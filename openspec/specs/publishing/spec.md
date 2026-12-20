# publishing Specification

## Purpose

The publish command takes one `library/<id>/` book folder made by
storybook-kit and makes it appear in the Libra catalog safely and repeatably.

## Requirements

### Requirement: Storefront readiness check
Before any upload, publish SHALL check that the manifest has `schema_version` 1, an `id` equal to the folder name, a title, valid catalog fields, an existing raster cover (`artifacts.cover`: jpg, png or webp) and an external-assets edition (`artifacts.edition`) whose scenes all have an existing image inside the edition folder. All problems MUST be reported together and nothing uploaded.

#### Scenario: Ready book passes
- **GIVEN** the fixture book
- **WHEN** publish runs the readiness check
- **THEN** no problems are reported

#### Scenario: Several problems reported at once
- **GIVEN** a book with no cover and an unknown genre
- **WHEN** publish runs
- **THEN** it exits with a non-zero status listing both problems
- **AND** no object is written to either bucket

#### Scenario: Missing scene image
- **GIVEN** an edition whose scene `S02` has `image` null
- **WHEN** publish runs
- **THEN** it fails naming scene `S02`

#### Scenario: Path escapes the book folder
- **GIVEN** a manifest whose `artifacts.cover` is `../other/cover.jpg`
- **WHEN** publish runs
- **THEN** it fails reporting that the path lies outside the book

### Requirement: Pinned kit audit
Publish SHALL run `audit_project.py` from a storybook-kit checkout whose commit equals the commit pinned in the Libra repository, with the audit arguments pinned alongside it, and fail if the checkout is at another commit or the audit fails. The pinned audit arguments SHALL request the kit's release check (`--release`) and the quiet audit output.

#### Scenario: Kit checkout at another commit
- **GIVEN** a kit checkout whose HEAD differs from the pinned commit
- **WHEN** publish runs
- **THEN** it fails naming both commits and the pinned tag before uploading anything

#### Scenario: Audit reports problems
- **WHEN** the kit audit exits with a non-zero status
- **THEN** publish fails, shows the audit output with one line per problem and uploads nothing

### Requirement: Upload order
Publish SHALL upload in this order: the source archive, the edition images and edition document, the cover, then `book.json`, then rebuild the catalog index. If any step fails, later steps MUST NOT run, so the published record never points at a missing object.

#### Scenario: Failure before the record
- **GIVEN** a previously published book
- **WHEN** a republish fails while uploading edition images
- **THEN** `books/<id>/book.json` still points at the previous edition and cover

### Requirement: Idempotent republishing
Publishing unchanged content again SHALL skip objects whose immutable keys already exist and leave the site showing the same edition. Publishing changed content SHALL switch `book.json` to the new edition.

#### Scenario: Second publish uploads nothing new
- **GIVEN** a book that was just published
- **WHEN** it is published again without changes
- **THEN** no image, edition or cover object is uploaded again

#### Scenario: Republish switches the edition
- **GIVEN** a published book
- **WHEN** a new edition is built and the book is published again
- **THEN** `book.json` and the catalog index point to the new edition

### Requirement: Cache headers on upload
Publish SHALL store scene images and covers with `Cache-Control: public, max-age=31536000, immutable`, and store `book.json`, `edition.json` and the catalog index with a `Cache-Control` that is not immutable and has a max-age of at most 300 seconds.

#### Scenario: Image headers
- **WHEN** a scene image is uploaded
- **THEN** its stored `Cache-Control` is `public, max-age=31536000, immutable` and its content type matches its format

#### Scenario: Record headers
- **WHEN** `book.json` is uploaded
- **THEN** its stored `Cache-Control` does not contain `immutable`

### Requirement: Credentials from the environment
Publish SHALL read the R2 endpoint, access key and secret only from environment variables and MUST fail with a message naming the missing variables when they are absent. Credentials MUST never be printed.

#### Scenario: Missing credentials
- **GIVEN** no R2 environment variables are set
- **WHEN** publish runs against R2
- **THEN** it fails before uploading and names the missing variables without printing any secret

### Requirement: Dry run
Publish SHALL support a dry run that performs every check and prints the objects it would write, without contacting either bucket.

#### Scenario: Dry run writes nothing
- **WHEN** publish runs with the dry-run option
- **THEN** it prints the planned keys and writes no object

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

### Requirement: Kit pinned by release
The kit pin SHALL name a storybook-kit release tag next to the commit. Publish and every automated kit checkout MUST check out the commit and fail unless the tag exists in the checkout and points to that commit.

#### Scenario: Tag missing from the checkout
- **GIVEN** a kit checkout at the pinned commit that has no pinned tag
- **WHEN** publish runs
- **THEN** it fails naming the tag and telling to fetch tags, and uploads nothing

#### Scenario: Tag at another commit
- **GIVEN** a kit checkout at the pinned commit whose pinned tag points to a different commit
- **WHEN** publish runs or the kit is checked out by CI
- **THEN** it fails naming the tag and both commits

### Requirement: Kit release updates
A scheduled workflow, also runnable by hand, SHALL compare the pinned tag with the latest storybook-kit release that is neither a draft nor a prerelease. When they differ it MUST update the tag and its commit on one update branch based on `main` and open, or update, a single pull request titled `Update storybook-kit to <tag>` that links the release notes. When they are equal it MUST report that the kit is up to date and change nothing.

#### Scenario: New kit release
- **GIVEN** the pin names `v0.5.0` and the latest kit release is `v0.6.0`
- **WHEN** the workflow runs
- **THEN** the update branch pins `v0.6.0` and the commit that tag points to
- **AND** one open pull request `Update storybook-kit to v0.6.0` links the `v0.6.0` release notes

#### Scenario: Pin is current
- **GIVEN** the pin names the latest kit release
- **WHEN** the workflow runs
- **THEN** it reports "storybook-kit is up to date" with the tag and pushes nothing

#### Scenario: Nothing changed since the last run
- **GIVEN** an open update pull request whose branch already contains `main` and pins the latest release
- **WHEN** the workflow runs again
- **THEN** it pushes nothing, starts no checks and leaves the pull request as it is

#### Scenario: Pull requests not allowed for Actions
- **GIVEN** the repository does not allow GitHub Actions to create pull requests
- **WHEN** the workflow finds a new release
- **THEN** it pushes the update branch and opens one issue `Update storybook-kit to <tag>` with a link to compare the branch with `main`

### Requirement: Checks and permissions of kit updates
The kit update workflow SHALL get the repository's required checks (CI, secret scan, CodeQL) to run on the commit it pushed: it approves the pull request runs GitHub holds for its update pull request under the approval guard, and dispatches the checks only when GitHub creates no pull request runs. It MUST use only the job token, with write permissions granted to its job alone, and actions pinned by commit SHA.

#### Scenario: Checks on the update pull request
- **WHEN** the workflow pushes a new update branch and opens or updates its pull request
- **THEN** CI, secret scan and CodeQL runs for the pushed commit report on the pull request head under the required names

#### Scenario: Held runs of the update pull request
- **GIVEN** GitHub holds the CI, secret scan and CodeQL pull request runs for the commit the workflow just pushed to its update pull request
- **WHEN** the workflow runs
- **THEN** it approves those runs and they report on the pull request head under the required names

#### Scenario: No pull request runs
- **GIVEN** GitHub creates no pull request runs for the pushed commit
- **WHEN** the workflow runs
- **THEN** it dispatches CI, secret scan and CodeQL on the update branch

#### Scenario: No extra secrets
- **WHEN** the workflow definition is inspected
- **THEN** it references no secret other than the job token and grants no permission at workflow level

### Requirement: Guard for approving held runs
The kit update workflow SHALL approve held runs only when the pull request head branch is the update branch in the same repository, the pull request author is `github-actions[bot]`, the only changed file is the kit pin, the pull request head is the commit the workflow just pushed, and every held run is a pull request run of that branch and repository for that commit. If any condition fails it MUST approve none of the runs and fail listing every reason.

#### Scenario: Extra changed file
- **GIVEN** the update pull request also changes `.github/workflows/ci.yml`
- **WHEN** the workflow finds held runs
- **THEN** it approves no run and fails naming the extra file

#### Scenario: Run for another commit
- **GIVEN** one held run is for a commit other than the one the workflow pushed
- **WHEN** the workflow finds held runs
- **THEN** it approves no run and fails naming that run

#### Scenario: Pull request from a fork or another author
- **GIVEN** a pull request whose head is in a fork, or whose author is not `github-actions[bot]`
- **WHEN** the guard evaluates it
- **THEN** it refuses and no run is approved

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
