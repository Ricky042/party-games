# Design sync notes (claude.ai/design project "Party Games")

Project: https://claude.ai/design/p/2cedc396-6809-4042-85e5-2996a903ca17

- **2026-10-20: moved to a new Claude account.** The old account's project (`1b7c35a8-…`) is not visible from the
  new one (404), so a fresh "Party Games" project was created and the same 16 parts uploaded. Grades carried forward
  from the local cache, so nothing was re-authored. Another account change means the same: create a project, re-pin
  `projectId`, rebuild, upload everything.

- **2026-10-26: one project for every game, grouped.** The user chose one design system for the whole app rather
  than one per game. Each part has a doc in `.design-sync/docs/<Name>.md` (`cfg.docsDir`) whose `category` sets its
  group (Shared, Lobby, Home, then one per game: Fake Artist, Spyfall, Skull, Two Rooms, What On Earth so far;
  Clocktower, 7 Wonders Duel, Harmonies and DC to come). A new part needs a doc there or it lands in `general`.
  47 parts after this sync. The project also holds design's own work (`design_handoff_jld*/`, `templates/`,
  `uploads/`, `screenshots/`): never put those paths in a plan's deletes.

- **2026-10-26 (later): every game's group, and its real screens.** 138 parts. Groups now also: 7 Wonders Duel,
  Clocktower, Harmonies, DC, and a screen part per lamp game. Each game's screen part (`DuelScreen`,
  `ClocktowerScreen`, `HarmoniesScreen`, `DcScreen`, `FakeArtistScreen`…) runs the real screen on a local table in a
  situation built through the rules (`src/screens/*LabScenarios.ts`, each with a test that its seeds still reach their
  moments). Data helpers for designs: `duel`, `clocktower`, `harmonies`, `dc` (lower-case value exports).
  All 138 uploaded on 2026-10-26 (after the account swap; `projectId` unchanged).

## The design build (design-system/build.mjs) differs from the app's in three ways

- `src/firebase.ts` is replaced by `design-system/src/firebase-stub.ts`: the real screens reach Firebase through the
  stats store, and initializeApp throws on load without the keys (it took every card down). Nothing a design renders
  may touch the real database. Screens that save on mount must be guarded: ClocktowerScreen passes
  `isSoloMode: true` on the end screen so WinScreen doesn't save stats.
- `import.meta.env` is defined (esbuild has no Vite env): `BASE_URL` is the live app, so DC's card art (47 MB in
  public/, not uploaded) loads from botc-controller.vercel.app.
- `flattenForFirebase` lives in `src/utils/firebasePaths.ts` (pure) so the situations don't import roomStore.

## Previews that need care

- Clocktower's sky is position-fixed and drawn by `GameThemeProvider`: wrap the provider (not its children) in a
  frame with `transform: translateZ(0)` or the sky fills the whole card.
- `DcFrame` is the whole-screen ground (`height: var(--pg-app-h)`, a column): give it `height: 'auto'` and the
  direction you want. DC hand tiles size from their own box (a CSS size container): give each a sized cell.
- `MapCard` (Duel) positions itself absolutely: put each in a slot-sized box. `StructureMap` is 343 × 112 and
  centred, as on the table (`planTable`).
