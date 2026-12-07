# Party Games

A mobile-first PWA that runs party and board games, one phone per player: Blood on the Clocktower (Trouble Brewing,
Bad Moon Rising, Prey), A Fake Artist Goes to New York, Skull, What On Earth, Spyfall, Two Rooms and a Boom,
Harmonies, 7 Wonders Duel, the DC Deck-Building Game, Lord of the Rings: Duel for Middle-earth and Wingspan Pocket (Pokémon-themed), Tend, Heat: Pedal to the Metal, Last Light, a co-op War of Light climb, Crucible, a drafting engine-builder, and Lantern Ages, War of Light drafted 7 Wonders Duel style (More games shelf); Lantern Forge, War of Light as an engine builder (a DC lobby switch). React 18 + TypeScript + Vite, Tailwind for
layout, Firebase Realtime Database for state, deployed by Vercel from `main` (`botc-controller.vercel.app`, repo
`Ricky042/botc-controller`).

## Working rules

- **Commit and push yourself, without asking,** once a piece of work is finished and `tsc`, lint, tests and build
  pass (pushing `main` deploys the live site, so never push failing work). Force-pushes and hard resets are refused;
  `firebase deploy` still asks. Sessions start in auto mode: the user is often away, so nothing should wait on a
  click. Write commit messages as the user's own: a hook refuses any Claude or Anthropic attribution line.
- **Work on `main` and push only `main`** (`git push origin main`). Auto-fix PRs are merged into it on GitHub, so
  fetch and rebase if a push is rejected. Every other local branch is retired.
