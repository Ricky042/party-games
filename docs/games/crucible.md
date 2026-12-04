# Crucible

A drafting engine-builder for 2 to 5 (bots count as seats; key `crucible`). Rival alchemists draft cards together each
Age, build a deck and a workshop, and score only by filling orders. A **prototype** on the More games shelf (PROTOTYPE
chip, hue 275, emblem an alembic, card back `phial`), with a solo entry (2 to 5 seats, bots or hot-seat). Not yet
played on a real phone.

## Why it exists (the user's rulings, 2026-12-04)

War of Light snowballs: Power is its only currency and turns straight into VP, card draw drives every combo and the first
combo wins, Attacks loop through long turns while Defenses do nothing for a deck, and equal bots all play one strategy
and finish far apart. The user: "my target is a balanced experience and enjoyable one". They like heavy games, long combo
turns and many unique cards ("a lot of them are unique and that's a part of the charm"); no theme had to stay. Turned
down on the way: a fixed supply of 10 piles ("boring") and an area-majority sectors board ("ignore this whole sector
stuff"). Asked for: a game built around a simultaneous draft. The design below was approved with "let's get it going".

## Rules as built

- **Essence.** Cards make Ember, Tide, Bloom and Gold. Gold is the workshop's money (most costs are Gold plus a colour);
  colours fill orders. The bank: any 3 essence become 1 of your choice, at any time in your turn.
- **Start.** Ten cards: Ember Spark ×2, Tide Drop ×2, Bloom Sprig ×2, Copper Bit ×3, Ladle (any) ×1. Hand of 5.
- **Three Ages,** each a Draft and then a Brew. The game ends after Age III's last turn.
- **Draft (everyone at once).** Each seat gets a pack of 7 unique cards, slotted by kind (Recipes / Apparatus /
  private Commissions): Age I 4/2/1, II 3/2/2, III 3/1/3. Pick 1, then the packs pass (left, right in Age II, left).
  Picks go to your **Reserve** (8 cards; some Apparatus add more): picking into a full Reserve throws a card away with
  the pick (it can be the card picked: a hate pick). **Catch-up:** the seat(s) with the fewest VP get an 8th card and
  take two on the first pick (Age I: the last seat in turn order). An optional pick clock (off, 60 s, 30 s); the host
  picks for bots, away seats and anyone out of time. At each Age's start, players + 1 public orders join the board.
- **Brew (in turn).** Each seat takes 4 turns an Age (3 as an option); the first seat is random, then moves on one each
  Age. On your turn: Apparatus start effects; then in any order play cards, tap Apparatus (once each), bank,
  **recruit** a Reserve Recipe (paid; it goes to your discard pile), **build** an Apparatus (5 slots; a sixth replaces
  one, which is gone), and **deliver one order** (a public one on the board, or a private one from your Reserve). At the
  end your **Crucible keeps 2 essence** (more with some cards); the rest is lost. Discard, draw 5.
- **No reshuffle in the middle of a turn:** an empty deck stops drawing until your next hand. No turn can loop.
- **Orders are the only VP.** VP by size: 3→2, 4→3, 5→4, 6→4, 7→5, 8→6, 9→7, 10→8, 11→9, 12→10; a private order +1;
  an order needing all four essences +1 (`crVpFor`, `src/data/crucible/make.ts`; the data tests hold every order to
  it, a condition may add 1). The first to deliver a public order takes it and the board refills; one nobody takes
  gains +1 VP each new Age (at most +2). An undelivered private order scores nothing.
- **Spoils.** Curdle N takes essence from a foe's Crucible (the biggest pile first); Sour N makes the foe lose the
  first N essence they make next turn (at most 2 held). You may Spoil only a foe with as many VP as you or more, each
  foe once a turn. Ward on an Apparatus makes each Spoil against you smaller (2 at most in all).
- **Draw** makes no essence and costs about 2 Gold a card.
- **Winning:** most VP, then the biggest order delivered, then the most essence kept; else a shared win.

## Cards

160 drafted and public cards plus 5 starters (`src/data/crucible/`: `age1.ts`, `age2.ts`, `age3.ts`, `starters.ts`):

| | Recipes | Apparatus | Private orders | Public orders |
| --- | --- | --- | --- | --- |
| Age I | 24 | 12 | 8 | 10 |
| Age II | 20 | 12 | 12 | 10 |
| Age III | 18 | 8 | 16 | 10 |

Shells: core, brewer (big chains, a huge order late), shop (cheap steady essence, a small order every turn), collector
(private orders, Reserve), transmuter (converting essence), saboteur (Spoils). A card is data (`types.ts`: ops `make`,
`draw`, `lose`, `convert`, `spoil`, `keep`, `ease`, `if`); its text is written from the data by `crText`, so the two
can't drift. Data rules: no op makes VP and no card counts anything for VP; a card that draws makes no essence; a
convert gains at most one.

## Code

- `src/types/crucible.ts`: the room (`CrState`, `CrPlayer`, `CrTurn`).
- `src/utils/crucible/ops.ts`: essence, paying (`payFrom`), Ease, the op interpreter (`runOps`), the answers filled in
  when a move leaves them out (`autoAny`, `autoConvert`, the Spoil target), constants.
- `src/utils/crucible/crucibleLogic.ts`: lobby (bots, settings), `startCr`, the draft (`crPick`, `resolvePicks`),
  the Brew (`crPlay`, `crTap`, `crBank`, `crRecruit`, `crBuild`, `crDeliver`, `crEndTurn`), ranking, `normalizeCr`,
  `crPatch` (changed fields only), `applyCrMove`, and `crHostStep` (the host's tick: picks for bots and away seats,
  resolves a draft round, plays one move for a bot or away seat).
- `src/utils/crucible/crBot.ts`: the bot (easy, medium): drafts by a card's worth for the turns it has left with a
  little weight on what the leader wants; brews greedily (draw, play, tap, deliver the best, bank toward an order it
  nearly has, build, recruit).
- `src/utils/crucible/crSim.ts`: plays bot tables to the end, checking at every step that each card is in one place,
  essence never goes below 0, Sour and slots stay in bounds, and the room survives a Firebase round trip unchanged.
- `src/utils/crucible/crRoom.ts`: Play again (back to the lobby with the same seats, bots and settings, a new seed).
- No new Firebase path (the room is `games/{roomCode}`), so no rules change.
- **App:** `useGame`'s `crMove` (applies a move, writes `crPatch` with update()) and `crUpdate` (host and lobby writes);
  the host's phone runs `crHostStep` every 500 ms (`src/components/crucible/useCrHost.ts`: state through a ref, a busy
  guard, away seats after 20 s, the pick clock). Records: `noResult` (prototype). Watchers see seats, VP, the Age and
  turn, the board and the log, never hands, packs or Reserves (`cruciblePublicView`).

