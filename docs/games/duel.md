# 7 Wonders Duel

A two-player game, base game only (no expansions). Built from `design_handoff_party_games/final_A/sevenwonders/HANDOFF_SEVENWONDERS.md`
(round 2, the "Horizon" design), one step of its §9 at a time. Decisions: #106, #108–119, #132, and the Nile Sunset v2 port #399–406.

**It has its own look, not Direction A:** the Nile Sunset v2 (#399–401), with its own type, colours, components and motion
(`src/components/duel/skin.ts`, `src/design/motion-sevenwonders.css`, `src/design/duel-nile.css`). Only its Home box and Create room use the
app's lamp (`games.ts`, hue 222).

## Where things are

- **State:** `DuelState` in `src/types/duel.ts`, `gameType: 'duel'`; in `useGame` as `duelGameState`. Two seats at most.
- **Data:** `src/data/duelCards.ts`: Ages I to III (23, 23, 20 cards), 7 Guilds, 12 Wonders, 10 progress tokens. Ids match the design's components.
- **Engine:** `src/utils/duelLogic.ts`, pure; each move returns the next state or null. Tests: `duelLogic.test.ts` (including 60 random games played to the end).
  - Setup and draft: `startDuel`, `pickWonder` (picks go A, B, B, A, then B, A, A, B; every one chosen, the last of a round too).
  - Moves: `constructCard`, `discardCard`, `buildWonder`.
  - Choices a move can call for, held in `pending`: `chooseProgress`, `destroyCard`, `buildFromDiscard`, `chooseStarter`.
  - Prices: `priceOf`, `cardPrice`, `wonderPrice`. Scoring: `scoreFor`. For the screens: `slotViews`, `citySummary`. `playAgain` starts a new draft with the same seats.
- **Saving:** screens save with `duelPatch(prev, next)`: whole changed keys, and per-field player writes that never touch `connected` or `left`. `normalizeDuel` rebuilds what Firebase drops.
- **Components** (`src/components/duel/`, the design's, used as given): `Scene`, `Faces`, `Pieces`, `Lift`, `Play` (the table's types and geometry context only; the table is `nile/NileTable.tsx`, #403), `TreeRead`, `CityView`, `Views`.
- **Screens:** `DuelLobbyScreen`, `DuelDraftScreen`, `DuelGameScreen`, `DuelEndScreen`, `DuelMenu`.
- **The Nile port (#399–401), `src/components/duel/nile/`:** `CardFace.tsx` (corner-badge card, `NILE_RATIO` 1.57 = `FRONT_RATIO`; a lifted card is a `CardFace` at 180 plus a caption), 73 card arts lazy-loaded by `useNileArt` from `gen/art.js`, `effectRows.ts` (glyph and hybrid effect rows), chain marks from the real `CHAINS`. `planTable`'s `sixCards` keeps the front row at 90 px or more, 82 on a short phone. `screens.tsx`, `Draft.tsx` and `Shell.tsx` draw the lobby, draft, card pick, progress pick, starter pick, Wonder pick and end screen; `LobbyView`, `DraftView` and `EndView` in `Views.tsx` are unused. The Menu, wait screen and tips are unchanged.
- **Cinematics (#401):** `Cinema.tsx` and `gen/cinema.js`: 14 game-moment and 12 Wonder cinematics, played from the `cinema` field of `duelMoments` instead of the banner (Wonder built, your science pair, conquest tokens of 2 and 5 coins, the seventh Wonder, Age II and III start). The ending plays only for a game this phone watched, never on a reload; a tie plays the civilian scene as "A draw" (`endingCinema`); Age I's start plays after Begin Age I in the draft (`openingMoment`, #405). The `/#/duel-lab` panel lists them. Their CSS keeps one-shot `transform-box: fill-box` entrances (an exception to #398, for animations that don't loop).
- **Generated files:** `gen/*.js` and `src/design/duel-nile.css` come from `tools/duel-nile` (`node tools/duel-nile/build.mjs`, `kit.mjs`, `cinema.mjs`, `css.mjs`; mockup source `A:\claude-work\wd/src`, read-only). Replace them, never hand-edit; eslint ignores `gen`.
- **The Nile table (#403):** `nile/NileTable.tsx` and `plan.ts`. A header (Age pill, whose move, code, Menu), their plate, the content place, your plate and a tab bar. **Table:** the tree as mockup minis (`TableTab.tsx`), the prompt and the front row. **War:** the road, pawn, tokens and "N shields from a capital" (`WarTab.tsx`). **Science:** seven pillars and the progress tokens (`ScienceTab.tsx`). **Cities:** towers, Wonders, tokens (`CitiesTab.tsx`). A sequence, a moment or a lifted card forces Table; a moved pawn shows War from 520 to 1000 ms. A city opens as a sheet under the header (both cities, #404); each of War, Science and Cities has its own backdrop (`TabBackdrop`), and War is the mockup's `warT` (`gen/kit.js`, `setWar`/`S`). Lifted card and city fixes: #404. The next three items describe the old table and are partly out of date: the tree is now the minis, the progress tokens live on the Science tab, and the front line is the War tab.
- **The 21-notes round (#406):** an opponent's play is a two-stage sequence, show then settle (`timingOf` in `duelSequence.tsx`). **Show:** `nile/TakeShow.tsx` (the card rises, "Priya played" pill, flies to a target by colour: brown/grey/yellow/blue/green/other). Builds a Wonder (card to a Wonder tile, tuck, gold, flash into the cinematic), war (card, War tab ring, pawn walks a trail, a lost token lifts off, "-2" pops on the coin chip, cinematic fades in) and a watched progress pick (ring, token flies to her plate) have their own shows. A taken card flies from its lineup slot (yours from the lifted card's spot). **Card view:** tapping a card opens the full-screen `NileLift` (`nile/CardView.tsx`: Take, Build wonder, Discard); a tree card opens it without buttons ("Still under N cards."). `nile/Sheets.tsx` draws the plate, progress token and Wonder popups. **Age hold:** the next Age's tree and cards stay hidden until the between-Ages cinematic ends, then are dealt. Cinematics run full-bleed to the bottom and behind the island. Lobby fills big phones with a tap-to-copy ROOM CODE plaque; the Menu Panel is fixed to `--pg-app-h`. Cities tab shows each unbuilt Wonder's price for both cities. **Retired:** the camera shift to a city, `Ghost` and the Banner (the Priya-is-choosing prompt is gone too).
- **Round 2 of the notes (#407):** the settle's flip (`rotateY` on the tile, 80 ms stagger), the uncovered cards slotting into the row from their tiles, the War beat (card lands on the road, then the pawn walks; `LAND_MS`, `Timing.linger` keeps the War tab up into a lost token's cinematic), curved flights, the layout-effect sequence (no flicker), the Age dealt from a deck, the eased tree shift. Either plate opens that city's sheet with the TRADING block. Lab: `blueHand`, `tradeBoth`, `mRevealTwo`.
- **Round 3 of the notes (#408):** your take's scrim is at full strength from the first frame (the lifted card's dim hands over; no flicker). `Cinema` fades out (`.cin-out`, 450 ms; Skip 240 ms; `onLeave` then `onDone`) over the table, which stays mounted; the Age cinematics fade in and, as they leave, the new Age's light and deal begin under them; the end screen's rows start as the ending fades. The opponent's science pair plays its cinematic for the watcher (`by: 'them'`). Fly-home and left-to-right front order: `CardView.tsx`, `plan.ts`.
- **Round 4 of the notes (#409), the endings:** a science pair that offers tokens is the progress-token pick on the pair scene itself (`Cinema` `pick`, `.pairtk` buttons over the scene's own tokens, foot panel with Take; the watcher sees "Priya is choosing…", the ring and the flight; the Great Library keeps the orbit screen). A game ended by its last move plays that move first: `DuelDraftThenTable` keeps `DuelGameScreen` up for the `ended` phase (`Sequence.winBy`, `onFinale`), then `EndingCinema` over the table fades out into `DuelEndScreen` (`noCinema`); a conquest lingers on the War tab, a science win dwells on its show. Conquest / Overrun / Science victory are `NileEnd` with `nile/WinPanels.tsx` (`NileWin`). Lab: `conquestMine`, `scienceMine`, `mMilitary`, `mScience`.
- **Wonder posters (#410):** every Wonder tile is a poster: own sky and extras (`tools/duel-nile/wonderposter.mjs`, `wArt(id, true)`), accent, tile body and line emblem (`WONDER_TONE`, `WONDER_EMBLEM` in `nile/ids.ts`, set as `--k --b1 --b2` by `toneVars`), art fading into the body by a mask (`.wp` in `css.mjs`). In the draft cards, the Build a Wonder pick (built = gold frame and seal), Cards tab, draft-done tiles, trays, Cities discs and the sheets. Five progress tokens sit in two rows; a lower front row's gap grows with the card (`arrange`).
- **The tree (`StructureMap`, #210; the old table's):** every card in its place on the table, as Middle-earth's: each face-up mini is all its colour, with what it does in that colour's ink (`MonoEffects`) in the strip the row below leaves showing (`MapCard`, sized by `miniPlan`). Its height follows the phone's, up to what six open cards leave (`planTable`). A taken card leaves nothing. Tapping a card you can take on your turn lifts it from the front row, as if tapped there. Any other face-up card pops out to read (`TreeRead`) and goes back: a takeable one (their turn) from and to the front row, one with others over it sliding in behind them, as in Middle-earth. A mini keeps its shape across the Ages, so a tall tree's are narrower.
- **Progress tokens:** the ones in play stand in a column each side of the tree (three left, two right); tapping one opens `TokensPanel`, all of them with the tapped one ringed.
- **The draft's motion (#214):** each Wonder taken flies from the offer to its slot, one at a time on both phones (`picksBetween`, measured on the offer it left, which stays drawn until it lands). `DuelDraftThenTable` keeps a phone that watched the draft on it after the eighth pick, showing both sets until On to Age I; a phone opening the room later goes straight to the table.
- **Names:** a player shows as `shortName` (first word, 12 characters at most) on every screen; a Wonder's draft slot shows its name whole, on two lines.
- **The front line (#215):** a notch for each of the 17 steps, the middle and every third taller, the pawn's pole standing on the notch. A token on the road covers the notch under it.
- **Skylines:** both cities are in their cards' colours; the sky's far Wonders aren't drawn on the table when a skyline stands there (`Backdrop` `plain`), only on short phones with no skyline, the draft and the lobby.
- **Cities:** the table's skip layers (a sequence, a moment) aren't laid over a city, so it scrolls while a move plays.
- **Reading a Wonder:** `WonderReadPanel` (`Lift.tsx`) shows its printed cost, what it costs you now, and each effect in words. Opened by the "i" on a plaque (draft, Build a Wonder), a taken Wonder in the draft's rows, or a plaque in a city (#132).
- **Moments and motion:** `src/screens/duelMoments.ts` (`momentsBetween`) and `duelSequence.tsx` (`sequenceBetween`) compare each state with the one before on each phone, so both players see the same thing whoever moved, and a reload replays nothing.
- **Solo test mode:** two seats, Alice and Bob (`createDuelSoloGame`).
- **The motion lab:** `/#/duel-lab` (also Home › Development tools › Motion labs): the real screens on a local table with a panel
  (`MotionLabPanel.tsx`, shared with Middle-earth's). Pick one of Priya's moves (`DUEL_MOTION`: building, discarding, a Wonder,
  the pawn, a token, a science pair, a reveal, an Age's last card, each instant win, and a take by colour: `mTakeBrown`, `Grey`, `Yellow`, `Blue`, `Green`, `Other`) and ▶ Run plays it through the engine;
  or any set situation, to play by hand. Watch from either seat; the other seat answers its own choices, and can keep
  playing. Set situations include `conquestMine` and `scienceMine` (Sam's own winning card), `oneCard` (one open card), `sciBoth` (symbols on both sides) and `theirProgress` (Priya's pick, held 6.5 s). The Menu has no situation: tap Menu. All tested.

## Rules as built

- **Price:** your fixed production first, then each one-of choice where it saves most, then Masonry or Architecture take two units off the dearest purchases, then the rest is bought at 2 plus what the opponent's brown and grey cards make (1 with a fixed-price yellow card). A chain makes a card free (Urbanism pays 4). Economy gives the opponent's trading coins to you.
- **Military:** shields push the pawn; the 2- and 5-coin tokens are taken at 3 and 6; 9 is the capital. The engine's pawn is flipped for the second player on screen so "positive" is always towards the opponent.
- **Science:** a pair of one symbol offers the board's progress tokens; six different symbols win.
- **End:** blue, green, yellow, guilds, Wonders, tokens, military, and a point per 3 coins. A tie goes to the most blue points, else it's shared.
- **Corrections confirmed from the user's copy:** the Shipowners Guild counts brown and grey together; the Sphinx costs two glass, a clay and a stone; the Rostrum chains to the Senate; the Appian Way costs a papyrus, two clay and two stone; Age II's 5-point blue card is the Courthouse.

## Sound

Its own pack, 'Nile at dusk' (`src/audio/packs/duel.ts` and `duelKit.ts`, #412, #413; details in `docs/audio.md`): about 92 cues, so every tap, tab, sheet, lift, beat and take step sounds, with 14 moment scores, 12 Wonder scores and a `nile` ambience bed. Cue names are fixed in `src/audio/derive/duelCues.ts` (a test checks the pack). A take's cues are timed from the show's own times (`derive/duelShow.ts`, scheduled in `nile/TakeShow.tsx`); each cinematic opens with its score, which fades when it closes (`nile/Cinema.tsx`); `yourTurn` plays once the table is idle, never on a reload. Taps are heard through one click listener reading `data-sfx` (`useDuelSfx.ts`, mounted by `DuelAudio.tsx`). Audition every cue in the SOUND pill of `/#/duel-lab`. Awaiting the user's listening feedback: nobody has heard it.

## Layout rules learned the hard way (#117–119)

- `NileTable` fills the whole screen and measures the notch and home indicator itself (`useInset`); `planNileTable(W, H, inset, age)` keeps content clear of them. Don't inset the scene instead: dimming, cities and panels must reach the screen's edges.
- A city is drawn only while the camera is on it or travelling back, or it shows in the gaps.
- A `Panel` runs to the screen's own edges and pads for the home indicator itself.
- "Put it back" needs its own keyframes: switching an animation to `reverse` under the same name doesn't restart it.

## Open

- **Nile port defaults to confirm (#399–401):** the pretorium and armory art mapping; symbols astrolabe to compass, plumb to trowel, law to scales; the table is the Nile one with its four tabs (#402, #403 ; not yet seen on a real phone). The Nile screens and cinematics are not yet seen on a real phone.
- **Seen in the design previews (2026-10-26, at 375 × 812):** the end screen's two-line title ("You take their
  capital", "Six symbols: you win") is covered by the panel under it; the "reveals 1" tab covers the card's colour
  label; a long Wonder cost (Statue of Zeus) runs under its price badge.
- **Set situations** for previews and a motion lab: `src/screens/duelLabScenarios.ts` (lobby, draft, each Age, a
  pair of symbols, each way to win), played through the engine, tested.

- **To confirm against the rulebook:** a Play again on an Age's last card is lost; a pair with no progress token left gives nothing; coins-per cards count themselves and Wonders at the moment they're built; a guild's coins are paid when built, counted in the city with the most at that moment.
- **Card data** other than the corrections above hasn't been checked card by card.
- **Simplified from the design's motion:** a fixed timeline, coins bump rather than arc, the opponent's replay has no lift, no chain glow.
- Every card's id, face-down ones included, is in the shared room state.
- Away and reconnect haven't been checked on two real phones.
- Root is designed but not built; it must take a hue other than 222.
