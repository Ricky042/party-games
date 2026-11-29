# Design system: Direction A (`src/design/`)

Decisions: #73, #75–77, #87, #107, #120–122.

The app's design is **Direction A, "the lamplit table"**, built from these handoffs (all in `design_handoff_party_games/final_A/`):
- `HANDOFF_A.md`: everything (tokens, components, printed card backs, icons, role medallions, CV3 Clocktower, the other games, motion).
- `hv4/HANDOFF_HV4.md`: Home, "the tabletop scene" (replaces A's HV3 fan).
- `night/HANDOFF_NIGHT.md`: Clocktower's night and dawn screens.
- The earlier unified system it builds on: `HANDOFF_unified.md`.

**Principles:**
- **One table, different lamps.** Each game's lamp (`games.ts`) sets its table, raised, deep, accent, pool, foil and wood colours. Screens read them through `useGameTheme()`; never hard-code a game colour.
- **Yellow (Highlighter) is you**, read through `lamp.you` in exactly four places: your token's ring, the "You" label/plate, the one primary button, and the tray edge while it's your turn. **Clocktower's lamp makes it gold.**
- **Fonts:** Bodoni Moda (display) + Recursive (everything else, mono for codes and clocks). **Cinzel** replaces Bodoni in Clocktower only, never under 16 px (`typeFor(lamp)`).
- **The lamp pool** (`LampPool`): one flat ellipse of lit table under the thing that needs attention.
- **Printed card backs** (`PrintedCardBack`, `cardBacks.ts`) on every face-down card; `cardBackBackground()` gives the plain tiled pattern (used on Home's box lids and What On Earth's used letters).
- **Material:** wooden tokens (a 2 px lower edge), cards with a Bone edge.
- **Motion:** every animation plays once on an event and has a reduced-motion fallback (the big `@media` block at the end of each motion file).
- **Fill the phone.** Every screen grows and shrinks with the viewport; the sizes that matter are 390 × 844 (iPhone 14)
  and 430 × 932 (iPhone 14 Pro Max). No fixed 375-wide layouts.
- **No page scrolling** on play screens at 430 × 932, 390 × 844 and 375 × 667; long lists scroll inside their own frame.

**Clocktower (CV3):** a violet sky that changes with the phase (`CLOCKTOWER.SKY`, painted behind every screen by `ClocktowerSky` in `theme.tsx`; `App.tsx` computes `skyPhase`), stars at night only, gold "you", Cinzel titles, engraved role medallions (`Medallion`, `src/data/medallions.ts`; characters without a drawn glyph show their frame + initial). **Prey stays on A's plain teal lamp** (yellow you, Bodoni, plain role icons).

**Home (HV4):** the tabletop scene (`TabletopScene`, `tabletop.ts`): the place card with the room code, a hanging lamp over the stack of five main games, two more lying on the table beside it (today Middle-earth and the DC Deck-Building Game; a coming-soon placeholder, `comingSoon` in `games.ts`, opens Create room with a disabled "Coming soon" button and makes no room), All games / Development tools at the foot. **Never more than five on the stack and two beside** (the user's rule): a new front-page game sends another off Home, onto the All games screen only (`moreOnly` in `games.ts`). **All games** (`MoreGamesView`, view `moreGames`, opened by the link and the "See all" box) lists every playable game as a painted banner (`src/design/moreArt/`, one art file per game): the five on the stack first in Home's order, then the rest, with a player-count filter (#378, #379). The table boxes put the player count beside the name (#107). Pinned to the full screen (`position: fixed; inset: 0`) because viewport units come up short on iPhone. A round **What's new** button (the `spark` icon) sits left of You: a dot in Home's light colour (never Highlighter) while there is something unread, and a sheet pops once after the entrance when the phone is behind (#422, `docs/whats-new.md`).


## Sizing and safe areas (these have each caused repeated layout bugs)

- **Screen height:** `--pg-app-h`, kept by `design/appHeight.ts` (#77). `Screen fixedHeight` is `position: fixed` at that height. Don't use `100vh`/`100dvh`: an iPhone home-screen app reports them short at launch.
- **Notch and home indicator:** always `var(--pg-safe-top, env(safe-area-inset-top, 0px))` and the same for bottom (#120), never bare `env(...)`, so the phone-size preview and the iPhone 14 simulation can set them.
- **Top inset guard (#485):** `guardSafeTop()` (`design/safeTop.ts`, called in `main.tsx` after `applySimulation`) runs only in an iPhone home-screen app. When `env(safe-area-inset-top)` is reported smaller than the phone should have, it sets `--pg-safe-top` to 59 (screen 852 tall or more, Dynamic Island), 47 (812 or more, notch) or 20; it checks at 250 ms, 1 s, on orientation change, `pageshow` and return to the app, and never acts in a preview or simulation. DC screens start lower (#491): `--dc-safe-top` (`motion-dc.css`) is the notch inset + 8, clear of the iOS status bar's glass blur, which runs past the inset. Every DC top read is `var(--dc-safe-top, var(--pg-safe-top, env(...)))`: `DcFrame`, the overlays pinned under the strip (that gap plus the strip, so change them together), the lobby, end screen, sound panel, knock sheet, final count and the emote layer's fallback probe. New DC code reads `--dc-safe-top`, not `--pg-safe-top`. Behind the status bar, `DcFrame` lays its own ground (the paper and its dots, seamless) down to just above the strip (#492); a header that runs up under the notch passes `topBand={false}`. The band is `position: fixed` (#498). App-wide, `index.html` carries an invisible `.remove-blur` strip (fixed, 11 px, top, highest z-index, solid colour clipped to text so it paints nothing), shown only in `display-mode: standalone`: the r/PWA fix for iOS 27's dark shade at the top (#499). Beside it, a script in `index.html` slides a near-clear fixed panel across once after load (iPhone home-screen app only) and leaves it parked off-screen (#500). Keep both; the status bar stays `black-translucent` (#496).
- **Sizing from the window in code:** `viewW()` / `viewH()` from `design/simulate.ts`, never `window.innerWidth` / `innerHeight` (#121). CSS media queries still see the real screen.
- **No page scrolling** on play screens at 375 × 812, 360 × 780 and 375 × 667.
- **Checking sizes:** Development tools → Phone sizes (`/#/devices`, `screens/DevicePreview.tsx`) shows the app in several phone frames with each one's notch drawn; Development tools → Simulate iPhone 14 size pins the app to 390 × 844 on a bigger phone.

## Lobbies (#75, #76)

Clocktower's is the séance (`components/botc/Seance.tsx`; Prey keeps the older one in `SeancePrey.tsx`). The others each
have their own object in `design/components/LobbyObjects.tsx` (sketch pad, dossier, pub table, doors, board), with
settings in a `SettingsStrip` that opens a sheet. No lobby has a Share button: the code is read aloud. Motion:
`design/motion-lobby.css`.

## Games with their own look

- **7 Wonders Duel** is not Direction A: the Nile Sunset v2, with its own type (Forum, Figtree), colours, components and motion (`components/duel/skin.ts`, `components/duel/nile/`, `motion-sevenwonders.css`, generated `duel-nile.css`). Only its Home box and Create room use the app's lamp. See `docs/games/duel.md`.
- **Harmonies** uses Direction A's lamp with its own art (`components/harmonies/art.ts`).

## Sound and haptics

Every sound and vibration goes through the shared engine in `src/audio/`; screens never make their own. See `docs/audio.md`.

## Design handoffs

The claude.ai/design project "Party Games" is the design system for the whole app (#128, #182): the shared parts,
the lobbies and Home, then a group per game (each part's group is set in `.design-sync/docs/<Name>.md`). How to
re-sync it is in `.design-sync/NOTES.md`; run `/design-sync` after changing a synced part. Briefs for Design are in
`docs/briefs/`.

Design arrives as a handoff folder under `design_handoff_party_games/final_A/` (not in git), usually with component
code to use as given. Rejected and not to be built unless asked: the day screens of round 10 (`final_A/day/`) and the
arcade redesign.
