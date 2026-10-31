---
name: ship
description: Check, document, commit and push the current work in this repo. Use when the user types /ship or says to ship, commit or push what's been done.
---

# Ship the current work

Take what's in the working tree to `main`, with the checks run and the docs true. Stop and report at the first
thing that fails; never commit around a failure.

## 1. See what's there

Run `git status --short` and `git diff --stat`. If nothing has changed, say so and stop. Note anything untracked
that isn't part of this work (for example `Claude outputs/`): it stays out of the commit.

## 2. Check

Run, in this order, and stop on the first failure with its output:

1. `npm run lint` (one known warning, in `DayScreen.tsx`, is fine: none new)
2. `npm test`
3. `npm run build`

If `package.json` or `package-lock.json` changed, also run a clean `rm -rf node_modules && npm ci`.

Don't open a browser. Say in the report that the look wasn't checked.

## 3. Docs

Follow "Docs" in `CLAUDE.md`:

- Correct the doc that describes what changed (`docs/games/<game>.md`, `docs/rooms.md`, `docs/design-system.md`,
  `docs/infra.md`). Check the claim against the code; don't only append.
- Add an entry at the end of `docs/decisions.md` with the next number: two or three lines on what changed, why,
  and any rule it leaves. Skip it for a change with no decision in it (a typo, a spacing tweak).
- Update `HANDOFF.md` only if the current state or the next tasks changed. Remove finished items; keep it a page.
- If there's something to see, add the commit to the changes lab (`src/screens/changesLabData.ts`), and fill in the
  previous entry's hash if it's missing.
- Fold any `docs/changes/issue-*.md` notes into `docs/decisions.md` and delete them.

## 4. Things to flag

- `.env` must not be staged.
- `database.rules.json` changed: the user has to run `firebase deploy --only database`.
- A new top-level Firebase path: it needs its own block in the rules.
- A game added to Home's front page: count five on the stack and two beside.

## 5. Ask

Show the user, briefly: the check results, the files that will be committed, the docs you changed, anything from
step 4, and the commit message. Then ask whether to commit and push. Wait for the answer.

The commit message follows the repo's style (see `git log --oneline -8`): one line, the area then what changed in
plain words, for example "Harmonies: the current player's points stay showing". **No Co-Authored-By line and no
Claude or Anthropic attribution of any kind.**

## 6. Commit and push

On a yes:

1. Stage the files by name (not `git add -A`), and commit.
2. `git push origin main`. If it's rejected, `git fetch origin && git rebase origin/main`, re-run the checks if the
   rebase brought in code changes, and push again. Never force-push.
3. Report the commit hash, that Vercel deploys `main` by itself, and anything the user still has to do by hand.