- A preview that plays a long game (Harmonies' situations especially) must do it in render, inside `useMemo`, not
  at module load: at load it can hold the page past the render check, which then sees an empty card (ScoreTable and
  AnimalCard each failed this way once). Lighter situations at load have been fine.
- Moments that animate away (DC's YOUR TURN!) need holding for the still: pause the animations at the frame wanted
  with a scoped `<style>` (`YourTurnBanner.tsx`). What On Earth's situations move `turnTimerEndsAt` past the
  "Get ready" window (`revealOver` in `lampLabScenarios.ts`) except free-for-all, which shows it.
- Situations built with the clock (timers, game ids, nomination and location ids) differ build to build; the tests
  mask them, the previews don't care.

## How this repo is synced

- The app is not a component library and has no Storybook. `design-system/` is a small package that re-exports
  the chosen parts from `src/design` (`design-system/src/index.ts`); nothing is reimplemented. To bring another
  part into the next sync, export it there and author `.design-sync/previews/<Name>.tsx`.
- Build before syncing: `npm run build && node design-system/build.mjs` (the stylesheet is the app's own compiled
  CSS from `dist/assets`, with the Google Fonts import from `index.html` put first).
- Converter: `--entry ./design-system/dist/index.js --node-modules ./node_modules`.
- The first sync (2026-10-14) was scoped to the core only: 16 parts. The 2026-10-26 sync added the lobby frame
  and controls, Home's tabletop scene and the five lobby objects. Still not synced: the seating oval and plan,
  medallions, clock face and HUD (they go in the Clocktower group), and every game's own components and screens.
- Values the design agent needs are exported lower-case from `design-system/src/index.ts`: `mainGames` and
  `homeExtras` (built exactly as HomeScreen builds them), `moreGames`, `tabletop`, and the lobby objects' colours
  (`sketchPad`, `dossier`, `pub`, `doors`, `board`).

## Gotchas

- Tokens are exported under lower-case names (`colors`, `type`, `radius`, `space`, `games`), because the converter
  treats capitalised value exports (`C`, `T`, `GAMES`) as components.
- `tokens.ts`'s `T` is too large for `tsc` to write as a declaration (TS7056). `design-system/build.mjs` tolerates
  that one error and `index.ts` re-exports it as `type` with an explicit type. Any other error fails the build.
- `GameThemeProvider` is the `cfg.provider`; with no `flavor` it gives the hub lamp. Previews that want a game's
  colours wrap themselves in a second `GameThemeProvider flavor={getGame(id)}`.
- The preview card adds a 24 px margin on every side, so a full-screen preview must be 48 px smaller than its card
  viewport (`Screen`: minHeight 619 in a 375 × 667 card). Whole phones (Home, More games, lobbies) use a
  423 × 860 card holding a 375 × 812 box. Anything `position: fixed` (`Sheet`, `LobbyLayout`'s fixed-height
  `Screen`) needs a parent with `transform: translateZ(0)` and a set height, plus `'--pg-app-h'` for the screen.
- Playwright must match the Chromium in `%LOCALAPPDATA%\ms-playwright` (build 1228 → `playwright@1.61.0` in
  `.ds-sync/`). On 2026-10-26 the 1228 headless shell had gone from the cache; `npx playwright install
  chromium-headless-shell` from `.ds-sync/` put it back.
- Windows: write preview files with the editor, not shell heredocs (quoting broke a batch).

- Design's token check: `build.mjs` adds `/* @kind other */` before every custom property in `styles.css`. Tailwind's
  `--tw-*` stay in its per-element rules (`*, ::before, ::after`, `::backdrop`, utilities) and still count as set
  inside component styles; that is expected.

## Known render warns (expected, not new)

- `[RENDER_THIN] … rendered height is 0px` on every card: `GameThemeProvider`'s wrapper is `display: contents`, so
  the measured root has no box. The screenshots are correct.
- `[TOKENS_MISSING]` for `--pg-from-*`, `--pg-to-*` and similar: motion variables set inline at runtime.
- `[FONT_REMOTE]`: the fonts come from Google Fonts by design.

## Not shown in previews

Hover, press and hold states; `SecretCard` while held; `Tally` strokes drawing in; `Toast` leaving.

## Re-sync risks

- The stylesheet is copied from the app's last `npm run build`. Syncing without rebuilding ships stale CSS.
- `docs/design-context.md` is shipped as the one guideline; if it moves, update `guidelinesGlob`.
- `conventions.md` names game ids, lamp fields, token names and icon names by hand. Re-validate it against the
  build whenever `games.ts`, `tokens.ts` or `icons.tsx` change.
- Fonts depend on Google Fonts being reachable from the design tool; there is no local fallback.
- Previews use invented but realistic content (player names, room code K7Q M2X); nothing reads live data.
