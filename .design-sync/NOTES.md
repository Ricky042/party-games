# Design sync notes (claude.ai/design project "Party Games")

Project: https://claude.ai/design/p/2cedc396-6809-4042-85e5-2996a903ca17

- **2026-10-20: moved to a new Claude account.** The old account's project (`1b7c35a8-…`) is not visible from the
  new one (404), so a fresh "Party Games" project was created and the same 16 parts uploaded. Grades carried forward
  from the local cache, so nothing was re-authored. Another account change means the same: create a project, re-pin
  `projectId`, rebuild, upload everything.

## How this repo is synced

- The app is not a component library and has no Storybook. `design-system/` is a small package that re-exports
  the chosen parts from `src/design` (`design-system/src/index.ts`); nothing is reimplemented. To bring another
  part into the next sync, export it there and author `.design-sync/previews/<Name>.tsx`.
- Build before syncing: `npm run build && node design-system/build.mjs` (the stylesheet is the app's own compiled
  CSS from `dist/assets`, with the Google Fonts import from `index.html` put first).
- Converter: `--entry ./design-system/dist/index.js --node-modules ./node_modules`.
- The first sync (2026-10-14) was scoped to the core only: 16 parts. About 35 other exports in
  `src/design/components` (seating oval and plan, medallions, lobby frame and controls, Home's tabletop scene, the
  lobby objects) are not synced yet. A game with its own look (7 Wonders Duel today, Harmonies later) is meant to
  get its own project when it is designed for, not to be added here.

## Gotchas

- Tokens are exported under lower-case names (`colors`, `type`, `radius`, `space`, `games`), because the converter
  treats capitalised value exports (`C`, `T`, `GAMES`) as components.
- `tokens.ts`'s `T` is too large for `tsc` to write as a declaration (TS7056). `design-system/build.mjs` tolerates
  that one error and `index.ts` re-exports it as `type` with an explicit type. Any other error fails the build.
- `GameThemeProvider` is the `cfg.provider`; with no `flavor` it gives the hub lamp. Previews that want a game's
  colours wrap themselves in a second `GameThemeProvider flavor={getGame(id)}`.
- The preview card adds a 24 px margin, so a full-screen preview must be 48 px shorter than its card viewport
  (`Screen`: minHeight 619 in a 375 × 667 card), and anything `position: fixed` (`Sheet`) needs a parent with
  `transform: translateZ(0)` and a set height or its bottom is cut off.
- Playwright must match the Chromium already cached in `%LOCALAPPDATA%\ms-playwright` (build 1228 →
  `playwright@1.61.0` in `.ds-sync/`).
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
