---
name: ship
description: Check, document, commit and push the current work in this repo. Use when the user types /ship or says to ship, commit or push what's been done.
model: sonnet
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

If the docs aren't already done for this work, hand them to the `doc-keeper` agent (wait for it): tell it what
changed, why, the user's rulings in their words, and what there is to see and where. It follows "Docs" in
`CLAUDE.md` (the game's doc, a numbered `docs/decisions.md` entry, `HANDOFF.md`, the changes lab, issue notes).
Check its reply names the files and the decision number; re-run the checks if it touched `changesLabData.ts`.

## 3b. What's new

If a player would notice the change (a new game, cards, balance, a feature, a look, sound, a visible fix), add it to
`src/data/whatsNew.ts` before committing, following "Adding an entry" in `docs/whats-new.md` (items in plain words
for players, `id` + 1 for a new day's release, then `npx vitest run src/data/whatsNew.test.ts`). Labs, docs, tests and
tooling don't count. Say in the report what you added.

## 4. Things to flag

- `.env` must not be staged.
- `database.rules.json` changed: the user has to run `firebase deploy --only database`.
- A new top-level Firebase path: it needs its own block in the rules.
- A game added to Home's front page: count five on the stack and two beside.

## 5. Show, then commit

Show the user, briefly: the check results, the files that will be committed, the docs changed, anything from step 4,
and the commit message. Then go straight on to step 6 without asking: commit and push are allowed (#313) once every
check passes. If a check fails, stop and fix it; never push failing work.

The commit message follows the repo's style (see `git log --oneline -8`): one line, the area then what changed in
plain words, for example "Harmonies: the current player's points stay showing". **No Co-Authored-By line and no
Claude or Anthropic attribution of any kind.**

## 6. Commit and push

1. Stage the files by name (not `git add -A`), and commit.
2. `git push origin main`. If it's rejected, `git fetch origin && git rebase origin/main`, re-run the checks if the
   rebase brought in code changes, and push again. Never force-push.
3. Log it in the changes lab: `npm run changes:log -- --commit` (it commits the log as "<the change's subject> · changes lab", so Vercel's deploy is named after what the push added; that commit is skipped by the log, so it never chases itself), then push. Do this after every commit you push, not only ones with something to see.
4. Report the commit hash, that Vercel deploys `main` by itself, and anything the user still has to do by hand.
