# DC Deck-Building: War of Light: Lantern Forge

A prototype mode of War of Light (`docs/games/dc-war-of-light.md`), decision #595 (2026-12-06). The user asked for "another
expansion called like war of light, engine builder or something", turning War of Light's keywords, mechanics and cards into an
engine builder, since the tools for it were there but "not fully supported". The user was away, so the design calls below are
Claude's (from an Opus Plan agent's plan) and are open for the user to overturn.

It is `st.wol` with `st.wlPool = 'forge'`. In the DC lobby's setup sheet it is LANTERN FORGE · PROTOTYPE, a sub-switch under WAR OF
LIGHT. It excludes Saltroad, Blackest Night and Lantern Ages and turns the hero draft on. There is no Home tile. The cards,
art, names and effects are War of Light's own; Forge adds an overlay of Battery lines on 54 of them.

## The Battery

Each player has a Battery, a zone of its own (`DcPlayer.wlBattery`).

- **Charge.** On your turn, a hand card with a Battery line can be charged instead of played. Its effect doesn't happen, and it
  isn't played or discarded (no "When you play", no Mill count).
- **Owned, not in the deck.** A charged card is owned and scores its printed VP, but is never in the deck. Its Ongoing and Defense
  text doesn't work there. Attacks, Super-Villains (Anti-Monitor, Superboy-Prime, Relic) and other effects can't reach it.
- **Size.** The Battery holds 4 (`FORGE_RULES.slots`). Each colour's Battery card (the five Central Batteries and the White Power
  Battery) holds one more while it is charged, 6 at most. Charging into a full Battery asks you to DISCHARGE a card of your
  choice to your discard pile.
- **Once a turn.** Each Battery line goes off once a turn unless it prints a limit (3 at most). A card just charged never sets off
  its own "when you charge another card". While a colour is dark, its lines are silent.
- **New trigger words:** charge, devour, dredge, and "met" (a Mill, Delirium or Tithe line on your card is met; a Battery line's
  own counts). A Dredge in the clean-up draw fires at the start of your next turn.

### Budget (held by tests)

At most 2 Power each time a line goes off; limits of 3 at most; draws of 1 only; at most 8 drawing lines; no VP from the Battery;
no gain, steal or attack.

## The lines

54 designs, 9 a colour, in `src/data/dcForgeLines.ts`; `forgeLineText(id)` writes each line's text from its data, so card and
rule can't drift. Each colour has one line that pays for playing another colour's cards (Yellow from Violet, Black from Blue, Red
from White, White from Red, Blue from Yellow, Violet from Black). "Limit n" is a printed limit a turn; "min n" the trigger's
threshold.

| Colour | Card id: trigger, effect |
| --- | --- |
| Yellow | FearGas: Madness, +1 · Kryb: turn start, may discard then draw · Despotellis: you discard, +1 · YellowImpulse: turn start, surveil 1 · FearLantern: Madness, surveil 1 · YellowRing: play Violet, +1 · Lyssa: Madness, +1 (limit 3) · Whisper: Madness, draw · YellowBattery: play Yellow, +1, +1 slot |
| Black | GentlemanGhost: turn start, may put a pile card on top · BlackRing: play from pile, +1 · UndyingWill: play Blue, +1 · DarkSummons: Dredge, +2 · Talia: Tithe met, +1 · DeathsEmbrace: Tithe met, draw · KidEternity: turn start, Undying +1 · Scar: play from pile, +1 (limit 3) · BlackBattery: play Black, +1, +1 slot |
| Red | DexStarr: Devour, +1 · RagePlasma: turn start, Devour 2 then +1 · Veon: charge another, +2 · BloodRage: play White, +1 · Razer: Devour cost 3+, draw · Skallox: Tithe met, +1 · Vice: your card destroyed, +1 (limit 2) · AtrocitusFury: Devour cost 3+, +2 · RedBattery: play Red, +1, +1 slot |
| White | MartyrsLight: Resurrect, +1 · LastRites: Dredge, +1 · LifeSpark: Tithe met, +1 · WhiteLight: play Red, +1 · WhiteRing: turn start, Tithe 6, +1 · SecondChance: Resurrect, may destroy from hand · LifeEquation: Tithe met, +1 and surveil 1 · BrightestDay: Resurrect, +2 · WhiteBattery: play White, +1, +1 slot |
| Blue | BlueRing: you surveil, +1 · HopeFlare: turn start, Mill 1 · RisingHope: Mill met, +1 · SaintWalker: 3+ milled this turn, +1 · ShadowThief: play Yellow, +1 · MirrorMaster: Mill met, surveil 1 · Warth: Mill met, +1 (limit 2) · ReverseFlash: 5+ milled, draw · BlueBattery: play Blue, +1, +1 slot |
| Violet | SapphireRing: Delirium met, +1 · Priestess: you discard, Mill 1 · Heartbreak: turn start, may discard then +1 · Carol: play Black, +1 · FatalDevotion: Delirium met, surveil 1 · Embrace: Delirium met, +1 (limit 2) · Zamarons: turn start, Delirium 4, +2 · LoveConquers: Delirium met, draw · VioletBattery: play Violet, +1, +1 slot |

