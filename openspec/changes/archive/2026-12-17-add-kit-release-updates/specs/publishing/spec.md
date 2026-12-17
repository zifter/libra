# Spec Delta

## MODIFIED Requirements

### Requirement: Pinned kit audit
Publish SHALL run `audit_project.py` from a storybook-kit checkout whose commit equals the commit pinned in the Libra repository, with the audit arguments pinned alongside it, and fail if the checkout is at another commit or the audit fails. The pinned audit arguments SHALL request the quiet audit output.

#### Scenario: Kit checkout at another commit
- **GIVEN** a kit checkout whose HEAD differs from the pinned commit
- **WHEN** publish runs
- **THEN** it fails naming both commits and the pinned tag before uploading anything

#### Scenario: Audit reports problems
- **WHEN** the kit audit exits with a non-zero status
- **THEN** publish fails, shows the audit output with one line per problem and uploads nothing

## ADDED Requirements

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
The kit update workflow SHALL start the repository's required checks (CI, secret scan, CodeQL) on the update branch after pushing it. It MUST use only the job token, with write permissions granted to its job alone, and actions pinned by commit SHA.

#### Scenario: Checks on the update pull request
- **WHEN** the workflow pushes a new update branch
- **THEN** CI, secret scan and CodeQL runs start on that branch and report on the pull request head

#### Scenario: No extra secrets
- **WHEN** the workflow definition is inspected
- **THEN** it references no secret other than the job token and grants no permission at workflow level
