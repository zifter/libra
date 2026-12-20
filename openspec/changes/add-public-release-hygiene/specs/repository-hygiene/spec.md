# Spec Delta

## Purpose

Guarantees the public Libra repository gives about secrets, private data,
licensing, vulnerability reporting and the supply chain of its CI.

## ADDED Requirements

### Requirement: Secret scanning in CI
Every push and pull request SHALL be scanned for secrets with a pinned version of gitleaks using the repository configuration, and the check MUST fail when a leak is found.

#### Scenario: Leaked token in a pull request
- **GIVEN** a pull request that adds a file containing a live-looking API token
- **WHEN** the CI workflows run
- **THEN** the secret-scanning check fails and reports the file and rule without printing the secret value

#### Scenario: Clean pull request
- **WHEN** a pull request without secrets is opened
- **THEN** the secret-scanning check passes

### Requirement: Local secret scanning hook
The repository SHALL provide a `pre-commit` configuration that runs the same scanner on staged changes before a commit.

#### Scenario: Commit with a secret
- **GIVEN** a contributor who ran `pre-commit install`
- **WHEN** they try to commit a staged file containing a secret
- **THEN** the commit is rejected by the gitleaks hook

### Requirement: No identifiers or private data in the repository
The repository MUST NOT contain credentials, Cloudflare account or zone identifiers, absolute local paths of a developer machine, personal email addresses, or book material other than the fixture book. Local tool state and env files MUST be git-ignored.

#### Scenario: Worker configuration
- **WHEN** `site/cloudflare.config.ts` is read
- **THEN** it has no `accountId`; the account comes from the deployer's login or the `CLOUDFLARE_ACCOUNT_ID` environment variable

#### Scenario: Account identifier in CI
- **WHEN** a deploy or publish workflow needs the Cloudflare account ID or the R2 endpoint
- **THEN** it reads them from GitHub Secrets so they are masked in the public run log

#### Scenario: Ignored local files
- **WHEN** a developer creates `.env`, `site/.dev.vars`, `site/.wrangler/` or `site/.cloudflare/`
- **THEN** `git status` does not list them as untracked

### Requirement: Licence split
Code SHALL be licensed under MIT through a root `LICENSE`, and the README MUST state that book texts and illustrations are AI-generated and are not covered by the MIT licence.

#### Scenario: Reader checks the licence
- **WHEN** a visitor opens the repository README
- **THEN** it names MIT for code and states that book content is AI-generated and excluded from MIT

### Requirement: Vulnerability reporting
The repository SHALL have a `SECURITY.md` that directs reporters to GitHub private vulnerability reporting and asks them not to open public issues for vulnerabilities.

#### Scenario: Reporter looks for a channel
- **WHEN** someone opens the repository Security policy
- **THEN** it links to the private advisory form and states the scope (site and publish script)

### Requirement: Pinned and least-privilege CI
Every GitHub Actions workflow SHALL reference third-party actions by full commit SHA and declare a top-level `permissions` that is read-only, widening it only per job where required.

#### Scenario: Workflow audit
- **WHEN** any file in `.github/workflows/` is inspected
- **THEN** every `uses:` reference ends in a 40-character commit SHA and the top-level `permissions` grants at most `contents: read`

### Requirement: Dependency updates and code scanning
The repository SHALL configure Dependabot for npm in `site/`, Python in `publish/` and GitHub Actions, and SHALL run CodeQL analysis for JavaScript/TypeScript and Python on pushes to `main`, pull requests and a weekly schedule.

#### Scenario: Outdated action
- **GIVEN** a newer release of an action used by a workflow
- **WHEN** Dependabot runs its weekly check
- **THEN** it opens a pull request updating the pinned SHA

#### Scenario: Code scanning on a pull request
- **WHEN** a pull request changes code in `site/` or `publish/`
- **THEN** CodeQL analyses both languages and reports alerts in the Security tab