(Ids drop their `wl` prefix. `dcForgeLines.ts` is the truth; if the table and the file differ, the file wins.)

## Claude's rulings (for the user to overturn)

- Charging doesn't play or discard the card: no "When you play", no Mill count.
- Battery cards can't be reached by attacks, Super-Villains or other effects; their Ongoing and Defense text is off.
- A card just charged never sets off its own "when you charge another card".
- A dark colour silences its Battery lines.
- A Dredge in the clean-up draw fires at the start of your next turn.
- Saltroad's Caravan was deliberately not moved onto a shared engine (so Saltroad can't break): the Battery is its own small
  module hooking `fire()`.

## Code map

- `src/utils/dc/forge.ts`: rules and bot helpers.
- `src/utils/dc/wol.ts`: `fire()` adds Battery sources (keys `tb:<inst>:<i>`), the `met`, `devour` and `dredge` hooks,
  `forgeBegan` in `wolBegan`, and the `fg:charge:<inst>` moves.
- `src/utils/dc/core.ts`: the `setDcBaseOptions` `forge` option, `ownedCards`, `normalizeDc`, `dcToLobby`. Champion hints and Move
  grades are off in any `wlPool`.
- Screens: `components/dc/view.ts` (`setForgeView`; `faceOf` appends "Battery — <line>"); `CardFace.tsx` (a green BATTERY tag with
  `BatteryMark` from `wlMarks.tsx`); `barsData.ts` and `PillBars.tsx` (green Battery pills in the ON bar, lit "✓ went off");
  `DcGameScreen.tsx` (CHARGE INTO YOUR BATTERY, or CHARGE · DISCHARGE ONE, in the card zoom); the lobby is `DcLobbyPass.tsx` and
  `DcLobbyScreen.tsx`.
- Rulings: a Battery keyword in `src/data/dcRulings.ts`.
- Lab situations 179 to 183 in `src/screens/dcLabScenarios.ts`: `wl-forge-lobby`, `wl-forge-table`, `wl-forge-charge`,
  `wl-forge-discharge`, `wl-forge-zoom`.
- Tests: `src/data/dcForgeLines.test.ts` (the budget), `src/utils/dc/forge.test.ts`.

## Bots

They are the War of Light bots (BotSet `wol`). The charge hook is in `drive.ts` for every level; Champion plays as Master; the
lobby's levels are capped like Lantern Ages. The charge choice is `forgeLineWorth`, a first heuristic.

## Sim read (2026-12-06)

Expert in every seat, 40 games each of 3, 4 and 5 players: `npm run sim -- --set forge --balance --games 40` ("Lantern Forge
scorecard"; `--set wol` for plain War of Light; `pool.ts` counts trophies for forge too). Forge against plain War of Light under
the same bots:

- rounds 25.8 / 25.6 / 25.4 against 25.4 / 23.9 / 24.1;
- winner's VP 80.8 against 78.0;
- a 25+ Power turn in 39.6% of seat-games against 36.0%;
- 0 engine issues, 0 stalls.

Reading: Forge plays about 1.5 rounds longer and slightly hotter, close to plain War of Light. Both run long under the Expert; the
13 to 20 round band in `dc-war-of-light.md` was read on the Master. Hero flags: Sinestro low (0.22), Kyle Rayner and
Psycho-Pirate highish. Mono-colour decks are rare and score low.

## Open items

- Real-table play by the user.
- Tune the bot's charge heuristic (`forgeLineWorth`).
- Is 4 slots right?
- Sinestro.
- Helper tips (not written).
