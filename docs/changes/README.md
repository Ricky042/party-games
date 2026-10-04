# Change notes from the auto-fix PRs

When a bug is reported from the in-app issue tracker, the Claude Auto-Fix workflow
(`.github/workflows/claude-fix-issue.yml`) opens a PR for it. Each PR writes its note here, as
`issue-<number>.md`, instead of appending to HANDOFF.md, so open PRs never conflict with each other.

When working locally, fold any notes here into HANDOFF.md's numbered "Important Design Decisions"
(give each the next number) and delete the note file in the same commit.
