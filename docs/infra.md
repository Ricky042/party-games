# Infrastructure: Firebase, deploys, CI, the issue pipeline, stats

Decisions: #321, #320, #60, #63–72, #88, #91, #100, #101, #242, #243, #250.

## Firebase Realtime Database

- Project `clocktower-host` (`firebase.json`, `.firebaserc`). `.env` holds the keys locally and is never committed.
- **Rules:** `database.rules.json`, deny by default (#321: hardened 2026-11-12, **not deployed yet**). Signed in (`auth != null`) is required on `games/$roomCode` (code must match `/^[A-HJ-NP-Z2-9]{6}$/`, data must have `roomCode` and `phase`; `createdAt` and `idleAt` indexed), `issues` (shape-checked, text 1 to 1000 characters), `openRooms/$roomCode` (the lobby list, #251: only its six fields), `stats` (write-once per game) and `talk/$roomCode` (DC table talk, #236: `emotes/$pid` mood one of 8, `at` the server's clock, refused within 3 s of the last; `chat/$id` write-once, text 1–200; the whole room's talk can only be deleted). Watching (2026-11-13, **needs a deploy**): `spectate/$roomCode` is read by any signed-in phone; `view` (the host's public view of the game) is shape-checked field by field with unknown fields refused, seats keyed `s0`… only, and needs the room to exist; `watchers/$uid` is a number only that uid writes; the whole node can be deleted (the room close takes it). Turning watching off removes only the view (the watchers' marks stay). `openRooms/$roomCode` also takes `live: true` (a started room still on the list, to watch). New blocks: `profiles/$uid` (owner only), `history/$uid/$gameId` (owner only, create-once, shape-checked; the owner may delete only the whole node) and `errors` (a signed-in phone writes once; nobody reads). `rateLimits` stays open on purpose: `api/` calls it over unauthenticated REST. To close it, `api/` needs a service account (`FIREBASE_SERVICE_ACCOUNT`), then flip it to `false`.
- **Deploy rules by hand:** `firebase deploy --only database`. Vercel doesn't. `firebase login`, `vercel login` and `gh auth login` are interactive, so the user runs them.
- **Sign-in (#321).** `src/firebase.ts` exports `auth`, `currentUid()` and `ensureSignedIn()` (silent anonymous sign-in; it never rejects). `AuthGate` in `src/main.tsx` holds the app until sign-in settles, 6 s at most. It works against the old open rules and with the Anonymous provider still off, so the client can ship first.
- **What the rules do not do.** Rooms stay readable and writable by any signed-in player: signed in is not ownership. Anonymous accounts are free for anyone to get, so against scripted abuse the real next step is Firebase App Check (reCAPTCHA, free), not done. Hidden-information privacy (other players' roles in the room document) is still deferred. Before #321 the rules were fully open (security review, #320).
- **Room cleanup finding (#321).** The old rules refused the client's cleanup queries on `games` ("Permission denied", confirmed in the emulator), so the stale-room sweep never worked from phones. The new rule allows exactly `orderByChild('idleAt')` + `startAt(1)` + `limitToFirst(<=50)` (comparisons on `query.endAt` do not work in the rules emulator; `==` does, which is why `startAt` is pinned). So `cleanupStaleRooms` (`roomStore.ts`) only calls `sweepEmptyRooms`; the createdAt / 24-hour sweep is gone. Rooms from before idle stamps, and the 30-day limit, need a server-side cleanup once `api/` has a service account.
- **Rules tests.** `rules-test/database.rules.test.ts` (22 tests, including "a player on a new uid can read the room and take their seat back"), run by `npm run test:rules` (`vitest.rules.config.ts`; firebase-tools 14.27.0 through `npx`; needs Java). CI runs it after `setup-java`.
- **Crash reporting, no third party (#321).** `src/utils/errorReport.ts` writes `errors/<id>` (message, stack, where, build, uid, page, user agent) from window errors, unhandled rejections and the `ErrorBoundary`: at most 5 per visit, repeats dropped. Read them in the Firebase console or the export.
- **`wolTapes` (#520, needs a deploy).** Tapes of War of Light games against the Champion (`docs/ml.md` "Learning from the user's games"): any signed-in phone adds one (`{v: 1, at: server time, t: JSON text up to 20,000}`, create-once, no other keys), only admins read it from the app; the trainer reads it with the signed-in CLI (`tools/ml/fetch-tapes.mjs`). Nothing in it says who played. Not in the weekly export.
- **The DC daily deal (#561, `api/daily.js`, `api/_lib/daily.js`, no rules change, no deploy).** `start` (a signed-in
  id token, a room code; `banned/<uid>` refused) claims the day's one ranked try at `verified/<uid>/dcd-YYYYMMDD`
  (`game: 'dcChampion'`, the date in Sydney, the set, the room) and returns the day; asking again from the same room is
  fine, another room or a finished day is refused. `finish` reads the ended room once and checks it (not solo, the
  daily stamp `ranked`, today's or yesterday's seed and set, no draft, hints, grades or Blackest Night, two seats: the
  caller and the Champion bot, a matching unfinished start row), then writes in one patch the row's result,
  `boards/dcDaily-YYYYMMDD/<uid>` (`rating` is the day's score: result, then VP margin) and `boards/dcChampion/<uid>`
  (Elo against a fixed 1500, recomputed from all the uid's daily rows; a past day's unfinished start counts as a loss).
  The server is the only writer of `verified/*` and `boards/*`, which the existing rules already allow (`boards/$game`
  readable by any signed-in phone, indexed on `rating`). Trust is the same as the other boards: rooms are
  client-writable, so a determined player could forge a result; the server checks the deal and seats but can't replay
  the engine. The daily rows sit beside the room rows in `verified/<uid>`; `api/board.js` filters by `game`.
- **Weekly export.** `.github/workflows/db-export.yml` exports `stats`, `profiles`, `history`, `issues` and `errors` as a 90-day artifact. It skips with a notice until the repo secret `FIREBASE_SERVICE_ACCOUNT` exists (a service account with Realtime Database Viewer).
- **Rollout order.** (a) Push the client (safe now). (b) Console › Authentication › Anonymous: enable. (c) Confirm uids appear. (d) `firebase deploy --only database` (the user runs or approves it). (e) Later: the service-account secret for `api/` and the export.
- **Simulations (#113):** the DC balance harness is described in `docs/sim.md`.

## Deploys

- Vercel deploys `main` on every push. Its generated preview URLs for this project return DEPLOYMENT_NOT_FOUND; production works. For a preview: build locally (strip `VITE_FIREBASE_*` from `.vercel/.env.preview.local` first), `vercel deploy --prebuilt`, alias it.
- **Bundle (#320):** every game's screens are lazy chunks (`src/lazyScreens.ts`, `Suspense` in `App.tsx`). The main bundle fell from 2,860,496 B to about 1.45 MB (about 1.57 MB with sign-in, #321), against the 3 MiB precache cap in `vite.config.ts`. A new game adds its screens to `lazyScreens.ts`.
- **Errors:** `components/ErrorBoundary.tsx` wraps the routes and shows the existing `ErrorState` ("Something broke", Reload) instead of a blank screen. Crashes are also reported to `errors/` (below).
- The manifest and iOS title stay "BotC" (pronounced "bot-see"), the name the user and friends gave the app; the description names the other games.
- `vite.config.ts` injects `__BUILD_HASH__` (7-character commit) and `__BUILD_DATE__`.
- **PWA:** `vite-plugin-pwa`, `registerType: 'prompt'`; `src/appUpdate.tsx` checks for a new build and reloads into it (see `docs/rooms.md`). Icons: drawn from `public/icon.svg` by `tools/make-icons.mjs` in `prebuild` (edit the SVG only; the PNGs are generated).

## CI and dependencies

- `.github/workflows/ci.yml`: lint → test → rules tests (emulator) → build on every PR and push to `main`.
- Branch protection on `main` requires the `build` check for PR merges. It does **not** require a pull request, so direct pushes work; don't turn that on without changing how we deploy.
- **ESLint** is pinned to 9.x and `eslint-plugin-react-hooks` to 5.2.0 on purpose: 7.x's React Compiler rules flag this codebase's ordinary timer effects. `no-empty` allows empty `catch`.
- **Dependabot** (`.github/dependabot.yml`) runs monthly: one grouped PR for all npm minor and patch bumps, one for the GitHub Actions, and no npm major bumps (#250). A major (React 19, Vite 8, Firebase 13, Tailwind 4, TypeScript 7, ESLint 10, react-router 7) is taken by hand on its own branch when wanted.
- `esbuild ^0.28.2` is a direct devDependency (#320): vitest 4 nests vite 8, which needs esbuild ^0.27 or ^0.28, while the lock had deduped vite 5's 0.21.5, so `npm ci` failed and CI was red on `main`.
- **Local quirk (fixed):** a shell whose cwd has a lowercase drive letter (`a:`) made the default vitest pool fail every suite with "Cannot read properties of undefined (reading 'config')"; `vitest.config.ts` now uses `pool: 'vmThreads'`, which is unaffected.
- After any dependency change, a clean `rm -rf node_modules && npm ci` must pass locally. `npm install` passing proves nothing, and this Windows npm has written wrong `extraneous: true` flags into the lockfile before (#71).
- `npm update` (and Dependabot) also drop vitest's nested `vitest/node_modules/esbuild` 0.28 entries from the lockfile, so CI's `npm ci` fails with "Missing: esbuild@0.28.2" (#243). That's why most Dependabot PRs fail `build`. To take a patch bump, run `npm update <pkg>`, then copy only the changed `packages` entries onto the old lockfile and check `npm ci` and `npm ls` are clean.

## Issue → GitHub → auto-fix PR

1. Development tools → Issues (`src/hooks/useIssues.ts`, `components/IssuesPanel.tsx`) saves to `issues/` in Firebase and posts to `api/create-github-issue.js`.
2. That Vercel function creates a GitHub issue with `GITHUB_ISSUES_TOKEN`. Guards: 8 characters minimum, 5 an hour per IP, 30 a day in all.
3. `.github/workflows/claude-fix-issue.yml` does **not** start on a new issue: it comments "Waiting for approval" and stops. Claude (`CLAUDE_CODE_OAUTH_TOKEN_2`, the owner's subscription) only runs once the repo owner adds the `approved` label or comments `/fix` on the issue (anything after `/fix` is passed to Claude as a note); a label or comment from anyone else is ignored (#242). It opens a PR on `claude/issue-<N>`. Nothing merges by itself.
   - **From the app:** each linked issue in Development tools › Issues has **Approve fix**. It posts to `api/approve-github-issue.js`, which checks the password against the Vercel env var `ISSUE_APPROVE_PASSWORD` (10 wrong tries an hour per IP, counted at `rateLimits/approveFails`) and adds the label with `GITHUB_ISSUES_TOKEN`, the owner's own token, so GitHub sees the owner approving. The phone keeps the password (`pg_issue_approve_key`) once it has worked, and forgets it on a wrong one. "Approved" in the list is read back from the label by `api/github-issue-states` (`open` / `approved` / `closed`), not stored in Firebase.
   - **Development tools** shows everyone only the tutorials and Report an issue (#263); the rest (solo test mode, phone
     sizes, the labs, the changes lab, the size switch, stats, the build) shows on a phone that has the password kept,
     from approving an issue with it or from **Owner's tools** at the foot of the page, which posts `{ check: true }` to
     the same endpoint (the password checked alone, same limit). "Hide the owner's tools" forgets it (`useApproveKey`).
4. Each PR writes `docs/changes/issue-<N>.md` instead of touching shared docs. Fold those into `docs/decisions.md` when working locally and delete them.
   - **Who reported it (#634):** the app sends the reporter's saved name and the last 6 characters of the device id with the report. `create-github-issue.js` writes them as a `Reported by:` line in the private GitHub issue only, never into Firebase (where any signed-in phone could read it). A phone with the owner password asks `api/approve-github-issue` with `{ password, reporters: [numbers] }` (same wrong-password limit) and shows "From <name>" under each issue in Development tools; other phones see nothing. Issues filed before this have no line. The report also carries where the app was (`src/utils/issueContext.ts`: the room it is in or was last in, that room's game and phase, the build, the screen, the window size, the device and the last 3 errors this visit), written as `Context:` and `Errors:` lines in the same private issue (so the Claude fix reads them too) and shown after the name in Development tools.
5. `api/github-issue-states` tells the app which issues are closed, so they leave the in-app list (the repo is private, so the browser can't ask GitHub itself).

## Clocktower stats (#91)

The host saves each finished game once at `stats/games/<gameId>` (`src/utils/stats.ts`), and each phone records its seat at `stats/devices/<gameId>/<playerId>` under a permanent device id (`pg_device_id`, `statsStore.ts`). Never for solo test games. Shown by `components/botc/Stats.tsx`; a rate appears after 5 games.

## Roadmap: make it a real app (#320)

Ranked risks: open rules (hardened, awaiting deploy); bundle near the cap (fixed); crash reporting (built); the host's phone is the server (clocks, bots, sweeps; manual takeover after 2 minutes); stats are Clocktower-only, read as a whole tree and keyed on a device id lost when storage clears; no database backups (the export waits on a secret); low: Firebase 10 / React 18 majors, Dependabot lockfile failures, broken preview deploys. Stay on the free plan; sign-in is invisible and anonymous, never a login wall. The phases are in `HANDOFF.md`.

## Other files

- `README.md`: the public one-screen summary. `SETUP.md`: first-time setup.
- `src/screens/PokerScreen.tsx` and `src/utils/pokerEngine.ts`: a poker odds tool, hidden for now (Home has no way in). Leave it as it is.

## The changes lab

`/#/changes` (also Home › Development tools; `ChangesLab.tsx`, list in `changesLabData.ts`): pick a commit, see what it changed that
can be seen, and try each change in its game's motion lab, or all of them in order. It runs the build you're on, not the old
commit, so a later change to the same thing shows too. Each change says what was wrong, what changed and, per try, what to do and
look for (`was`, `what`, `look`; all required). `/#/labs` lists every game's motion lab, Home's one way in to them. Only Middle-earth and 7 Wonders Duel are wired in so far (`LabId`); another
game needs its lab to take `initial`, `seat` and `guide`. A test checks every try still opens a situation its lab has.

**Every commit is logged** (the user's ruling, 2026-11-25): the lab's "Every commit" view lists all of them with the message cut
into points and the folders touched, whether or not there is anything to try. It reads `commitLog.generated.ts`, written by
`npm run changes:log` (`tools/changes/commit-log.mjs`; never edit it by hand). After each commit, run `npm run changes:log -- --commit` before
pushing: it commits the result as "<the change's subject> · changes lab" (Vercel names a deploy after a push's last commit, so
it says what the push added; the user, 2026-11-29); commits that touch only that file are left out, so it never chases itself. A commit with something
to see also still gets a hand-written entry in `changesLabData.ts` (its `hash` links the two views).

## The Claude Code setup (#311)

Kept in git under `.claude/` (the rest of `.claude/` is ignored):

- **`settings.json`**: sessions start in auto mode (`defaultMode`, #313). The model is `opusplan` (Opus in plan mode,
  Sonnet otherwise). Planning goes to `Plan` agents rather than plan mode, which waits for a click: Opus
  for all of it (Fable is no longer available); Opus also runs `reviewer` and first tries at hard bugs (#314, `CLAUDE.md`). Sessions compact at 300K tokens (`CLAUDE_CODE_AUTO_COMPACT_WINDOW`), since every
  call re-sends the whole conversation. Commit and push to `main` are allowed (#313: Claude ships once the checks
  pass); force-pushes and hard resets are denied; only `firebase deploy` asks; reading `.env` is denied. In
  `~/.claude/settings.json`, `A:/claude-work` and the design handoff folder are extra working folders (written with
  forward slashes: `A:\…` was read as a folder inside the repo).
- **Hooks** (`.claude/hooks/`): `guard-files.cjs` refuses edits to `.env` and `package-lock.json`; `commit-guard.cjs`
  refuses a commit message with a Claude or Anthropic attribution line; `context-check.cjs` tells Claude the context
  size once it passes 200K, so a new unrelated task gets a one-line "/clear first"; `precompact.cjs` says what a
  compaction summary must keep; `typecheck.cjs` runs `tsc` and `vitest related` on the changed files before Claude
  finishes, when TypeScript under `src/` changed; `notify.cjs` shows a Windows toast when Claude needs the user.
- **Agents** (`.claude/agents/`), each on a cheaper model, used without being asked: `visual-check` (Sonnet:
  Playwright screenshots against design, so images stay out of the main conversation), `reviewer` (Opus at medium effort since #314, read-only:
  correctness against the game doc and card data), `doc-keeper` (Sonnet: the docs steps), `data-entry` (Sonnet: card
  and word lists), and `Explore` overridden to Haiku.
- **Skills**: `ship` (on Sonnet, hands the docs to `doc-keeper`), `ask-design` (the numbered message for Claude Design),
  `patch-notes` (#312: skimmable slides and text for a big update; see below).
- **Rules**: `.claude/rules/ui.md` loads only when working on screens, components or the design system.

**Patch notes (#312).** `tools/patch-notes/diff.mjs` compares a set's card data between two commits (new, gone,
 changed; cost down or any other number up is a buff, text changes left to judge); the notes are written by hand into
 a record in `docs/patch-notes/<game>-<set>-<date>.json` (the next patch starts from its `to`); `render.mjs` turns a
 record into 1080 × 1350 PNGs with `template.html`, using the Playwright install in `A:claude-workpw`, into
 `A:claude-workpatch-notes` (never the repo). The records are kept so the app can show them later: the in-app
 "What's new" waits on a design round.

On the user's machine only: the status line (`~/.claude/statusline.cjs`: model, effort, context size turning yellow at
150K and red at 300K, the 5-hour and weekly limits, the branch) and `autoMode.environment` in `~/.claude/settings.json`.
