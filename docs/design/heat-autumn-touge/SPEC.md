# Heat: Autumn Touge (design V, finished)

The chosen look for Heat: Pedal to the Metal. A full-bleed circuit map, a draggable lacquer sheet at the bottom, and two
painted worlds: the USA track is **Maple Pass at dusk**, the Great Britain track is **Ginkgo Valley at dawn**. The design
board is `index.html`, every animation is on `motion.html`. Code: `src/screens/heatDesigns/DesignV.tsx` (Lobby, Plan,
Resolve) and `DesignVFull.tsx` (design id **W** in `/#/heat-designs`: the rest of the screens), with the shared kit in
`src/screens/heatDesigns/u/` (`theme.tsx`, `kit.tsx`, `World.tsx`, `Circuit.tsx`, `sheet.tsx`, `parts.tsx`, `u.css`,
`w.css`). Every screen runs on real engine states from `samples.ts`.

Lab URLs: `/#/heat-designs?d=W&s=<screen>&track=usa|gb&z=0|1|2`. Screens: `lobby plan resolve lights menu lap spin
waiting watching podium`. Extra params: `sheet=0|1|2` (plan sheet snap), `step=slipstream|discard`, `who=other`,
`lamps=0..5`, `anim=1` (start-light sequence), `open=rules|sound|share|leave`, `notch=1` (simulates an iPhone: `--pg-safe-top` 59 px, `--pg-safe-bottom` 34 px on the frame; all board shots use it).

## Principles

1. **The road is the hero.** The circuit fills the screen; everything else sits on a sheet that can be dragged away.
2. **One world per track.** The lacquer, brass and washi are the same in both worlds; the sky, trees, village, light
   and accent colour change. All of it is one `Theme` (`u/theme.tsx`), read from context.
3. **Heat reads as heat.** Vermilion `#E2412B` is the danger colour in both worlds and always comes with a flame.
4. **One thumb.** Every control sits in the bottom third; the top holds only reading (standings, state chips).
5. **Your hand is yours.** Only your own hand and plan are drawn; other cars show their cards when played.
6. **Motion is information** (the lamp lit, the car that moves, the card that flips), never decoration alone, and all
   of it stops under `prefers-reduced-motion`.
7. **Fill the phone.** 430 × 932, 390 × 844 and 375 × 667 are all checked; the map shrinks first, controls never.

## Tokens

Colours are in `THEMES` in `u/theme.tsx`.

| Token | Maple Pass (USA) | Ginkgo Valley (GB) |
| --- | --- | --- |
| accent / accent lit | `#C8321F` / `#FF8A5C` | `#E0A52A` / `#FFE58A` |
| tag (labels on washi) | `#B3261E` | `#2D6A8E` |
| lacquer / lit / deep | `#3B0F14` / `#6A1D22` / `#1C0709` | `#12304A` / `#235678` / `#08182A` |
| washi (top / mid / deep) | `#FFF6E2` / `#F7EBD0` / `#E6D2A6` | `#FBF8EC` / `#EEF0DE` / `#CFDBC6` |
| ink / ink soft | `#1D1626` / `#5B4757` | `#14263A` / `#4A6070` |
| eyebrow / soft text | `#F3A890` / `#E8B9A0` | `#A9D6E6` / `#B9D0DC` |
| tray (hand box) | `#14060A` to `#2E0F15` | `#06121E` to `#0F2A40` |
| heat / danger | `#E2412B` | `#E2412B` |
| sky | dusk: navy to violet to rose to amber | dawn: slate blue to mist to peach to cream |
| world | red maples, torii, stone lanterns, embers, a snow-capped peak | gold ginkgo, temple village and pagoda, rice terraces, cranes, blue mist |

Shared: cream `#FFF6E2`, brass `#D4A94E`, brass lit `#FBE6A2`, brass deep `#7A5A18`. Player car colours: `colorOf(seat)`.

Type: **Cinzel** 700 to 800 (headings, buttons, eyebrows, caps, letter-spacing 1 to 4), **Barlow Condensed** 700 to 800
(names, chips, small numbers), **Bodoni Moda** 800 (big numerals, speed, places), **Figtree** (body). Sizes: eyebrow 8.5 to 15,
chip 13, names 18 to 21, button 15 to 17, wordmark 52 to 70, numerals 15 to 50.

