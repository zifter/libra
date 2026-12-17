# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