## Screens

`src/screens/CrLobbyScreen.tsx`, `CrGameScreen.tsx`, `src/components/crucible/` (`crLook.ts` colours: indigo glass,
copper and brass, the four essences as lit liquids). A night apothecary, designed by Claude (no design round).

- **Lobby:** seats with bots (easy, medium) added and removed by the host, turns an Age (3 or 4), the pick clock; a
  compact mode under 720 px tall.
- **Draft:** the pack as a grid sized to the space (3 or 4 columns, so 8 cards fit at 375 × 667); tap a card to read it,
  PICK; take-two banner; Reserve n/cap; a sheet to throw a card away when the Reserve is full; the board folds away.
- **Brew:** seats; the board (orders you can deliver glow, your private orders in a Yours tray); the workbench of five
  Apparatus slots and four vials (liquid in proportion, lit glass, sized from the phone's height); the hand in one row
  (tap to raise, choices inline, PLAY); Workshop (recruit, build, deliver, replace), Bank, Deliver, End turn with a
  keep sheet. Off turn the vials read "Your Crucible · kept"; a toast when you're Spoiled.
- **Over:** a compact row per player (tap for their orders), Play again for the host.
- **Lab:** `/#/crucible-lab?s=` lobby, draft-first, take-two, toss, brew-start, mid-turn, deliverable, keep, off-turn,
  end; each built from real bot play (`src/screens/crucibleLabScenarios.ts`).
- Seen by visual-check at 430 × 932, 390 × 844 and 375 × 667 (three rounds). Known nits: at the narrowest draft size a
  few long cards clamp their text with "…" (tap to read) and private orders drop their Age numeral; about 80 px of
  slack on the Brew board at 430; the card back's alembic is small.

## Balance

`npm run sim:crucible -- --players 2-5 --games 200 --seed 1 [--bots medium,easy] [--turns 3] [--json out]` reports the
scorecard: the gap between 1st and 2nd, how far last is from first, games decided by 2 VP or less, how often the leader
after Age I wins (target ≤ 1/players + 15%), seat lift, shells and cards by lift. It never changes cards.

First read (2026-12-04, medium bots, 200 games a count; untuned cards):

| Players | 1st − 2nd (median) | (1st − last) / 1st | Within 2 VP | Age I leader wins |
| --- | --- | --- | --- | --- |
| 2 | 7 | 17% | 21% | 62% (target ≤ 65%) |
| 3 | 5 | 26% | 30% | 38% (≤ 48%) |
| 4 | 4 | 39% | 29% | 30% (≤ 40%) |
| 5 | 3 | 42% | 39% | 19% (≤ 35%) |

The early leader doesn't run away (the snowball target holds everywhere). To tune: the shop shell is strong (lift 1.20)
and the saboteur weak (0.13, rarely drafted by the bot); Gold makers and small four-essence orders lead the card lifts.

## Next

1. Play it on phones (solo against bots first, then two phones).
2. A balance pass, proposed to the user as a list of number changes before anything is changed.
