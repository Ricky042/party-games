# DC Deck-Building: Saltroad

Our own set for the DC Deck-Building Game, set in an original world with no superheroes. It is played alone, on the War of
Light engine (`docs/games/dc-war-of-light.md`), in place of the base set's main deck. In the base-set lobby's setup sheet
it is a switch under THE CARDS, SALTROAD, marked PROTOTYPE. It excludes War of Light, Blackest Night and Lantern Ages:
turning it on turns them off, and turning it on also turns the draft on. Its cards, rules and numbers also appear as a
Saltroad tab in the War of Light artifact (https://claude.ai/artifact/3sARj9cqDHgmgw53kNXPvG), the one central document
for DC.

**Status (2026-12-05):** P1 built (#578), P2 built (#579, #580): the full Road of 180 designs and 192
copies, text written from the data, playable against the Easy to Expert bots behind the SALTROAD switch, with 10
Masters; P3 built (#582): the ten Calamities with their passives. P4 round 1 built (#585): 6 Calamities a game, Low Sun
on, a fitted Saltroad Expert; games now run 19-20 rounds. P4 round 2 built (#586): Vow sizes, Inscribe 3 / 5 / 7, a
Caravan trigger limit, an end on an empty Road, card changes and a refit. P5 built (#586) but the art: the salt skin,
House glyphs, the Caravan strip, lab 172 to 177; the art is in on Claude's provisional picks. P6's tutorial (#587) and
Helper tips (#588) are built. P4 round 3 built (#588): Funeral Procession, four Vows resized, the Expert's play order
and House seed. Next is P4 round 4 (under P4 below). What P1 settled, and what it left, is under P1 in "Build phases" below.

## Why it exists (the user's rulings, 2026-12-04)

War of Light's lessons, which this set answers:
- Attacks repeated through long turns strip a whole hand, and Defenses do nothing for a deck.
- Card draw drives the combos, and the first combo wins.
- Leftover Power buys Victory Points.
- Equal bots converge on one multicolour value engine and finish far apart.

Kept on purpose: long turns and combos, distinct deck shells, about 200 unique cards, the Super-Villain stack with
passives, drafted heroes. Turned down earlier: area-majority sectors, and a fixed 10-pile supply. Asked for: not DC and
not superheroes (a world of our own; the user picked Saltroad, "with a mythical theme", over Tideglass, Hollowmere,
Brasshollow and Driftreach), four factions (not five), an engine builder, House pairs (so Houses are not silos), less
randomness, Caravan Masters that unlock by a requirement ("maybe you need to meet a requirement and then it unlocks"),
all three anti-snowball rules, a toggle in the DC lobby, and a light reskin that keeps every layout.

## The world

The Saltroad is a sea of dunes that never stops moving. The oasis cities on it drift a little every year, so the roads
between them are redrawn each season. Four merchant Houses run the caravans: they barter, map and smuggle, and they make
pacts with the old powers of the sand. Djinn bargain at the wells. Whole cities appear at noon and are gone by dusk.
Sphinxes guard the oases that matter. Scarab cults keep the sun's ledger. Under the dunes lie the buried kings, and the
things that ate them: sand-wyrms, walking storms and djinn-kings of brass. The players are Caravan Masters, competing for
Legend while the Calamities rise one by one.

All names and powers are original fantasy. None is taken from a real-world religion.

### Names

| Engine (code) | Saltroad |
| --- | --- |
| Power | Water |
| VP | Legend |
| Super-Villain | Calamity |
| First Appearance | Rising |
| Passive ("While on top") | While risen |
| Hero / commander card | Caravan Master / their Boon |
| Line-Up | the Bazaar |
| Main deck | the Road |
| Kick | Waterskin |
| Weakness | Thirst |
| Punch / Vulnerability | Ration / Dust |
| Attack / Defense | Raid / Ward |
| Crypt | the Tomb |
| Ongoing card in play | a card in your Caravan |
| Location | Oasis |
| Card types: hero / villain / superPower / equipment / location | Wayfarer / Outlaw / Rite / Wares / Oasis |
| Second currency | Omen |
| Omens into Legend | Inscribe |

## The Caravan (the engine)

Every player has a **Caravan**: five camels, laid in front of them as the centrepiece.

- **Hitch.** A card with a Caravan line ("Caravan — ...") may be played for its effect, or hitched instead: it goes into an
  empty camel and does not resolve its effect. A card marked "Caravan only" can only be hitched.
- **It works every turn.** A hitched card's Caravan line works for as long as it is in your Caravan. Its card goes back to
  the deck only when it leaves the Caravan, so hitching thins your deck.
- **A full Caravan.** Hitching into a full Caravan sends one of your Caravan cards (your choice) to your discard pile.
- **What Caravan lines do.** Most trigger off what you play or do: "Whenever you play a Dunerunner card", "When you Offer",
  "When you Unearth". Your deck is the fuel and your Caravan is the machine.
- **Limits.** Each Caravan line has a limit (default once a turn; triggers up to 3 times a turn when printed). Nothing
  loops.
- **Wardens** get the extra camels (Boons and some cards: "+1 camel while this is in your Caravan", 7 at most) and the
  payoffs counted per Caravan card.

## The four Houses (a ring)

Wardens → Dunerunners → Embers → Ledgers → Wardens. Each House has two neighbours.

| House | People | Engine | Keyword |
| --- | --- | --- | --- |
| Wardens of the Stone Well | well-keepers, caravanserai builders | the Caravan itself: camels, hitch payoffs, "for each card in your Caravan" | Hitch payoffs, extra camels |
| The Dunerunners | scouts, mirage-weavers | play order and tokens | Trail, Mirage |
| The Ember Cult | scarab priests, sun-burners | burning your own cards into your Tomb | Offer |
| The Ledger Houses | treasurers, smugglers | Water stored on Caravan cards for a planned turn | Cache, Unearth |

### Keywords (exact text)

- **Align N** — "If you have played this turn N or more cards of this card's House (this one included), this also
  happens. Cards of a neighbouring House count half; round down."
  - In code: own + floor(neighbour-only / 2), counted from `turn.playedIds`.
  - A pair card belongs to both its Houses. It counts 1 for each of them, and never as a neighbour of a House it belongs
    to.
  - Mirages are Dunerunner. Starters, Thirst and Waterskins have no House.
- **Hitch** — "You may put this into your Caravan instead of playing it for its effect." Every card with a Caravan line
  has it. The Wardens' cards pay off on it.
- **Trail** (Dunerunners) — "Trail — If the card you played just before this one this turn is a Dunerunner card, this also
  happens."
- **Mirage N** (Dunerunners) — "Put N Mirages from the stack into your hand."
  - The Mirage card: cost 0, Dunerunner, "+1 Water. At the end of the turn it goes back to the stack."
  - The stack holds 20.
  - A Mirage Offered goes back to the stack, not the Tomb.
- **Offer N** (Embers) — "You may destroy a card from your hand or discard pile into your Tomb. If it cost N or more, this
  happens." "When you Offer" triggers fire whatever the card cost.
- **Cache N** (Ledgers) — "Move N of your Water onto one of your Caravan cards. It holds it until you Unearth (at most 6 on
  a card)."
  - A Cache from the bank (a card that says so, a Ward's Cache) is a Cache: it sets off "When you Cache" lines and counts
    for the Vizier's Vow (P4 round 4). A Cache with no Caravan card to land on Caches nothing and counts for nothing.
  - A Cache made by a "When you Cache" line (Merit Goldscale's Boon) sets nothing off: no chains, and Merit's Boon can't
    feed itself.
- **Unearth** (Ledgers) — "Gain all the Water Cached on your Caravan cards." The cards stay in your Caravan.

### Neighbour hooks and the six two-House shells

Each keyword has a hook a neighbouring House uses. That makes 4 pure shells and 6 two-House shells:

| Pair | Neighbours | The combo |
| --- | --- | --- |
| Wardens + Dunerunners, "The Long Column" | yes | Mirages and 1-cost Trail cards set off the Wardens' "whenever you play a card costing 1 or less" camels; the extra camels hold the Dunerunners' play-trigger cards. |
| Dunerunners + Embers, "Ashes of Mirage" | yes | Mirages are free Offer fodder. Each one sets off "When you Offer" camels and goes back to the stack. |
| Embers + Ledgers, "Grave Goods" | yes | When you Unearth, you may Offer one of your Caravan cards holding no Water. A camel is turned into a Tomb card and an Offer trigger, freeing a slot. |
| Ledgers + Wardens, "The Treasury Train" | yes | Cache needs Caravan cards. The Wardens' extra camels hold more Water, and their "for each card with Water Cached" payoffs read it. |
| Wardens + Embers, "Funeral Procession" | no (weaker) | A Caravan card sent away by a full Caravan may be Offered instead of discarded (rule for all, an OFFER question), so the Wardens' churn feeds the Embers. Off your own turn only the Tomb count moves. |
| Dunerunners + Ledgers, "Smuggler's Run" | no (weaker) | "Trail — Cache 1" lines bank a long chain's Water into one big Unearth turn. |

## Less random

- **Stash.** At your clean-up, you may keep one card from your hand for your next turn. You then draw back up to five. The question shows a Waterskin as the card asking. War of Light's Mill chip is not shown (Saltroad has no Mill).
- **Reserve.** Once each turn, you may set a Bazaar card aside in your Reserve (at most 2) at no cost. The Bazaar refills. RESERVE is in a Bazaar card's bottom bar, between Back and BUY (short of Water, the bar
  says how much more; the user, 2026-12-06).
  You can buy it later, from the Reserve, at its cost. Your Reserve is face up.
- **The Road's next card is face up** on top of the Road (the table only; the card sheet no longer names it, the user
  2026-12-06).
- **The next Calamity stays hidden** (the user, 2026-12-06: "i don't want to know the next calamity"; it was face up
  beside the risen one).
- **Cards give a floor plus upside.** A card with a conditional line gives at least half its budget unconditionally.

## Anti-snowball rules

- **The Sands Hold.** If your deck is empty, draws do nothing until your clean-up. There is no reshuffle in the middle of
  a turn.
- **Omens and Inscribing.**
  - Omens come only from Align lines, Caravan lines, a Vow kept and once-a-turn lines. Never from draw.
  - Once each turn you may Inscribe: spend 3 / 5 / 7 Omens for 1 / 2 / 3 Legend. Omens carry over.
  - Nothing buys Legend with Water, and Water left at the end of a turn is lost.
  - Each Calamity costs Water plus an Omen toll of 1.
- **Raids.**
  - A Raid hits only foes with as much Legend as you or more.
  - You Raid each foe at most once a turn.
  - A Raid costs the foe at most one card: a Thirst, or a card of their choice from hand put on top of their deck. Never a
    random discard.
- **Wards feed your House.** Wardens: hitch the Ward. Ledgers: Cache 2 on a Caravan card. Dunerunners: Mirage 2. Embers:
  Offer. Wards do not draw.
- **Kept from War of Light:** trophy or weapon (a weapon is worth 1 Legend), the relative surcharge, equal turns, the two
  oldest Bazaar cards swept each turn, at most 2 cards of one House in the Bazaar (a pair card counts for both), Cycle
  the Bazaar for 1 Water.
- **Caravan trigger limit** (`SR_RULES.trigLimit`, 1). A Caravan line with no printed limit goes off once a turn.
  Boons are exempt.
- **The empty Road ends the game.** If the Road is empty after the refill, the last round starts (equal turns, played
  out), as when the Bazaar can't refill. Without it the Bazaar could freeze with nobody buying, and the game never end.
- **Low Sun** (`SR_RULES.lowSun`, 2). The player or players with the fewest Legend gain 2 Omens at the start of their
  turn. It is what makes the Omen economy run: without it Omens came at 0.06 a turn, the tolls blocked the Calamities
  and games ended on the Road. The log says so ("Low Sun: … has the fewest Legend: +2 Omens", note `lowSun`), so the
  Omens never look random (the user, 2026-12-06).

## Scoring

| Source | Share of the winner's Legend (target) |
| --- | --- |
| Calamities (trophy at printed Legend, weapon 1) | 35 to 50% |
| Inscriptions (at most 3 a turn) | 25 to 40% |
| Printed Legend: 1 on cards costing 6 or more, else 0 | under 25% |

No card is worth Legend for a count. Ties go first to Calamities beaten, then to Omens unspent.

## Starters and stacks

- **Starting deck:** 7 Ration (+1 Water) and 3 Dust (no effect).
- **Thirst:** -1 Legend, no effect. Destroyed, it goes back to its stack.
- **Waterskin:** a stack of 16, cost 3, "+2 Water", 0 Legend.
- **Mirage:** a stack of 20.

## Caravan Masters (Vows and Boons)

There are ten Masters, drafted (players + 1 on the rack) or dealt.

- Each Master has a **Vow**, a requirement on their House's engine, and a **Boon**.
- The Boon is locked until the Vow is met. It then unlocks at once, stays on for the rest of the game, and pays +1 Omen
  once.
- A Boon can't be bought, destroyed or knocked out, and it does not take a camel.

| House | Master | Vow | Boon |
| --- | --- | --- | --- |
| Wardens | Hadra Stonewell | Have 4 cards in your Caravan at once. | +1 camel. The first card you hitch each turn: +1 Water. |
| Wardens | Old Tamun of the Seven Wells | Hitch your 5th card of the game. | The first time you hitch each turn, +1 Omen. |
| Dunerunners | Sefa Quickfoot | Meet Trail 2 times in the game (counted on your own turns). | Your first Trail each turn also gives +1 Water. |
| Dunerunners | Ilun the Mirage-Weaver | Play 2 Mirages in one turn. | At the start of your turn, Mirage 1. |
| Dunerunners | Kesh of the Long Road | Play 6 cards in one turn. | Once each turn, return another Dunerunner card you played this turn to your hand. |
| Embers | Nakhet Ashveil | Have 7 cards in your Tomb. | The first time you Offer each turn, draw a card. |
| Embers | Ombe, Scarab Priestess | Offer a card costing 4 or more. | Your Offer lines happen if the card cost 2 less. |
| Embers | Ishkar the Pyre-Sworn | Offer 2 times in one turn. | At the start of your turn, +1 Water for every 3 cards in your Tomb (up to +2). |
| Ledgers | Merit Goldscale | Have 3 Water Cached at once. | Each time you Cache, Cache 1 more from the bank (twice a turn). |
| Ledgers | The Vizier of Scales | Cache 4 times in the game. | Once each turn, you may Unearth. If you Unearthed 5 or more, +1 Omen. |

The Vows are sized to be kept around turns 4 to 8 (sizes from P4 rounds 2 and 3, the Vizier's Vow from round 4; the Expert still keeps them later, see P4).

## Calamities

Ten Calamities, each with a passive while risen. The Sphinx rises first, and 5 more are shuffled under it (6 a game,
`SR_CALAMITIES_IN_GAME`). Every Omen toll is 1.

| Calamity | Water / Omen toll / Legend | While risen | Rising |
| --- | --- | --- | --- |
| The Sleeping Sphinx of Amaru | 7 / 1 / 4 | The Riddle: each player's first Align line each turn also gives +1 Water. | (starts risen) |
| Ghulrath the Dune-Wyrm | 8 / 1 / 5 | The Bazaar has 4 cards. Swept cards go under it; whoever beats it takes 2 of them. | Takes a random card from each hand and puts it under itself. |
| The Thirst-Mother | 8 / 1 / 5 | Playing a Thirst gives +2 Water and passes it to the player on your left. | Each player gains a Thirst. |
| The Glutton Sands | 9 / 1 / 5 | Once a turn, destroy a card in your hand for +3 Water. It costs 1 more each time anyone does. | Each player puts the top card of their deck into their Tomb. |
| Sethakar, the King Under the Dune | 9 / 1 / 5 | Anyone may buy a card from any Tomb at its cost. A foe's Tomb pays its owner 1 Legend. | Each player may Offer 0 from their hand. |
| The Toll-Djinn | 10 / 1 / 6 | Every 5th Water you make goes to the player with the least Legend, paid at the start of their next turn. | Each player puts a card from their hand on top of their deck. |
| Zahir, Djinn-King of Brass | 11 / 1 / 6 | Costs 2 less for each House in which you met Align 3 this turn. | Each player gains a Thirst. |
| Hathrax the Sun-Eater | 11 / 1 / 6 | End a turn having made more than 12 Water: destroy the dearest card you bought or gained that turn (never a Calamity). | Each player sends one of their Caravan cards (their choice) to their discard pile. |
| Ul-Qamar, the Mirage City | 11 / 1 / 6 | Each player uses the Boon of the player on their left. A Boon its owner hasn't unlocked stays locked. | Each player gains a Thirst. |
| The Simoom, Storm That Walks | 10 health per player / 1 / 7 | Strike it with Water; the damage stays. When it falls, the other players tied for the most damage get 3 Legend. | Each player gains a Thirst. |

Engines reused from War of Light's passives:

| Calamity | Reuses |
| --- | --- |
| Ghulrath | Agent Orange |
| Thirst-Mother | Atrocitus |
| Glutton Sands | Butcher |
| Sethakar | Nekron |
| Toll-Djinn | Parallax's tithe, aimed at the least Legend |
| Hathrax | Superboy-Prime's Tantrum |
| Ul-Qamar | Volthoom, through `wolStolenFrom` |
| Simoom | Anti-Monitor |
| Sphinx, Zahir | new |

## The cards

About 205 unique cards:

| Part | Designs | Copies |
| --- | --- | --- |
| Each House (×4) | 40 | 43 |
| Pair cards, each neighbouring pair (×4) | 4 | 4 |
| Pair cards, each non-neighbouring pair (×2) | 2 | 2 |
| Calamities | 10 | 10 |
| Boons | 10 | — |
| Ration, Dust, Thirst, Mirage, Waterskin | 5 | stacks |

The Road holds 192 copies: 180 designs (the parts above add to 192; an earlier draft said 196).

### Each House

| Cost | 1-2 | 3-4 | 5-6 | 7-8 |
| --- | --- | --- | --- | --- |
| Designs | 9 (3 with 2 copies) | 15 | 11 | 5 |

- **Caravan cards:** about 20 a House (Wardens 24), of which about 6 are Caravan only. About 4 a House have a Caravan line
  that triggers off a neighbouring House.
- **Raids and Wards:** 2 of each. Raids cost 3 or more.
- **Keyword:** on 18 to 22 copies. The Dunerunners split theirs: Trail about 13, Mirage about 9.
- **Align:** on 12 to 15 cards.
- **Omens:** 5 or 6 cards make them.
- No neutral cards and no double-faced cards.

### Effect budget (the data-entry rules)

**Budget by cost:** value = cost - 0.5, in Water-equivalents (W).

| Unit | W |
| --- | --- |
| +1 Water | 1 |
| draw 1 | 1.5 |
| +1 Omen | 2 |
| Mirage 1 | 0.8 |
| Cache N | 0.8 N |
| a Raid | 1 |
| a Ward effect | free up to 1.5 |

**Caravan cards are valued by what they make over a game,** about 4 turns in your Caravan:
- A camel worth "+1 Water once each turn" costs 2.5 W.
- A trigger "up to 3 times a turn" is priced at its expected fires (1.5 by default) × 2.5.
- Hitching instead of the effect is free: the card gives up its one-shot line.

**Multipliers on conditional lines:**

| Condition | × |
| --- | --- |
| Trail | 0.6 |
| Offer | 0.7 |
| Align 2 | 0.75 |
| Align 3 | 0.55 |
| Align 4 | 0.4 |

**Hard rules** (a test lints them; `src/data/dcSaltroadCards.test.ts`):
1. No card draws more than 2. Draw 2 only at cost 5 or more, with at most +1 Water.
2. A Caravan card draws at most 1 a turn, and at most 8 Caravan cards in the set draw.
3. No card both draws and makes Omens.
4. At most 1 Omen per card (2 on cost 7-8 capstones).
5. Every Caravan trigger has a printed limit. No card returns itself.
6. A conditional card gives at least half its budget unconditionally.
7. A Raid gives at most +2 Water.
8. No Legend-for-a-count card.
9. Tuning changes a number or swaps an effect; it never adds a line.

**Text is written from the data** (`srText` in `src/data/srText.ts`, Crucible's `crText` way), so the two can't drift: the `card()` helper
takes no text, and an op `srText` doesn't know reads ‹?op› and fails the test (#579).

### Example cards

Format: name, House, type, cost, Legend, text.

**Wardens**
1. **Well-Digger**, Wardens, Wayfarer, 2, 0. "+2 Water. Caravan — At the start of your turn, +1 Water."
2. **Caravanserai Gate**, Wardens, Oasis, 5, 1. "Caravan only. While this is in your Caravan, you have 1 more camel. The
   first time you hitch a card each turn, +1 Water."
3. **Lead Camel**, Wardens, Wares, 3, 0. "+2 Water. Caravan — Whenever you play a card costing 1 or less, +1 Water (up to
   3 times a turn)."
4. **Shade-Cloth Ward**, Wardens, Rite, 3, 0. "+2 Water. Ward — Discard this to avoid a Raid; then you may hitch it.
   Caravan — At the start of your turn, +1 Water."
5. **The Seven Wells**, Wardens, Oasis, 7, 2. "Caravan only. At the start of your turn, +1 Water for each other card in
   your Caravan (up to +4). Align 3 — +1 Omen (once a turn)."

**Dunerunners**
6. **Dune Runner**, Dunerunner, Wayfarer, 1, 0. "+1 Water. Trail — +1 Water."
7. **Mirage-Caller**, Dunerunner, Rite, 2, 0. "Mirage 2."
8. **Star-Compass**, Dunerunner, Wares, 4, 0. "+2 Water. Caravan — Whenever you play a Dunerunner card, +1 Water (up to 3
   times a turn)."
9. **Glass-Eyed Jackal**, Dunerunner, Outlaw, 3, 0. "+1 Water, and +1 Water for each Mirage you've played this turn (up to
   +3)."
10. **Road-Singer**, Dunerunner, Wayfarer, 5, 1. "+2 Water. Trail — Mirage 1. Align 3 — +1 Omen."

**Embers**
11. **Pyre-Acolyte**, Embers, Outlaw, 2, 0. "+1 Water. Offer 2 — +1 Water."
12. **Scarab Censer**, Embers, Wares, 4, 0. "+2 Water. Caravan — When you Offer, +1 Water (up to 3 times a turn)."
13. **Hymn of the Scarab**, Embers, Rite, 4, 0. "+2 Water, and +1 Water for every 4 cards in your Tomb (up to +2). Align 3
    — +1 Omen."
14. **The Sun Altar**, Embers, Oasis, 7, 2. "Caravan only. The first time you Offer a card costing 2 or more each turn,
    +1 Omen. When you Offer a card costing 4 or more, +2 Water (once a turn)."
15. **Ash-Veiled Raider**, Embers, Outlaw, 4, 0. "+2 Water. Raid: each foe gains a Thirst."

**Ledgers**
16. **Sand-Diver**, Ledgers, Wayfarer, 2, 0. "+1 Water. Cache 1."
17. **Strongbox Camel**, Ledgers, Wares, 3, 0. "+2 Water. Caravan — At the start of your turn, Cache 1 on this card."
18. **The House of Scales**, Ledgers, Oasis, 6, 1. "Caravan only. Once each turn: Unearth. If you Unearthed 5 or more, +1
    Omen."
19. **Smuggler's False Floor**, Ledgers, Wares, 4, 0. "+2 Water. Raid: each foe puts a card from their hand on top of
    their deck. Cache 1 for each foe hit."

**Pair cards**
20. **Mirage Pyre**, Dunerunners and Embers, Rite, 3, 0. "+1 Water. Mirage 1. You may Offer a Mirage: +2 Water."
21. **Treasury Wagon**, Ledgers and Wardens, Wares, 5, 1. "+2 Water. Caravan — At the start of your turn, +1 Water for
    each of your Caravan cards with Water Cached on it (up to +3)."

**Calamities**
22. **The Toll-Djinn**, Calamity, 10 Water + 1 Omen, 6 Legend. "+4 Water. Unearth. While risen: every 5th Water you make
    goes to the player with the least Legend. Rising: each player puts a card from their hand on top of their deck.
    Beaten: a Trophy (6) or a Weapon (1)."
23. **Hathrax the Sun-Eater**, Calamity, 11 Water + 1 Omen, 6 Legend. "+4 Water. Offer 4 — +2 Omens. While risen: if you
    make more than 12 Water in a turn, destroy the dearest card you bought or gained that turn (never a Calamity).
    Rising: each player sends one of their Caravan cards to their discard pile. Beaten: a Trophy (6) or a Weapon (1)."

## The look (a reskin: tokens only)

Every layout, component and motion stays as War of Light's. Only these change, while the pool is Saltroad:

- **Palette:** sand and bone grounds, indigo night, gold, lapis. The tokens go in `src/components/dc/tokens.ts`: a
  `SALT_COLOR` table and `setDcSkin('salt' | 'dc')`. It overwrites the `color` object's values in place from a kept copy
  of the default. It is called where `setWolView` is (`src/components/dc/view.ts`), so a past game puts its own back.
- **House colours on the card face:** `saltLook` in `src/components/dc/wlLook.ts`, beside its `CORPS` table. Wardens:
  terracotta (`#a9502b`) and turquoise tile. Dunerunners: mirage violet. Embers: sun-orange and soot. Ledgers: gold and ink. A pair
  card's name bar is split between its two Houses.
- **Frame:** a parchment texture with a gold geometric border, as a `[data-dc-skin="salt"]` block of custom properties in
  `src/design/motion-dc.css` (the root carries it while a Saltroad game or its lobby is on screen).
- **Labels:** the per-pool type labels and role names in `src/components/dc/view.ts` (the names table above).
- **Marks:** `src/components/dc/srMarks.tsx`, in the shape of `wlMarks.tsx`: Water (a drop), Legend (a sun-disc), Omen
  (an eye), the camel slot, the TRAIL, MIRAGE, OFFER, CACHE and ALIGN tags, and the Vow meter (LOCKED with progress, then
  VOW KEPT). House glyphs sit on cards, pills and the player strip; a Caravan / Vow / Omen strip shows your engine;
  Inscribe and the Calamity toll have their own faces; the lobby pass wears the skin.
- **Art:** `tools/dc-art/prompts-sr.json` (205 scenes). Style line, confirmed by the user in P5: "mythic desert
  caravan, sun-bleached sand and bone, gold leaf over deep indigo night, lapis, painterly, original fantasy, no text". Picks go in `tools/dc-art/picks-sr.txt`, made with
  `make-webp.py --set=sr`.
- **Vector stand-ins** in `src/components/dc/art.ts`: `srMirage`, `srThirst` and `srInscription`.

Nothing in the layout changes.

## The central document

The War of Light artifact (`tools/wol/build.mjs` → `tools/wol/page.html`) gets a Saltroad tab:

- **`tools/wol/saltroad.mjs`** exports `saltroadData(s, art)`. It loads `/src/data/dcSaltroadCards.ts` through the build's
  vite server and returns the set lines, Houses and the ring, the six pairs, keywords, the Caravan, Masters with Vows
  and Boons, Calamities with passives, every card (art through `artFile`), and the latest balance numbers from
  `tools/wol/saltroadBalance.json` (written by the sim).
- **`build.mjs`** adds `saltroad: await saltroadData(s, art)` to `data`.
- **`page.html`** adds a tab (`tabBtnSalt` / `tabSalt`) to the `tabs` list, rendering with the Set tab's existing
  card-grid code.
- The artifact is republished with each change, as now.

## The code

- **The engine is War of Light's.** The room carries `st.wol = true` and `st.wlPool = 'saltroad'`. P1 has no
  `pool.ts` yet: the rules branch on `srOn(st)` from `saltroad.ts`.
  - `src/utils/dc/pool.ts`'s `poolOf(st)` gives `{ mainDeck, heroes, commanders, villains, svInGame, rules, look }`.
    `wol.ts` reads it at `wolSetup`, `commanderOf`, `isHero`, `wolNextIn` and `WL_RULES`.
  - Every `.wol` read (39 non-test files) is tagged ENGINE or IDENTITY. The IDENTITY reads branch on the pool: `wlLook`,
    `WL_COLOURS`, the Black Lantern tags, `hintsOn` / `gradesOn` (false here), `levelsFor`, the helper, audio, art
    lookups.
- **Data:** `src/data/dcSaltroadCards.ts`. Ids start with `sr`. `wl.colour` holds the House (`WlColour` gains
  `wardens | runners | embers | ledgers`), and pair cards have `wl.pair`. Vows are data:
  `{ kind, n, scope: 'turn' | 'game' | 'state' }`. `dcCard` (`src/data/dcCards.ts`) gets an `sr` branch.
- **Rules:** `src/utils/dc/saltroad.ts`:
  - the Caravan: hitch, camels, triggers `playHouse`, `offer`, `cache`, `unearth`, `hitch`, and limits
  - Align with neighbours; Trail
  - Mirage (`st.srMirages`); Cache and Unearth (`st.srCache`)
  - Offer, which is `devour` with a trigger
  - Omens (`DcPlayer.srOmen`) and Inscribe (`sr:inscribe`, tokens into `DcPlayer.wlVp`)
  - the Omen toll (`price` / `svCost`)
  - Stash (a clean-up step)
  - Reserve (`DcPlayer.srReserve`, a buy `{ from: 'reserve' }`)
  - the raid filter (raid-up and once per foe; `agesAim` in `wolAges.ts` generalised)
  - the Sands Hold (a gate in `drawRaw`, `core.ts`)
  - Vows (`srVows`, run at the end of every `run()` beside `wolTithe` and `nameBots`; progress in `turn.mem` and
    `DcPlayer.srVow`; kept: the Boon goes into play, `srVowKept`, log `vow`, +1 Omen; `wolCallCost` is null in this pool)
- **Passives:** new ids mapped in `src/utils/dc/wolPassives.ts`'s `PASSIVE_OF`. The Sphinx (`onPlay`) and Zahir
  (`svBase`) are new. The Toll-Djinn's target is the least Legend.
- **Lobby:** `setDcBaseOptions` gains `saltroad`, which excludes `wol`, `bn` and `wlAges` and turns the draft on. The
  switch row (marked PROTOTYPE) replaces the Coming soon row in `src/components/dc/DcLobbyPass.tsx`, and the shelf tile
  replaces Legion of Doom in `src/screens/DcLobbyScreen.tsx`. `lobbySetOf` returns `'saltroad'`.
- **Public view:** the Road's top card, the next Calamity, and each Reserve go in `src/utils/spectate/publicView.ts` and
  the bots' `view.ts`.
- **Bots:**
  - `bots/types.ts`: add `'saltroad'` to `BotSet`.
  - `levels.ts`: up to Expert at first; Master after a league; a Champion net later.
  - `expert.ts`: House `FEEDS` / `FAMILY` / `HERO_TAGS` including the neighbours, `vow@<stage>` (a card that advances an
    unmet Vow; 0 once it's kept), and `camel@<stage>` (the value of a Caravan card by the turns left).
  - `planner.ts`: `tagsOf` for the new ops.
  - `answers.ts`: hitch or play, which camel to send away, Cache, Offer, Mirage, Stash, Reserve.
  - `moves.ts`: Inscribe, Unearth, Reserve.
  - `tuned/saltroadExpert.json` from `fit.ts` `fitSpace('saltroad')`.
  - Once a Boon is unlocked, the search plays it through the real engine. The draft uses the sim's Master win table.
- **Sim:** `src/sim/dc/setups.ts` gains `SET_KEYS` `'saltroad'`, and `cli.ts --leader` reports the targets below.
- **Lab:** the War of Light lab, `/#/dc-lab/wol` (`sr-` ids count as War of Light in `DcMotionLab.tsx`). Built so far:
  170 `sr-lobby` and 171 `sr-table`. Planned, in `src/screens/dcLabScenarios.ts`:
  `sr-lobby`, `sr-draft`, `sr-hitch`, `sr-caravan-full`, `sr-trigger-chain`, `sr-trail`, `sr-mirage`, `sr-offer`,
  `sr-cache-unearth`, `sr-inscribe`, `sr-toll`, `sr-stash`, `sr-reserve`, `sr-raid-up`, `sr-ward`, `sr-vow-progress`,
  `sr-vow-kept`, `sr-next-calamity`, and one per passive.
- **Helper and rulings:** `src/helper/content/saltroad.ts`, `src/data/dcRulings.ts` (its own rules set `'sr'`: at a Saltroad table the RULINGS sheet explains only Saltroad's keywords, worded from "Keywords (exact text)" above, #594).
- **Tests:**
  - `src/utils/dc/saltroad.test.ts`: the keywords, the Caravan, Align with neighbours, Vows, Stash, Reserve, the Sands
    Hold, Raids, and 60 random games with no card lost or copied
  - `src/utils/dc/saltroadPassives.test.ts`: 40 forced-passive games each
  - `src/data/dcSaltroadCards.test.ts`: counts, the budget lint, keyword counts

## Balance targets

From `npm run sim -- --set saltroad --leader`, Expert in every seat, 400 or more games, 2 to 5 players.

| Measure | Target | War of Light |
| --- | --- | --- |
| Winner's margin | 7 Legend or less | 19.8 |
| Spread, first to last | 12 Legend or less | 33.4 |
| Leader at 30% of the game wins | even + 10 points at most | — |
| Seat lift | 0.9 to 1.1 | 1.24 to 0.76 |
| Master lift | 0.85 to 1.15 each | — |
| Vow kept, median turn | 5 to 8; never kept under 10% | — |
| Caravan size at game end, median | 4 to 5 (Wardens 6 to 7) | — |
| Engine online (first turn 3+ Caravan triggers fire), median | turn 5 to 7 | — |
| Caravan share of Water made, last third | 35% or more | — |
| Winner's main House (or pair), share of buys | 55% or more | — |
| Each House the winner's main | 15 to 35% of games; each pair shell wins somewhere | — |
| Turns of 25+ Water | 3 to 8% of seat-games | 10.9% |
| Draws per turn, 99th percentile | 12 or fewer | 67 max seen |
| Legend mix | as in Scoring | — |
| Stalls | 0 | 0 |

Levers, in order: the Inscribe curve, the Omen tolls, camels, Caravan trigger limits, the Cache cap, Vow sizes, Low Sun.
Card changes follow the no-overbuff rule.

## Build phases (each shippable)

1. **P1, playable against bots in the app behind the switch:** the pool plumbing and the ENGINE/IDENTITY audit; the
   Caravan, the keywords, Align with neighbours; Omens, Inscribe, the toll; Stash, Reserve, the face-up next cards; the
   Sands Hold, the Raid rules; Vows and Boons for all ten Masters; data: 64 cards (14 a House, 2 of each neighbouring
   pair), the starters and stacks, 4 Calamities without passives; the switch with PROTOTYPE; bots Easy to Hard as they
   play War of Light, Expert with untuned values; the token reskin's palette and labels; tests;
   `npm run sim -- --set saltroad --balance --games 20` with no stalls.
   **Built (#578).** Rules in `src/utils/dc/saltroad.ts`, cards in `src/data/dcSaltroadCards.ts` (64 designs, 72 copies;
   10 Masters with Vows and Boons; 4 Calamities; Ration, Dust, Thirst, Waterskin, Mirage). The SALTROAD · PROTOTYPE row
   replaces Coming soon in the setup sheet, and is a SALTROAD add-on on the JLD path. Bots: `srBotKey` picks hitch,
   Reserve and Inscribe; `answers.ts` has KEEP, SEND AWAY, CACHE, HITCH and OFFER. The Expert uses War of Light's
   weights until P4. The reskin is `setDcSkin('salt')` in `tokens.ts` (Water, Legend, Bazaar, Calamity, Tomb, Thirst,
   Road; types Wayfarer, Outlaw, Rite, Wares, Oasis), House colours in `wlLook.ts`; the War of Light pile rail is
   hidden. `--balance --set saltroad` runs; the nets ignore Saltroad's fields. The artifact's Saltroad tab is built
   locally but not published: the artifact server can't find the one named above, so that waits on the user.

   **The P1 stopgap: the Road is cut to 108** (`SR_RULES.roadCut`), dealt from every card twice over. P1 has 72 copies,
   not the full 196; with 72, games ended on the Road before any Calamity fell. With 108, Expert in every seat (30
   games): 19.7 / 16.3 / 13.6 rounds at 3 / 4 / 5 players (wanted 13 to 20), about 1.2 Calamities beaten a game; every
   game still ends on the Road. Drop the cut when P2's Road arrives.

   **Rulings Claude took while building (the user may overturn):**
   - Cache moves your own Water (with a bank flag).
   - Hitching is not playing: no effects, and Well-Mason's "when you hitch another card" never fires for itself.
   - Inscriptions are a plain number (`p.srInscribed`), shown in the Legend groups as "Inscriptions". Inscribe is
     2 / 4 / 6 Omens for 1 / 2 / 3 Legend, once a turn (3 / 4 / 6 since P4 round 1).
   - A full Caravan sends one card away, and is asked again while still over its camels (5, at most 7).
   - Raids hit only foes with as much Legend or more, each once.
   - Reserve holds 2; a Reserved card is bought later from the screen (`sr:buy`; `{ from: 'reserve' }` for bots).
   - Calamity tolls are paid in Omens, by trophy or weapon. The Road's next card and next Calamity are face up.
   - A pair card's Align uses its best House.
   - Shade-Cloth Ward's hitch is a "may" (a HITCH prompt).
   - The House of Scales reads this Unearth (`mem.unearthLast`); Waystone Shrine counts itself.
   - Funeral Procession's send-away trigger waited past P2; it is built in P4 round 3. P1 has 4 Calamities, none with a
     passive.

   **Left for P5 (seen in the lab):** the lobby keeps the DC palette and the row has no set icon; the RESERVE pill can sit
   off-screen behind a sideways scroll; seat chips still show crypt and crown counters; card colours are still the old
   tan; the type and House line is cut short at 375; the Master's header reads "0 · WAYFARER"; Calamities carry a House
   colour.
2. **P2, the full card list** from this spec (the `data-entry` agent): the lint and count tests, text from data, greedy
   and heuristic sims with no stalls. The artifact's Saltroad tab (`tools/wol/saltroad.mjs`) goes up with the cards.
3. **P3, the Calamities and passives,** with 40 forced-passive games each. **Built (#582).** Rulings: the Sphinx pays
   +1 Water once a turn on your first met Align line; only the end-of-turn sweep goes under Ghulrath (stolen cards go
   home, swept ones to the Road's bottom; Mirages never stolen); feeding the Glutton is not an Offer; Sethakar's Rising
   Offer 0 pays nothing and fires "When you Offer" only on its owner's turn; the Toll-Djinn pays the least-Legend foe,
   only if below the maker; Zahir: -2 per House at Align 3; Hathrax never takes a Thirst, Mirage or Calamity; under
   Ul-Qamar your own Boon is off and the next seat's unlocked one works for you; the Simoom has 10 health a player.
   The forced-passive test (`saltroadPassives.test.ts`) plays 16 games each plus 6 with the Calamity under the Sphinx
   (the Hard bot is slow: about 400 s).
4. **P4, the Expert fit and the balance pass** to the targets. The numbers go to `tools/wol/saltroadBalance.json` and the
   artifact.
   **Round 1 built (#585).**
   - Length: 6 Calamities a game; every toll 1; Calamity Water 4 less (the Simoom unchanged: it uses health). Low Sun on
     at 2. Inscribe 3 / 4 / 6. Printed Legend 1 at cost 5-7, 2 at cost 8.
   - The Expert really plays Saltroad now: `expertFor` gave Hard for any set but War of Light and base, so every earlier
     Saltroad "Expert" sim was Hard. Its stages go by round (1-6, 7-12, 13+; `srPhaseOf` in `expert.ts`): staged by
     Calamities left, stage 0 was the Sphinx alone, and a table valuing it below 0 stalled 97 games of 100. A Calamity's
     value is floored at 0.01 for the same reason. Saltroad buy features `SR_EXT_KEYS` (house, near, vow, camel, omen,
     junk, deny by stage; `master:<id>`) and `fitSpace('saltroad')` in `src/sim/dc/fit.ts`. The table
     `tuned/saltroadExpert.json` is fit generation 1 (1.31 against the untrained Expert, 1.47 against Hard; generation 2
     scored 0.95 and was dropped). Run: `npm run sim:lab -- fit --game saltroad --model none`.
   - The scorecard, `src/sim/dc/srBalance.ts`: every target in "Balance targets", written to
     `tools/wol/saltroadBalance.json` (with a `targets` list). Flags: `--games` (per count), `--players`, `--seed`, the
     levers `--rules` / `--cal` / `--toll`, and `--raw` / `--merge` to run counts side by side.
   - The scorecard after round 1 (400 games, Expert in every seat). Met: rounds 19.9 / 19.5 / 19.0 / 19.1 at 2-5
     players; margin 4.5; spread 7.8; turns of 25+ Water 3.5%; draws p99 1; no stalls. Missed: the leader at 30% wins
     44% (even 32%); seat lift 0.8-1.1; Master lift 0.67 (Sefa) to 1.35 (Tamun), with the Vizier 0.73, Merit 0.81,
     Nakhet 1.30, Ilun 1.23; Vows kept at median turn 15, never kept 73% (Sefa 100%, the Vizier 98%, Kesh 95%, Ilun 85%,
     Merit 84%, Ishkar 83%); Caravan median 3 at the end; engine online at turn 13 (never 33%); Caravan share of Water
     15%; the winner's main House 44% of buys; Embers the winner's House 47%, Ledgers 7%; Legend mix 34 / 32 / 34
     (printed Legend too high under the Expert).
   - Rulings Claude took (the user may overturn): Low Sun on at 2; 6 Calamities; every toll 1; Inscribe 3 / 4 / 6; the
     printed Legend curve; the Expert staged by round.

   **Round 2 built (#586).**
   - Rules: Inscribe 3 / 5 / 7; printed Legend 1 at cost 6 or more, else 0; `SR_RULES.trigLimit` 1 (a Caravan line with
     no printed limit goes off once a turn, Boons exempt); an empty Road after the refill starts the last round (one
     game in 1,150 stalled: the Road was empty, the sweep stopped and nobody bought from the frozen Bazaar).
   - Vows resized (the table above); Sefa's is a new kind, `trailGame` (`p.srTrails`, counted on your own turn).
   - Cards: Scarab Censer limit 2; Ossuary PER(0, crypt, 2, 4); Scarab Sun PER 4; Coin-Counter and Sand-Diver Cache from
     the bank; Tally-Clerk's Unearth +2 Water; Bullion Camel at most 3; Strongbox banks itself 2; Money-Changer's Offer
     +2 Water; Camel-Broker's hitch +2 Water; Spice-Trader Align 2 [Unearth]; Salt-Merchant +4 Water, Align 2 [Unearth];
     Seven Wells at most 3; Lead Camel limit 2.
   - The Expert values Omens, Cache, Mirage and Unearth in `opsWorth`, and Vow progress in `leafEval`. Its hitch is
     `srBestHitch`: a camel's yield over the rounds left, and never into a full Caravan. Ombe's Offer fodder costs at
     least the Vow's size. The buy table was refit (fit 3: 1.10 against round 1's, 1.41 against Hard; `docs/sim.md`).
   - `srBalance.ts`: rows by turn; Water traced through a buffered `SR_TRACE` tap (the bot's search clones ignored);
     printed Legend counted from cards owned.
   - Levers tried and not taken: camels 6, `trigLimit` 2, `cacheCap` 8 (each moved little).
   - The scorecard (1,150 games: 250 each at 2-4 players, 400 at 5). Met: margin 3.6; spread 7.3; the leader at 30%
     wins 36% (even 32%); Caravan median 5; turns of 25+ Water 4.8%; draws p99 1; no stalls. Rounds 19.1 / 20.1 / 18.6 /
     18.1 at 2-5 players (3 players has one long game: the old stall now ends near round 75). Missed: seat lift 0.84 to
     1.19; Master lift 0.70 (Sefa) to 1.29 (Ishkar), Ombe 1.17; Vows kept at median turn 10, never kept 46% (Sefa 99%,
     the Vizier 96%, Merit 66%); engine online at turn 9 (never 15%); Caravan share of Water 32%; the winner's main
     House 46% of buys; the winner's House Embers 37%, Ledgers 12%, Dunerunners 21%, Wardens 31%; Legend mix 46 / 36 /
     27.
   - Rulings Claude took (no user input; the user may overturn): printed Legend 1 at cost 6+; Inscribe 3 / 5 / 7; the
     Vow sizes; Sefa's Vow counts the whole game; bots never hitch into a full Caravan; the empty-Road end; the card
     changes above.

   **Round 3 built (#588).**
   - Funeral Procession (a rule for all): a card a full Caravan sends away goes to the discard pile, then its owner may
     Offer it into the Tomb instead (an OFFER question, step `offerSent` in `saltroad.ts`). On their own turn it sets
     off "When you Offer" and counts for the Ember Vows; off their turn (a Wardens Ward hitched against a Raid) only the
     Tomb count moves, and the question says so. Bots Offer it only when it pays. Hathrax's Rising stays a discard.
   - Vows resized (the table above): Tamun's 5th hitch, Sefa's Trail 2 times, the Vizier's 2 Water; Ishkar's Boon up
     to +2.
   - The Expert: a Master's House counts as 2 cards held (`SR_HOME_SEED` in `expert.ts`; the fitted "more of a House I
     hold" weight made the first buys snowball, so Sefa bought almost no Dunerunners). Vow-card weight floored at 0.03,
     Master weights at 0; the Vizier's Vow feature points at whichever of Cache or Unearth the deck lacks. No-House
     cards (Ration, Waterskin; Dust and Thirst unless an Offer card is in hand) are played first, so they don't break
     Trail; an Unearth waits for the Cache cards in hand; from round 13 it strikes the Simoom before buying (one game in
     1,150 stalled about 73 rounds). The buy table was not refit.
   - The look: the Calamity tile on the rack shows a long name at 14px over at most two lines, and under 420 wide only
     its first part ("The Sleeping Sphinx"; the sheet keeps the whole name); the Waterskin name is 13px (12 under 380)
     so it fits beside BUY. The tutorial's Priya's-turn panel sits at the top so the YOUR MASTER footer shows (it hides
     the seat strip and the Calamity banner on her turn; accepted, the panel says whose turn it is). Not re-checked:
     the Sphinx at 390 after the short name, Waterskin at 375 after 12px.
   - The tutorial was re-checked against the new numbers: unchanged.
   - The scorecard (1,150 games). Met: rounds 18.2 / 16.5 / 16.0 / 15.7 at 2-5 players (the Simoom no longer stands);
     margin 3.6; spread 7.3; the leader at 30% wins 37% (even 34%); Caravan median 5; draws p99 1; no stalls; printed
     Legend 21%. Missed: Vows kept at median turn 10, never kept 19% (was 46%; Sefa 37% from 99%, the Vizier 49% from
     96%, Nakhet 27%, Kesh 21%, Ilun 18%); Master lift 0.71 (the Vizier) to 1.28 (Kesh), Merit 0.75, Ilun 1.24, Tamun
     0.84; seat lift 0.88 to 1.11 (noise: the 5th seat's sd is 0.1); engine online at turn 10 (never 16%); Caravan
     share of Water 32%; the winner's main House 47% of buys; the winner's House Embers 37%, Ledgers 13%, Dunerunners
     25%, Wardens 26%; turns of 25+ Water 2.7%; Calamities 52% of the winner's Legend.
   - Rulings Claude took (no user input; the user may overturn): Funeral Procession as above; the Vow and Boon sizes;
     the Expert's House seed and play order.

   **Round 4 built (#589).**
   - The Vizier of Scales: Vow "Cache 4 times in the game." (`cacheGame`, counted in `DcPlayer.srCaches`; every Cache
     that puts Water on a Caravan card counts: your own Water, from the bank, a Ward's Cache). Boon swapped, not buffed:
     "Once each turn, you may Unearth. If you Unearthed 5 or more, +1 Omen." (the House of Scales' line; the old +2 Water
     is gone). Why: only about 10 Unearth cards in the Road, most costing 5+, none bought in the failing games, and the
     old Boon needed an Unearth card too.
   - A Cache from the bank now sets off "When you Cache" (before, only Caches of your own Water did, so round 2's
     bank-Caching cards never fed Counting House, Smuggler's Map, Hidden Cellar, Toll-Gate Keeper, Strongroom Gate or
     the Assay-Hall). A Cache made by a "When you Cache" line (Merit's Boon) sets nothing off (found by the reviewer).
   - Cards: Pyre-Acolyte's Offer 2 gives +1 Water (was +2); Sun-Wheel's turn-start Offer 2 (was 1); The Sun Altar's
     Omen only on Offering a card costing 2 or more; Bone Brazier's Offer line +1 Water (was +2); Treasurer costs 3 (was
     4); Salt-Weigher's Align 2 line Unearths (was +1 Water); The Assay-Hall's Unearth Omen at 4 or more (was 5).
   - The Expert: `srMovesVow` counts Cache cards for `cacheGame` (the old Vizier Cache/Unearth block is gone); a Caravan
     card is worth +2 to hitch while a Cache Vow (Merit's or the Vizier's) is unkept and the Caravan is empty, and under
     the Vizier's for camels that Cache. `srUnearthNow` (`saltroad.ts`): a free once-a-turn Unearth (the Vizier's Boon,
     the House of Scales) waits until the Cached Water reaches 5, the Calamity's price, or a 4+ Bazaar card the turn's
     Water can't buy; if it is the only play left, the bot goes to buying.
   - The fit: two one-generation refits against the shipped table, both dropped (seed 1: 0.99 against it, 1.32 against
     Hard; seed 2: 0.98, 1.24). The shipped table stays (`docs/sim.md`).
   - The artifact text (`tools/wol/saltroad.mjs`) says Inscribe 3 / 5 / 7 (it said 2 / 4 / 6); the Helper's Cache tip
     says bank Caches set off "When you Cache".
   - The scorecard (1,150 games, with Bone Brazier's change; `tools/wol/saltroadBalance.json`). Met: rounds 18.1 / 16.5
     / 16 / 15.5 at 2-5 players; margin 3.6; spread 7.3; the leader at 30% wins 37% (even 33%); Caravan median 5; draws
     p99 1; no stalls; printed Legend 21%. Missed: Vows kept at median turn 10, never kept 16% (was 19%; the Vizier 16%
     from 49%, Sefa 40%, Nakhet 24%, Kesh 21%, Ishkar 21%, Ilun 20%); Master lift 0.74 (Merit) to 1.27 (Ilun), the
     Vizier 1.12 (from 0.71), Kesh 1.23, Tamun 0.81, Sefa 0.88; seat lift 0.93 to 1.12; engine online at turn 10 (never
     14%); Caravan share of Water 33%; the winner's main House 48% of buys; the winner's House Embers 36% (37% before
     Bone Brazier), Ledgers 15%, Dunerunners 23%, Wardens 26%; turns of 25+ Water 2.7%; Calamities 51% of the winner's
     Legend. Bone Brazier moved Embers about a point, so Embers' lead looks like the Embers + Dunerunners pair (the
     winner's pair 34-38%), not one card.
   - Rulings Claude took (no user input; the user may overturn): the Vizier's Vow and Boon, bank Caches setting off
     "When you Cache", the card changes above.

   **Round 5, next:** Merit (0.74) and Old Tamun (0.81) low, Ilun (1.27) and Kesh (1.23) high; Sefa's Vow never kept in
   40% of games; the Embers + Dunerunners pair; the engine online earlier and the Caravan share. Read a Vow miss with the
   bot's play order and buying checked first.
5. **P5, the look:** the skin, `srMarks.tsx`, the frame; art generated and picked, then added to the artifact; the lab
   situations; the audio set hook.
   **Built (#586), but the art.** The salt skin (`[data-dc-skin="salt"]`, `saltLook`), House glyphs, Wardens `#a9502b`,
   the Caravan / Vow / Omen strip, Inscribe and toll faces, the lobby pass, the art stand-ins; lab situations 172 to
   177 (sr-hitch, sr-caravan-full, sr-vow-progress, sr-inscribe, sr-reserve, sr-toll) and a "Saltroad screens" test in
   `dcScreens.test.ts`. The user confirmed the style line. The art is in: 410 drafts (two a card), checked by
   `visual-check` for modern objects, lettering, frames and photo looks; 9 cards take version 2 and 14 were rerolled
   with sharper prompts and a stronger negative (versions 3 and 4). `picks-sr.txt` holds Claude's picks, provisional
   until the user looks (`contact-sheet.py --set sr`). Weakest: Hitching Post (no post drawn), Smuggler's Map (faint
   lettering), Column Banner (flat poster look), Ledger Seal (no seal). Left: the audio set hook.
6. **P6, docs and the next bots:** this doc kept current, a line on the shelf in `docs/games/dc.md`, a
   `docs/decisions.md` entry, the helper and rulings, a Saltroad tutorial (Learn to play, `docs/tutorials.md`; the
   user asked for it on 2026-12-05, once the numbers settle; built as DC part six, `src/tutorial/dcSr.ts`, #587), then a Master league and a Champion net.
   **Helper built (#588):** Saltroad's own tips in `src/helper/content/saltroad.ts` (version 1, no news, its own
   `pg-helper-saltroad`; see `docs/helper.md`). Left: a Master league and a Champion net.

## Open

- Funeral Procession, the Vow sizes and the Expert's House seed (P4 round 3) are Claude's; the user may overturn them.
- The Vizier's new Vow and Boon, bank Caches setting off "When you Cache", and round 4's card changes are Claude's; the
  user may overturn them.
- The Omen tolls (all 1, P4 round 1) and the Inscribe curve (3 / 5 / 7, P4 round 2) are set by the sim; the user may
  overturn them.
- The art picks (P5): Claude's are in; the user may swap any (Hitching Post, Smuggler's Map first).