Surfaces: **lacquer** (sheet, chips, buttons, plinths: grain, top sheen, a brass line inset 4 px, corner studs, a
3 to 4 px dark underside), **washi** (notes, fields, postcards, result rows: fibre texture, soft shadow, a thin brass or
jade edge), **tray** (the hand's recess: near black, inset shadow, brass hairline).

Radii: sheet 26 top, panels 16 to 20, chips pill, buttons 16, cards 12 % of width. Padding: 10 on a phone under 400 wide,
else 14 (16 on the lobby and join).

## Components

- **Stage** (`sheet.tsx`): the world with the top and bottom safe areas measured, sizes handed to children.
- **MapLayer / Circuit**: the track, drawn to the space above the sheet and eased to size as the sheet moves; its edges
  fade into the world. Cars are small top-down car shapes with a number plaque for each corner limit; the next corner
  pulses; your car carries a YOU tag; the moving car carries a ring.
- **StandingsRow**: the bar across the top is the **standings**, not the turn order (they coincide in Cars move, because cars
  move leader first). One slot per car in race order: place, car, and the gap in spaces to you (+2 is two ahead; you show
  "You"). A small "Standings" label sits under its right end. The moving car's slot turns brass. It starts below the top safe area.
- **Chips**: round state chips under it (`R3 Plan`, `4/5 locked`).
- **Note** (washi card above the sheet): pace note in Plan, "now moving" in Resolve, "You finished" when watching,
  "Waiting for" when locked in. **PacePill**: next corner, spaces away, the cost at your speed (Clear road, Free, -N Heat,
  Spin out!).
- **SheetShell**: lacquer sheet with a brass grabber. Plan snaps to three heights (peek, half, full); Resolve to two.
  **PopTray**: the hand rises out of a box whose front lip is the grabber, so the cards overlap the sheet's top edge.
- **GearGate**: four gears in a recessed slot with a brass knob; a red dot on a gear that costs Heat to shift to.
- **Dial**: washi gauge in a brass bezel, a spring-loaded needle; Speed (0 to 20, a range when Stress cards are in play)
  and Heat (0 to 6, red zone at 1).
- **HeatCardFace**: speed 1 to 4 (a seal and a leaf, track-coloured), upgrades 0 and 5 (brass), Heat (ember), Stress
  (lightning, "?"). Selected cards lift with their pick order.
- **Btn**: sun (brass, the main action, with a sheen), jade (yes), lacquer, slate (undo, no). 52 px tall when big.
- **Panel / Plaque / Lantern / Leaf / Wordmark / Gantry**: the lacquer panel, the speed-limit plaque, the swaying lantern,
  maple and ginkgo leaves, the HEAT wordmark with a slow glint, the five-lamp start gantry (`DesignVFull`).

## Screens

Each screen below exists on both tracks; the board shows them side by side.

1. **No join screen.** Joining and creating a room (name, code, open rooms) is Home's job and already built; Heat starts at its lobby.
2. **Lobby.** Wordmark and a lantern-hung room-code plaque (tap to share), placed below the safe area with the title, so neither is clipped (title drop 22 px, 10 px on short phones); "The grid": six bays in two staggered columns
   (car, name, Host / Driver / Bot with a three-pip level you tap to cycle, a remove cross; empty bays say "Add a bot"); two
   track postcards (a painted scene, a mini circuit, laps and corners; the chosen one lifts and wears a CHOSEN seal);
   `Lights out: start` (sun, needs 2 cars).
3. **Start lights.** Map below a five-lamp gantry; "Lights out and away we go". Bottom sheet (not draggable) with four stat
   chips (Grid slot, Laps, Corners, Heat) and "Round 1 opens when the lights go out". With `anim=1` the lamps light one by one
   0.7 s apart, go out together at 4.9 s and GO! shows for 2.2 s.
4. **Plan.** See below (peek, half, full).
   - *Peek*: hand, then a compact row (gear gate, Heat chip, Speed chip), then Lock in.
   - *Half* (default): the hand, then Speed dial, gear gate, Heat dial, a status line ("3 cards set"), Lock in.
   - *Full*: the same, then tabs Standings / Log / Rules. The pace note hides.
   - Lock in reads `Lock in · speed 10`; `Pick N cards (1/3)` until the set is complete; `Stalled · lock in` when the hand
     cannot fill the gear; `Locked in · tap to change` (slate) after.
5. **Locked in, waiting.** Note: "Waiting for" the names still to plan. Sheet: your gear, your cards in the tray, a chip
   for each other driver (locked, waiting dots, or **away** in amber), `Locked in · tap to change` (slate).
6. **Lap banner.** When your car crosses the line, a full-width lacquer band: "Lap complete" (or "Final lap"), `Lap 1 of 2`
   in large numerals, a leaf at each end. 2.8 s.
7. **Cars move: react / slipstream / discard / other car.** Map with the mover's ring; Note card "Now moving · gear N",
   name, spaces from to, big speed. Sheet sized to the step: react (dials, Cooldown / Boost / Adrenaline, a corner cost
   line, `Done`), slipstream (`Yes, draft +2` jade / `No, stay` slate), discard (pick cards, `Discard and draw`), someone
   else's turn (their played cards flip face up in a tray, the corner line).
8. **Spin out.** On top of Cars move: a darkening vignette, a washi stamp `SPUN OUT` in vermilion with a dashed inner
   border, rotated -9 degrees, a chip with the car and the corner, and "Back before the line · Stress in the hand · 1st gear".
9. **You finished: watching.** The plan phase for a finished driver: a gold medal Note ("You finished 2nd", Heat left),
   a two-snap sheet (peek line "Nothing to plan. Watch the others finish."; half: tabs Standings / Log / Rules). Chip
   `Watching`, and `N still racing`.
10. **Menu and rules.** A dim scrim over the map, a sheet rising from the bottom: header with the room code, accordion rows
    How to play (five rule cards), Sound, Share the room, Leave the race (red; hands the car to a bot), then
    `Back to the race`.
11. **Results podium.** `CHEQUERED FLAG` and the track and laps; three plinths, 2-1-3 (heights 54 to 128), each car popping up
    as its plinth lands, a leaf crown on the winner, Heat left under each name, "Round N" under each plinth; 4th and below in
    a washi card (place, car, name, round, Heat); `Race again` (sun; host) and `Back to the lobby` (lacquer); leaves fall.

## What each track changes

Only the `Theme`: palette (above), the world (`World.tsx`: sky, ridges, trees, props, rays or mist, leaf kinds), the wordmark
colour, the washi's edge colour, the speed-limit ring (red or blue), and the card faces (`FACE_USA` / `FACE_GB`: sunburst
seals vs wave bands). Layout, sizes and motion are identical.