- **Never commit `.env`** (real Firebase keys; reading it is denied).
- **Keep the docs true in the same commit as the change** (see "Docs" below).
- **Every screen fills the phone**: 430 × 932 (the user's phone), 390 × 844, and still 375 × 667.
- **Claude does all design work itself** (the user's ruling, 2026-11-13: no more handoffs to Claude Design). Design in the existing style (`docs/design-system.md`, the frames in `A:\Desktop\design_handoff_party_games`, the `frontend-design` skill), build it in a lab or the real screen, check it with `visual-check` at all three sizes, and give the user the LAN URL for their phone. Ask before changing an existing screen's look in a big way.
- **Check your own work**: `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build`, and the `visual-check`
  agent for anything there is to see. Say what was and wasn't seen; the user also checks on their phone.
- **During step-by-step work**, keep a LAN dev server running (`npx vite --host --port 5173 --strictPort`, in the
  background) and give the network URL with each step.
- **Home shows at most five games on the stack and two beside it.** A new front-page game needs one to move to More
  games (`moreOnly` in `src/design/games.ts`): ask which.
- **Don't build** the round 10 day screens (`final_A/day/`) or the arcade redesign unless asked.
- **`database.rules.json` is not deployed by Vercel.** After editing it: `firebase deploy --only database`. Any new
  top-level Firebase path needs its own block there, or its writes are silently refused.

## Who does what (keep usage low, and automatic)

The user just talks; they won't type slash commands or remember tools. Pick the model, agent or tool yourself.

**Models.** Sessions run on `opusplan` (project setting): Opus in plan mode, Sonnet otherwise. Pick the model, agent
or tool yourself; never ask which. Planning goes to an agent, not plan mode (it waits for a click; only if asked).

- **Fable is not available** (no access since 2026-11-21): never use `model: fable`.
- **Opus** (`model: opus`): plans all work big and mid-size (a new game or set, a balance pass, architecture, a
  refactor, a rules change, a design handoff's build) through a `Plan` agent; the first try at a hard bug or tricky
  rules interaction (a `general-purpose` agent: the files, the symptom, what was tried); the `reviewer` agent runs on it.
- **Sonnet**: building, and the other agents. **Haiku**: `Explore`.
- Give a planning agent the request, the docs and files it touches and the user's rulings; build its plan here
  without waiting.
- **Every agent and handoff runs at medium effort** (the user's choice): pass `effort: "medium"` to `Plan` and
  `general-purpose` agents; the project agents set it in their frontmatter.
- A big update or balance patch landed: offer patch notes in one line (the `patch-notes` skill).
- Small edits, questions, quick back-and-forth: just do them.

**Agents.** Hand these off without being asked; each runs on a cheaper model and keeps its output out of here:

| Job | Agent |
| --- | --- |
| Screenshots and comparing with design (never take screenshots in the main conversation) | `visual-check` (Sonnet) |
| Fresh-eyes check of a rules, card or engine change before shipping | `reviewer` (Opus) |
| The docs at the end of a piece of work (game doc, decisions, HANDOFF, changes lab) | `doc-keeper` (Sonnet) |
| Transcribing card, role or word lists, or bulk number changes | `data-entry` (Sonnet) |
| Wide searches across the codebase | `Explore` (Haiku) |

Don't delegate small things: an agent starts cold, so a two-file job is cheaper done here. When the user starts a
task unrelated to the session so far and the context is large, say once that `/clear` first would be cheaper.

**Tools to reach for unprompted:**

- Waiting on something that changes by itself (CI after a push, the Vercel deploy, a long local run): the `loop` skill
  or `Monitor`, paced to how fast it changes; stop it once it's settled and report.
- Something that should happen later or on a timer, even with the laptop shut (a reminder, a recurring check the user
  mentions): the `schedule` skill. Say in one line what it will do and when, and create it once the user agrees.
- Finishing: keep going until the work is done and checked; don't stop on a progress summary. The Stop hook runs
  `tsc` and the tests related to the changed files before you can finish.
- The user is told by a desktop notification when you need them (a permission prompt, a question), so long work can
  run while they're away: batch questions into one `AskUserQuestion` rather than several stops.
- A write-up for someone else (a patch note, a set list, a brief for design): publish it as an artifact.

## Docs: read only what the task needs

| Working on | Read |
| --- | --- |
| Clocktower (Trouble Brewing, Bad Moon Rising) | `docs/games/clocktower.md` |
| Prey | `docs/games/prey.md`, `PREY_SCRIPT_DESIGN.md` |
| Fake Artist, What On Earth, Spyfall, Two Rooms, Harmonies, 7 Wonders Duel, DC, Lord of the Rings Duel (`lotr`), Infamy (not built yet) | `docs/games/<game>.md` |
| Wingspan Pocket (`wingspan`) | `docs/games/wingspan.md` |
| DC: Justice League Dark (the second set) | `docs/games/dc-jld.md`, then `docs/games/dc.md`; cards in `docs/data/jld/` |
| DC: Blackest Night (our own expansion for the base set) and the hero draft | `docs/games/dc-blackest-night.md`, then `docs/games/dc.md` |
| DC: War of Light (`wol`: our own set of its own, the Lantern Corps, in the next expansion slot) | `docs/games/dc-war-of-light.md`, then `docs/games/dc-blackest-night.md`; cards in `src/data/dcWolCards.ts` |
| The War of Light machine-learning bot (training, encoder, eval) | `docs/ml.md`, then `docs/sim.md` |
| Tend (`tend`, More games shelf) | `docs/games/tend.md` |
| Heat: Pedal to the Metal (`heat`, More games shelf) | `docs/games/heat.md`, rules in `docs/games/heat-rules.md` |
| Last Light (`lastLight`, a co-op War of Light climb; prototype, More games shelf) | `docs/games/last-light.md` |
| Crucible (`crucible`, a drafting engine-builder; prototype, More games shelf) | `docs/games/crucible.md` |
| DC: Saltroad (`saltroad`: our own non-DC world on the War of Light engine, a lobby switch; designed, being built) | `docs/games/dc-saltroad.md`, then `docs/games/dc-war-of-light.md` |
| War of Light Balanced (`wlPool: 'balanced'`, the balance suite's target) and the suite | `docs/games/dc-wol-balanced.md`, then `docs/sim.md` |
| Lantern Forge (`forge` pool: War of Light as an engine builder, a Battery of charged cards; prototype, a lobby switch) | `docs/games/dc-war-of-light-forge.md`, then `docs/games/dc-war-of-light.md` |
| Lantern Ages (`wolAges`, a War of Light mode drafted from Ages' structures; prototype, More games shelf) | `docs/games/wol-ages.md`, then `docs/games/dc-war-of-light.md` |
| Hoard Rush (`hoardRush`: a light team party game, rules being thought through; the dungeon builder prototype is at `/#/dungeon-lab`) | `docs/games/hoard-rush.md` |
| Skull | no doc; `src/utils/skullLogic.ts`, `src/screens/SkullGameScreen.tsx` |
| Joining, rejoining, hosts, rooms closing, solo test mode, app updates | `docs/rooms.md` |
| Anything visual, Home, lobbies, safe areas, phone sizes | `docs/design-system.md` |
| Sound, haptics (the shared engine, per-game packs, emotes plan) | `docs/audio.md` |
| Firebase rules, CI, the issue → auto-fix pipeline, stats, dependencies, the Claude Code setup | `docs/infra.md` |
| A new game | `docs/adding-a-game.md` |
| Designing a screen | `docs/design-system.md`; `docs/design-brief.md` and `docs/design-context.md` are background only (no handoffs now) |
| Tutorials (Learn to play: a guided game on the real screens) | `docs/tutorials.md` |
| Helper (first-game tips, what's new) | `docs/helper.md` |
| Where things stand and what's next | `HANDOFF.md` |
| Why something is the way it is | `docs/decisions.md` — **search it by number, never read it whole** |

When a change lands, the docs change in the same commit (the `doc-keeper` agent does this):

1. Correct the doc that describes what changed.
2. Add a numbered entry at the end of `docs/decisions.md`: two or three lines on what changed, why, and any rule it
   leaves. The story of the bug goes in the commit message.
3. Update `HANDOFF.md` if the current state or the next tasks changed. It stays one page.
4. Every commit is logged in the changes lab's "Every commit" view: after committing, run `npm run changes:log -- --commit`
   before pushing. It commits the log as "<the change's subject> · changes lab", so Vercel's deploy (named after a push's
   last commit) says what it added; never name it "Changes lab: log". If there's something to see, also add the commit to the changes lab (`src/screens/changesLabData.ts`), adding a
   motion-lab situation if none shows it. Fill in the previous entry's hash, if missing.
5. Fold any `docs/changes/issue-*.md` notes (written by auto-fix PRs) into `docs/decisions.md` and delete them.

## Architecture

- **All game state lives in Firebase** at `games/{roomCode}`, one document per room, told apart by `gameType`
  (absent for Clocktower). There is no local store.
- **`src/hooks/useGame.ts`** returns one `game` object (state, `myPlayerId`, host flags, actions) passed to every
  screen. Screens never write to Firebase directly. What differs per game is one entry in `src/hooks/gameDefs.ts`.
- **Rules are pure functions** in `src/utils/<game>Logic.ts` or `src/utils/<game>/`: state in, changes or null out.
  Tests sit beside them (Vitest). New rules get tests.
- **Routing has no router**: `src/App.tsx` picks the screen from the game's state and `phase`; `src/main.tsx` splits
  off the dev pages (`/#/devices`, `/#/design`, the labs at `/#/dc-lab` (and `/dc-lab/wol`), `/#/lotr-lab`, `/#/duel-lab`,
  `/#/harmonies-lab`, `/#/wingspan-lab`, `/#/wingspan-table`, `/#/changes`, `/#/dungeon-lab`).
- **The host's phone runs the clocks** (night timers, turn timers, bots) and writes the result.

## Rules that have each cost a bug

- **Firebase rejects `undefined` and drops empty objects and arrays.** Never write `field: cond ? x : undefined`
  (omit the key). Every game's `normalize…` function must rebuild fields that can be empty.
- **Write with `update()` on paths, never `set()`** on a live room; never write `players/<id>/connected`, which
  presence owns.
- **Timers read state through a ref**, not the closure (`gameStateRef.current`), and guard against firing twice
  with a `useRef(false)`.
- **Create rooms with `generateUniqueRoomCode()`**, never `generateRoomCode()` directly.
- **`npm ci` must pass, not just `npm install`**: after changing dependencies, check with a clean
  `rm -rf node_modules && npm ci`.
- Screen-building rules (safe areas, `viewW()`/`viewH()`, `--pg-app-h`, lamp colours) load from `.claude/rules/ui.md`
  when working under `src/screens/`, `src/components/` or `src/design/`.

## Commands

`/ship` checks, documents, then commits and pushes (`.claude/skills/ship/`). `npm run dev` (Vite on the LAN) ·
`npm run lint` · `npm test` · `npx vitest run <file>` · `npm run build` (type-check + build; CI runs lint →
test → build on every PR and push to `main`).
