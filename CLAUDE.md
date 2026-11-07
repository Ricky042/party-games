# Party Games

A mobile-first PWA that runs party and board games, one phone per player: Blood on the Clocktower (Trouble Brewing,
Bad Moon Rising, Prey), A Fake Artist Goes to New York, Skull, What On Earth, Spyfall, Two Rooms and a Boom,
Harmonies, 7 Wonders Duel, the DC Deck-Building Game, the Rework (the user's own redesign of it), DC Origins (the DC game rebuilt around engines) and Lord of the Rings: Duel for Middle-earth. React 18 + TypeScript + Vite, Tailwind for layout, Firebase Realtime Database for
state, deployed by Vercel from `main` (`botc-controller.vercel.app`, repo `Ricky042/botc-controller`).

## Working rules

- **Ask before every `git commit` and `git push`**, even in auto mode.
- **Never add a "Co-Authored-By: Claude..." (or any Claude/Anthropic attribution) line to commit messages.** Write
  them as if authored solely by the user.
- **Work on `main` and push only `main`** (`git push origin main`). Auto-fix PRs are merged into it on GitHub, so
  fetch and rebase if a push is rejected. Every other local branch is retired.
- **Never commit `.env`** (real Firebase keys).
- **Keep the docs true in the same commit as the change** (see "Docs" below).
- **Every screen fills the phone** (since 2026-10-27): layouts grow and shrink with the viewport, never fixed at 375 wide.
  The sizes that matter most: iPhone 14 (390 × 844) and iPhone 14 Pro Max (430 × 932, the user's phone); still
  check 375 × 667. Browser checks shoot all three.
- **Never invent design.** If something isn't in design's frames or spec, stop and give the user the exact message to
  send to Claude Design (numbered questions), then build from its answer.
- **Visual checks in a headless browser are allowed** (since 2026-10-23): Playwright, installed in the scratchpad (never
  the repo), shooting deterministic situations (the DC motion lab, design's own HTML pages) at 375 × 812, 375 × 667 and
  a tall phone, to compare against design. Still verify with `npx tsc --noEmit`, `npm run lint`, `npm test`,
  `npm run build`, and say what was and wasn't seen. The user also checks on their phone.
- **During step-by-step work**, keep a LAN dev server running (`npx vite --host --port 5173 --strictPort`, in the
  background) and give the network URL with each step.
- **Home shows at most five games on the stack and two beside it.** A new front-page game needs one to move to More
  games (`moreOnly` in `src/design/games.ts`): ask which.
- **Don't build** the round 10 day screens (`final_A/day/`) or the arcade redesign unless asked.
- **`database.rules.json` is not deployed by Vercel.** After editing it: `firebase deploy --only database`. Any new
  top-level Firebase path needs its own block there, or its writes are silently refused.

## Docs: read only what the task needs

| Working on | Read |
| --- | --- |
| Clocktower (Trouble Brewing, Bad Moon Rising) | `docs/games/clocktower.md` |
| Prey | `docs/games/prey.md`, `PREY_SCRIPT_DESIGN.md` |
| Fake Artist, What On Earth, Spyfall, Two Rooms, Harmonies, 7 Wonders Duel, DC, Lord of the Rings Duel (`lotr`), Infamy (not built yet) | `docs/games/<game>.md` |
| DC: Justice League Dark (the second set) | `docs/games/dc-jld.md`, then `docs/games/dc.md`; cards in `docs/data/jld/` |
| DC: Blackest Night (our own expansion for the base set) and the hero draft | `docs/games/dc-blackest-night.md`, then `docs/games/dc.md` |
| DC: War of Light (`wol`: our own set of its own, the Lantern Corps, in the next expansion slot) | `docs/games/dc-war-of-light.md`, then `docs/games/dc-blackest-night.md`; cards in `src/data/dcWolCards.ts` |
| The Rework (`dcRework`: the user's own DC redesign, a game of its own on the DC engine) | `docs/games/dc-rework.md`, then `docs/games/dc.md`; cards in `docs/data/rework/` |
| DC Origins (`dcOrigins`: the DC game rebuilt around engines, a game of its own on the DC engine) | `docs/games/dc-origins.md`, then `docs/games/dc.md`; cards in `docs/data/origins/` |
| Skull | no doc; `src/utils/skullLogic.ts`, `src/screens/SkullGameScreen.tsx` |
| Joining, rejoining, hosts, rooms closing, solo test mode, app updates | `docs/rooms.md` |
| Anything visual, Home, lobbies, safe areas, phone sizes | `docs/design-system.md` |
| Firebase rules, CI, the issue → auto-fix pipeline, stats, dependencies | `docs/infra.md` |
| A new game | `docs/adding-a-game.md` |
| Asking Claude Design for something | `docs/design-brief.md` (the stages) and `docs/design-context.md` (the page to paste) |
| Tutorials (Learn to play: a guided game on the real screens) | `docs/tutorials.md` |
| Where things stand and what's next | `HANDOFF.md` |
| Why something is the way it is | `docs/decisions.md` — **search it by number, never read it whole** |

When a change lands:

1. Correct the doc that describes what changed (the game's doc, or one of the others).
2. Add a numbered entry at the end of `docs/decisions.md`: two or three lines on what changed, why, and any rule it
   leaves. The story of the bug goes in the commit message.
3. Update `HANDOFF.md` if the current state or the next tasks changed.
4. If there's something to see, add the commit to the changes lab (`src/screens/changesLabData.ts`): what was wrong, what changed and
   where to try it and what to look for, adding a motion-lab situation if none shows it. Fill in the previous entry's hash, if missing.
5. Fold any `docs/changes/issue-*.md` notes (written by auto-fix PRs) into `docs/decisions.md` and delete them.

## Architecture

- **All game state lives in Firebase** at `games/{roomCode}`, one document per room, told apart by `gameType`
  (absent for Clocktower). There is no local store.
- **`src/hooks/useGame.ts`** subscribes to the room and returns one `game` object (state per game, `myPlayerId`,
  host flags, actions) that is passed to every screen. Screens never write to Firebase directly. What differs per
  game (reading its room, a new room, a new player) is one entry in `src/hooks/gameDefs.ts`; `normalize.ts` and
  `roomStore.ts` beside it hold the normalisers and the Firebase room helpers.
- **Rules are pure functions** in `src/utils/<game>Logic.ts` (Clocktower: `src/utils/botc/`, re-exported by
  `gameLogic.ts`): they take the state and return the changes, or null if the move isn't allowed. Tests sit beside
  them (`*.test.ts`, Vitest). New rules get tests.
- **Routing has no router**: `src/App.tsx` picks the screen from which game's state is present and its `phase`.
  `src/main.tsx` only splits off `/#/devices` (phone-size preview) and `/#/design`.
- **The host's phone runs the clocks** (night timers, turn timers, bots) and writes the result.
- **Layout:** `src/screens/` (one or more per game), `src/components/<game>/`, `src/design/` (the design system),
  `src/data/` (roles, cards, words), `src/types/`, `api/` (Vercel functions, plain JS).

## Rules that have each cost a bug

- **Firebase rejects `undefined` and drops empty objects and arrays.** Never write `field: cond ? x : undefined`
  (omit the key). Every game's `normalize…` function in `useGame.ts` must rebuild fields that can be empty.
- **Write with `update()` on paths, never `set()`** on a live room; never write `players/<id>/connected`, which
  presence owns.
- **Timers read state through a ref**, not the closure (`gameStateRef.current`), and guard against firing twice
  with a `useRef(false)`.
- **Create rooms with `generateUniqueRoomCode()`**, never `generateRoomCode()` directly.
- **Safe areas:** `var(--pg-safe-top, env(safe-area-inset-top, 0px))` (and `bottom`), never bare `env(...)`.
- **Window size in code:** `viewW()` / `viewH()` from `src/design/simulate.ts`; screen height in CSS is
  `var(--pg-app-h)`, never `100vh`.
- **Colours come from the game's lamp** (`useGameTheme()`); never hard-code a game colour. Inline styles for
  colour and type, Tailwind for layout.
- **`npm ci` must pass, not just `npm install`**: after changing dependencies, check with a clean
  `rm -rf node_modules && npm ci`.

## Commands

`/ship` checks, documents, then asks before committing and pushing (`.claude/skills/ship/`).

`npm run dev` (Vite on the LAN) · `npm run lint` · `npm test` · `npm run build` (type-check + build; CI runs lint →
test → build on every PR and push to `main`).