## Layouts at the three phones

Everything is built from the measured size of the stage (`useSize`), not from fixed numbers.

- **430 × 932**: cards up to 70 wide, dials 77 (18 % of width), the map is largest; extra air above the sheet.
- **390 × 844**: the reference. Peek sheet is the hand's visible 72 % plus gear row plus Lock in (about 200 px with the
  safe area); half adds 96 px of dials; full is 74 % of the screen height.
- **375 × 667**: padding 10, cards about 58 wide, dials 58 (minimum), lobby uses its small mode (tile height 46, wordmark
  52). The start-light screen shrinks the map, not the gantry; the podium's plinths drop to 54 to 92 tall.

Safe areas use `var(--pg-safe-top, env(safe-area-inset-top, 0px))` and the bottom twin; the stage measures them, the top bar, lobby, podium, menu and every overlay start below the top one, and the sheet pads its bottom with the other. 375 × 667 opens the plan sheet at peek so the map stays visible with a notch.

## Motion (details on `motion.html`)

All motion is CSS (`o/autumn.css`, `u/u.css`, `u/w.css`) except the sheet, which follows the pointer and eases to a snap.
Under `prefers-reduced-motion: reduce` every `.au` animation is switched off; the lamps show lit, the banner, plinths,
cars and menu are shown in their end state.

## Known weak spots

- Start lights on a 375 × 667 phone leave a small map (the grid cars are close together); the lights are the point there.
- The podium and the spin stamp sit on the world scene; the busy trees can compete with small text (a scrim helps on the
  stamp; the washi card carries the podium text).
- Lap times are not in the engine, so the podium shows the **round** each car finished in.
- Away drivers: the design shows the chip; what the host can do (wait, skip, bot takes over) is not drawn yet.
