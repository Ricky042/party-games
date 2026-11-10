# DC Deck-Building: War of Light

Our own set for the DC Deck-Building Game (#280): the Lantern Corps at war. It is a set of its own, played on the base
set's rules (`docs/games/dc.md`) in place of the base set's main deck. In the lobby's setup sheet it is ticked under THE CARDS,
in the slot kept for Task Force X; it and Blackest Night grey each other out, and adding it turns the draft on (shown as
COMMANDER DRAFT, and WAR OF LIGHT on THE GAME card: W9, #287). Its full card list, with the colours, keywords, balance, saturation and commanders, is the artifact
https://claude.ai/artifact/3sARj9cqDHgmgw53kNXPvG (built by `node tools/wol/build.mjs`, republished with each change).

## After the first playtest (#302, 2026-11-08)

The set's artifact (https://claude.ai/artifact/3sARj9cqDHgmgw53kNXPvG, built by tools/wol/build.mjs) shows each card's picture (the app's art, published beside it as art/<file>.webp) and takes a verdict on every card and commander: Buff, Leave or Nerf, a note and a suggested change, kept in the artifact's database (collection `verdicts`, a document a card id), which Claude reads back.

The two oldest Line-Up cards go to the bottom of the main deck at the end of every turn, whatever was bought (one card until #308; at first only when nothing left, and expensive cards sat there all game). No more than two cards of one colour in the Line-Up (#308). No NEW tag. A knock-out adds +1 to calling that commander again (`KO_TAX`, was +2). Destroying a card of yours and bringing one back from your Crypt (or playing one from a Crypt) are "may" unless a card's destroy is an exact cost: the card text is rewritten to say so (`mayText` in dcWolCards.ts). Tapping a player shows their Delirium (the types in their pile), not Threshold.

Batch 2 (#303): an Attack on one foe's Ongoing card or Location (Atrocitus, Warth's Staff…) is aimed first: the attacker picks the card, then only its owner is attacked (and can block); nothing in play, nobody is attacked. Each Corps colours the whole card (its text box too, 28% of the Corps colour; the row ground 45%), not just its bar: a change from design's option A, the user's ask.

## After the second playtest (#305, #306, 2026-11-10)

**Undying in Rise's place** (#306, the Rework tab's "your pile is your hand", now the game): once each turn you may
play one card with Undying from your discard pile, free, as if it were in your hand (`undying:<inst>`, `fromPile(..., 'stay')`);
it stays played and goes to the pile at the end of the turn, so it's ready again. `wolUndyingLeft`: one, +1 for Kid
Eternity (this turn) and Scythe of Nekron (in play), no limit after Necromancy or with Black Hand. Black Central Battery
gives it to pile cards costing 3 or less (`undyingGrant`). Every Black card is the Rework tab's design, except Death's
Embrace (+3, a Weakness) and Black Lantern Corps (as #305), whose Rework Attacks broke engines or discarded at random.
The screens reuse Rise's: the lantern tag and band say UNDYING, the rail UNDYING N ›, the pile sheet UNDYING · N with a
free PLAY (dashed, used, once spent), UNDYING! as it comes out (no design asked: the user's call to test it).
**Madness** now goes off from the top of your deck too (milled, surveiled), the same effect, on your own turn only.


**Cycle the Line-Up** (`wolCycle`, the user's own call, not design's): once each turn, for 1 Power (`WL_CYCLE_COST`), a
bar on the rack sends every Line-Up card to the bottom of the main deck, oldest first (logged as `sweep` with the
player, CYCLED on each), and refills five. Not undoable (the main deck changed). The Attack changes are under "The
colours"; Mongul's empty-hand +2 (always on) became +1 for two discards, and Glomulus no longer steals (+1 Power, a
starter on each foe's deck). TAKE IT says what a War of Light hit costs (`WL_HIT_WORD`, view.ts). TOP CARD! no longer
hides when a motion starts under it (it flipped with the news sheet): once up it stays, and the news and recap wait
for a queued one (`data-dc-show-wait`). The set's artifact is now https://claude.ai/artifact/3sARj9cqDHgmgw53kNXPvG
(the old one, V5siyXXurQRdNV4PjHZkJk, no longer opens from this account; its verdicts stayed there), with a "This patch" section (`patch` in tools/wol/build.mjs).

## The pass's W5 and W8 (#297)

An Attack that destroys a foe's Ongoing card or Location (or puts one on top of their deck) opens the knock-out sheet (`KnockSheet.tsx`): a tab a foe, their commander first (KNOCK OUT), then their Ongoing cards and Locations, the price calling it would cost after; pick, then the bar says it. The foe's news says ◀ KNOCKED OUT, stamped, with the new price. The Line-Up's two oldest cards hang a dashed NEXT OUT tab (from `wlOrder`, `WL_SWEEP`), and a line over the rows names them. The Kick tile is the Victory Point: 1 VP · BUY · Not in deck · N left; bought, the BOUGHT strip says VICTORY POINT.

## The set (#283)

- **Main deck:** 177 cards, 154 designs (`WL_MAIN_DECK`): the six main colours, about 30 each. The general colours
  (Orange, Indigo, Green: 17 designs, 23 cards) were cut (#307, the user); Orange, Indigo and Green Super-Villains stay.
  New designs are single cards; keywords grow with new designs, never more copies (#282).
- **Commanders:** the twelve heroes, two for each main colour, drafted (players + 1 on the rack) or dealt. See below.
- **Super-Villains:** ten. Nekron starts face up on top; seven of the other nine are shuffled under him
  (`WL_SV_IN_GAME`, 8 a game). Each First Appearance hits every player.
- **Victory Points** (`WL_VP`, #308, Wes's idea from the playtest): in the Kicks' place, sixty, 3 Power each, as many as
  you like. Bought, one goes in front of the player (`DcPlayer.wlVp`, `wolGained`), never into the deck, and is worth
  1 VP at the end (its own line in the final count, "Victory Points"). The Lantern Charge is gone: Yellow Impulse's
  Madness and Razer's Fallen draw a card instead.
- **Black Lantern sides:** six heroes, one in each main colour (#282: Firestorm Yellow, Martian Manhunter Black, Hawk
  Red, Superman of Earth-2 White, Elongated Man Blue, Dove Violet; Blue Beetle, Ice and Jade went with the general
  cards, #307) flip into their
  owner's hand as their Black Lantern side when destroyed. A card that brings one back from the Crypt brings the hero.
- **The Crypt:** each player's destroyed cards stay theirs, face up, and score. A Weakness destroyed goes back to its
  stack. Cards destroyed from the Line-Up or the main deck go to the destroyed pile.
- **The line-up moves on (#281, #308):** at the end of every turn, whatever was bought, the two cards that have been
  there longest go to the bottom of the main deck before the refill (`wolSweep`, `WL_SWEEP`). Not when the main deck is
  empty. `st.wlOrder` keeps the Line-Up oldest first.
- **Two of a colour at most (#308):** every refill (`refillLineUp` calls `wolNextIn`) takes the first main-deck card
  whose colour isn't in the Line-Up twice already; the cards passed over go to the bottom. If every card left would
  break it, the top card comes in anyway.

## The colours

Six main colours, each with its keyword; no colour is tied to another, but some flow together better (the user: "some
colour just flow together a little bit better than others"):

| Colour | Corps | Does | Keyword |
| --- | --- | --- | --- |
| Yellow | Sinestro Corps (fear) | discard from your hand; rewards for discarding two or more | **Madness** |
| Black | Black Lanterns (death) | play from your discard pile | **Undying** |
| Red | Red Lanterns (rage) | destroy your own cards for value | **Fallen** |
| White | the White Lantern (life) | bring cards back from your Crypt | **Reborn** |
| Blue | Blue Lanterns (hope) | cards into your discard pile this turn; mill everyone | **Tide N** |
| Violet | Star Sapphires (love) | discard and mill in bulk | **Delirium** |

Yellow's discards set off Madness and count for Tide and Delirium; Red destroys what White brings back;
Blue and Violet both fill the pile, which Black plays from. **Surveil** is in every colour. There are no general cards (#307).

Every main colour has a Location, Attacks, two Defenses, Ongoing cards and a card worth VP at the end of the game (1 VP
for each card you own with its keyword, up to 5). Since the second playtest (#305) no main-deck Attack makes a foe
discard at random, steals a card, or destroys or bounces an Ongoing card or Location: Attacks give a Weakness
(`weakness`), make each foe put a card of their choice from their hand on top of their deck (`topdeckHand`), put a
starter from their pile on top (`topdeckStarter`), or turn over their top card. What still takes apart an engine (and
knocks out a commander): Relic and The Anti-Monitor destroy any in play; Superboy-Prime
destroys one at random; Relic's First Appearance knocks out every commander. The Super-Villains' First Appearances are
unchanged (random discards among them). Thirteen Defenses: the six first ones, Romat-Ru, Undying Will (two), Laira,
Osiris, Trickster and Sapphire Gaze (Green Lantern Ring and Indigo Tribe Staff went with the general cards, #307).

## Keywords

- **Madness —** when this is discarded from your hand or the top of your deck during your turn, this happens (#306:
  the deck too, the same effect). Never on a foe's turn.
- **Undying.** Once each turn, you may play one card with Undying from your discard pile, as if it were in your hand
  (#306, in Rise's place). It stays played; nothing is destroyed. Black Central Battery gives Undying to the cards in
  your pile costing 3 or less.
- **Fallen —** when this card is destroyed, this happens. On any turn; Power counts only on your own.
- **Reborn —** when this card comes back from your Crypt (to your hand or the top of your deck), this happens.
- **Surveil N.** Blackest Night's.
- **Tide N —** if N or more cards went from your deck or your hand into your discard pile this turn (not cards played
  or bought), this also happens (#283: discards count, so Yellow feeds Blue).
- **Delirium —** if your discard pile has cards of four or more types, this also happens. Starters and Weaknesses
  count (for now, the user).
- "Discarded two or more cards from your hand this turn" is plain wording on cards, not a keyword.

Linger and Threshold were cut (#283). Ongoing is a frame, not a keyword: the card stays in front of you. Some have a
button (an ability) in the in-play row: Book of Parallax (discard a card: +1, any number of times),
Blood Altar, White Power Battery, Precognition, Zamaron, and the active commanders.

## Commanders (#283)

Each hero is a commander (`WL_COMMANDERS`, a card each, `wlc…`; `WlHero.cmd` names it). It waits beside its player and
does nothing (no ability while it waits: too strong, the user) until called: on your turn, pay its cost in Power and it
goes into your in-play row, where it stays like an Ongoing card. An Attack or effect that destroys an Ongoing card can
pick it: it's **knocked out**, back beside its player, and calling it again costs 2 more (`cmdTax`, also raised by 2 for
everyone by Volthoom's First Appearance). A commander put on top of its deck (Warth's Staff) is knocked out instead.
It's never a card of the deck: it scores nothing and doesn't count as destroyed for Fallen or Red's payoffs.

| Colour | Commander | Cost | Kind | In play |
| --- | --- | --- | --- | --- |
| Yellow | Psycho-Pirate | 3 | passive, both | each card you discard from your hand: a Hero +2, a Villain draws, any other +1 (three a turn) |
| Yellow | Sinestro | 6 | passive, payoff | each Madness goes off twice |
| Black | Hawkman | 4 | passive, payoff | the first card played from your pile each turn: +2 Power (#306) |
| Black | Black Hand | 7 | passive, payoff | play any number of Undying cards from your pile each turn (#306) |
| Red | Mera, Red Lantern | 5 | active, both | once a turn: destroy a card in hand, gain one costing up to 2 more |
| Red | The Black Racer | 6 | passive, payoff | each of your cards destroyed on your turn draws a card (three a turn) |
| White | The Entity's Champion | 4 | active, enabler | once a turn: destroy a card in hand, one back from your Crypt |
| White | Kyle Rayner | 6 | active, both | once a turn, play a card from your Crypt; it goes to your discard pile |
| Blue | The Atom | 3 | passive, enabler | your first card each turn also mills two |
| Blue | Aquaman | 6 | active, both | once a turn: mill two, then each foe discards their top card and you may play one |
| Violet | Star Sapphire | 4 | active, enabler | once a turn: draw two, then discard three |
| Violet | Wonder Woman, Star Sapphire | 6 | passive, payoff | at the start of your turn, +1 Power for each card type in your pile |

## Rulings made while building

- "Card types played" counts Heroes, Villains, Super Powers, Equipment and Locations, not starters or Weaknesses.
- An Attack that destroys or bounces an Ongoing card picks one card among all the players hit, not one each.
- Agent Orange's gains are compulsory when the Line-Up has a card that fits (always a gain); so is Mera's.
- A card played from a Crypt (Nekron) is borrowed: it stays in that Crypt. Kyle Rayner's comes back
  (its Reborn goes off) and is discarded with the turn's cards. Cards that stay in play (Locations, Ongoing cards) are
  never played from a pile or a Crypt.
- Surveil puts back on top only cards still in the deck (#283: an Attack milling them while the answer was awaited left
  them in two places).

## The code

- Cards: `src/data/dcWolCards.ts`. Each card's effect is data (`wl`): `fx` when played, `madness`, `fallen`, `reborn`,
  `defend` (a Defense once used), `on` (an Ongoing card's, Location's or commander's passive), `pile` (while in the
  discard pile), `use` (an ability), `fa` (a First Appearance), `vp`, `double` (Sinestro). The text says the same; a
  test checks the keywords match.
- Rules: `src/utils/dc/wol.ts`, the interpreter (`runOps`, `runFoe`), the passives (`fire`), the commanders
  (`wolCallCost`, the `call:` ability, knocked out in `wolBuried`), the hooks base.ts calls (`wolDiscarded`,
  `wolBuried`, `wolDestroyed`, `wolPlayed`, `wolBegan`), the line-up moving on (`wolSweep`, `wolLineUpOrder`), the deal
  (`wolSetup`), the abilities (Undying: `wolUndyingLeft`, `wolUndyingCards`) and the VP. `st.wol` marks the game.
  Surveil is Blackest Night's (bn.ts).
- Tests: `src/utils/dc/wol.test.ts`, the keywords and frames, and 60 random full games with no card lost or copied.
  Balance is tuned by the user's own games (#283: no new tests asked for).
- Lab situations 68–73 (`/#/dc-lab`): the lobby, the draft, Madness into Undying, Fallen into Reborn with an Attack on an
  Ongoing card, the line-up moving on, calling a commander.
- Pictures: `tools/dc-art/prompts-wl.json` (a 1980s cosmic comic style, each Corps in its own light), two of each on
  ComfyUI (`node tools/dc-art/generate.mjs --set wl --variants 2 --one --skip-done`); the user picks. Picks in
  `tools/dc-art/picks-wl.txt`, made with `make-webp.py --set=wl $(cat tools/dc-art/picks-wl.txt)` (#284); a commander
  reuses its hero's picture (the sheet's `aliases`). All 203 picked (#284). Glomulus's picture had orange bands baked
  in top and bottom: trimmed by hand (#305), so rebuilding the picks needs it trimmed again.

## Screens: what's built and what waits on design

Design answered with round W (`design_handoff_party_games/final_A/dc-pass/README_ROUND_W.md`, `MOTION_ROUND_W.md`),
built in phases logged in `docs/briefs/dc-pass-build.md`. Built so far (#285):
- **The Corps on cards, option A** (`components/dc/wlLook.ts`): the name bar is the Corps shade, the ground a 13% tint of
  the card type, the Corps named in the foot (the full name on the cover); a card with no Corps in a War of Light game
  (Punch, Vulnerability, Weakness, the Lantern Charge) is plain cream (`setWolView`, view.ts).
- **The tags** (`wlMarks.tsx`): FALLEN, REBORN, TIDE N, DELIRIUM and STAYS (which replaces the stays-in-play sentence on
  War of Light's and Blackest Night's cards); Tide and Delirium gold with ✓ when met on your hand; Round B's Madness
  (crimson, a mask) and Haunt (lantern-light, a ghost) tags; the reminders; WAR OF LIGHT's set line on the cover.
- **The Delirium gauge** on the pile rail: the seven type marks (dashed when missing), its words, RISE N ›; **the pile
  sheet**: the types, WORKS FROM HERE, CAN RISE, the rest by type; **Tide's chip** under the Power burst.
- **The commander's place** (#286, `PillBars.tsx`, `barsData.ts`) at the head of Round B's TAP and ON bars: the Corps
  header, the picture (the hero's), WAITING or n MORE, the +2 badge per knock-out (`cmdKo`), and its foot (CALL N gold
  or ink, 1× · USE, ON, USED ✓); tapping it opens its note, and the tray says CALL HER · 4 POWER or USE …; waiting and
  short of Power it can't be tapped. Foes' commanders are crowns on their seat tokens, filled in play, dashed waiting.
  Sapphire Crystal in your pile is an ON pill.

Still stand-ins until their phase: the Kick tile is the Kick's, as 1 VP (#308); the draft rack labels its heroes WAR OF
LIGHT in text; the commanders have no art or emotes yet (design's next round); the line-up moving on has no beat.

## Open

- Design's round (`docs/briefs/wl-design.md`, answering design's first questions).
- Play it on phones; the balance by play (commander costs first).
