# Infrastructure: Firebase, deploys, CI, the issue pipeline, stats

Decisions: #60, #63–72, #88, #91, #100, #101.

## Firebase Realtime Database

- Project `clocktower-host` (`firebase.json`, `.firebaserc`). `.env` holds the keys locally and is never committed.
- **Rules:** `database.rules.json`, deny by default. Blocks: `games/$roomCode` (code must match `/^[A-HJ-NP-Z2-9]{6}$/`, data must have `roomCode` and `phase`; `createdAt` and `idleAt` indexed), `issues` (shape-checked, text 1 to 1000 characters), `rateLimits` (counters), `stats` (write-once per game), `talk/$roomCode` (DC table talk, #236: `emotes/$pid` mood one of 8, `at` the server's clock, refused within 3 s of the last; `chat/$id` write-once, text 1–200, `at` the server's clock; the whole room's talk can only be deleted).
- **Deploy rules by hand:** `firebase deploy --only database`. Vercel doesn't. `firebase login`, `vercel login` and `gh auth login` are interactive, so the user runs them.
- There is no auth: the room code is the access control. Anyone with the database URL could write a fake issue or stats record.

## Deploys

- Vercel deploys `main` on every push. Its generated preview URLs for this project return DEPLOYMENT_NOT_FOUND; production works. For a preview: build locally (strip `VITE_FIREBASE_*` from `.vercel/.env.preview.local` first), `vercel deploy --prebuilt`, alias it.
- `vite.config.ts` injects `__BUILD_HASH__` (7-character commit) and `__BUILD_DATE__`.
- **PWA:** `vite-plugin-pwa`, `registerType: 'prompt'`; `src/appUpdate.tsx` checks for a new build and reloads into it (see `docs/rooms.md`). Icons: `public/icon-192.png`, `icon-512.png`, `apple-touch-icon.png`.

## CI and dependencies

- `.github/workflows/ci.yml`: lint → test → build on every PR and push to `main`.
- Branch protection on `main` requires the `build` check for PR merges. It does **not** require a pull request, so direct pushes work; don't turn that on without changing how we deploy.
- **ESLint** is pinned to 9.x and `eslint-plugin-react-hooks` to 5.2.0 on purpose: 7.x's React Compiler rules flag this codebase's ordinary timer effects. `no-empty` allows empty `catch`.
- **Dependabot** opens weekly PRs (`.github/dependabot.yml`). The `react-router-dom` 7 PR is held: it's a major bump and only `HashRouter` is used.
- After any dependency change, a clean `rm -rf node_modules && npm ci` must pass locally. `npm install` passing proves nothing, and this Windows npm has written wrong `extraneous: true` flags into the lockfile before (#71).

## Issue → GitHub → auto-fix PR

1. Development tools → Issues (`src/hooks/useIssues.ts`, `components/IssuesPanel.tsx`) saves to `issues/` in Firebase and posts to `api/create-github-issue.js`.
2. That Vercel function creates a GitHub issue with `GITHUB_ISSUES_TOKEN`. Guards: 8 characters minimum, 5 an hour per IP, 30 a day in all.
3. `.github/workflows/claude-fix-issue.yml` runs Claude on each new issue (`CLAUDE_CODE_OAUTH_TOKEN_2`, the owner's subscription) and opens a PR on `claude/issue-<N>`. Nothing merges by itself.
4. Each PR writes `docs/changes/issue-<N>.md` instead of touching shared docs. Fold those into `docs/decisions.md` when working locally and delete them.
5. `api/github-issue-states` tells the app which issues are closed, so they leave the in-app list (the repo is private, so the browser can't ask GitHub itself).

## Clocktower stats (#91)

The host saves each finished game once at `stats/games/<gameId>` (`src/utils/stats.ts`), and each phone records its seat at `stats/devices/<gameId>/<playerId>` under a permanent device id (`pg_device_id`, `statsStore.ts`). Never for solo test games. Shown by `components/botc/Stats.tsx`; a rate appears after 5 games.

## Other files

- `README.md`: the public one-screen summary. `SETUP.md`: first-time setup.
- `src/screens/PokerScreen.tsx` and `src/utils/pokerEngine.ts`: a poker odds tool, hidden for now (Home has no way in). Leave it as it is.

## The changes lab

`/#/changes` (also Home › Development tools; `ChangesLab.tsx`, list in `changesLabData.ts`): pick a commit, see what it changed that
can be seen, and try each change in its game's motion lab, or all of them in order. It runs the build you're on, not the old
commit, so a later change to the same thing shows too. Each change says what was wrong, what changed and, per try, what to do and
look for (`was`, `what`, `look`; all required). `/#/labs` lists every game's motion lab, Home's one way in to them. Only Middle-earth and 7 Wonders Duel are wired in so far (`LabId`); another
game needs its lab to take `initial`, `seat` and `guide`. A test checks every try still opens a situation its lab has.
