# Change notes from the auto-fix PRs

When a bug reported from the in-app issue tracker is approved by the repo owner (the `approved` label or a
`/fix` comment), the Claude Auto-Fix workflow (`.github/workflows/claude-fix-issue.yml`) opens a PR for it. Each PR writes its note here, as
`issue-<number>.md`, instead of editing the shared docs, so open PRs never conflict with each other.

When working locally, fold any notes here into `docs/decisions.md` (give each the next number, two or three
lines), correct the game's own doc if the behaviour it describes changed, and delete the note file in the same commit.
