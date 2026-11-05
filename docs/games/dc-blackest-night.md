# DC Deck-Building Game: Blackest Night (our own expansion)

An expansion for the base set (`docs/games/dc.md`), our own design (2026-11-05, the user's ask): 46 main-deck cards
shuffled into the base set's 114, 3 Super-Villains added to the Super-Villain stack, 2 new heroes, and a hero draft
at the start of the game. 51 cards in all. It's about **discarding and destroying**, using four Magic: the Gathering
keywords and plain base-set wording for everything else. It's meant to feel like more base set; later it can grow
into its own game. The Rework (`docs/games/dc-rework.md`) uses the same four keywords with the same rules. Decision: #264.

**Built** (2026-11-05): every card, both heroes, the draft, the lobby options, tests and lab situations. "Blackest Night" is
a working name (the Black Lanterns raising the dead suits Flashback and Morbid). The draft screen and the lobby rows are
our own layout, not Claude Design's (the user's call: "no design, just build"; it may be redone later).

## The four keywords

Printed on each card with a short reminder in brackets, short enough for a hand tile. About half the cards carry one.

| Keyword | Rule | Cards |
| --- | --- | --- |
| **Madness** | When you discard this card from your hand on your turn, play it. If you discard it on a foe's turn, put it back into your hand. | 4 (9 copies) |
| **Cycling N** | On your turn, you may pay N Power and discard this card from your hand to draw a card. | 2 (5 copies) |
| **Flashback N** | On your turn, you may pay N Power to play this card from your discard pile. Then destroy it. | 4 (8 copies) |
| **Morbid** | Morbid — If you've destroyed a card this turn, … | 3 (6 copies) |

Rulings (as built, `bn.test.ts` checks each):

- **"Discard" means from your hand** in this set's text: Cycling, Madness and the counts ("each card you've discarded
  this turn"). A card discarded from the top of a deck (Poison Ivy, Black Manta) is not. The end of turn putting your
  hand away is not a discard; Batmobile's "discard your hand" is.
- **A card played by Madness counts as played** (Batman's Equipment, the Locations, Green Lantern's different names).
  Between turns (a First Appearance) counts as a foe's turn.
- **Flashback's destroy counts as you destroying a card** (Hawkman, Morbid, The Lazarus Pit). The Power it made stays.
- **Cycling is a card telling you to draw**, so The Flash's extra card applies.

## The heroes

Both one line, like Batman and Superman: each pays off what the set does, and the cards supply the means.

- **Firestorm:** "+1 Power for each card with cost 1 or more you discard from your hand during your turn."
- **Hawkman:** "+1 Power for each card you destroy during your turn."

Firestorm counts only cards with cost 1 or more, so throwing away Vulnerabilities pays nothing; Hawkman counts any
card, because destroying a Punch costs you that card for good.

## The hero draft

Before the first turn, every hero (the base set's 7 and these 2) is laid out face up. The players pick one each, in a
random order. **The first to pick plays last**: turn order is the pick order reversed, so the last to pick goes first.

## The cards

46 copies of 24 cards. Costs and VP follow the base set (2–5 cost: 1 VP; 6–7: 2 VP).

### Heroes (12)

| Card | Cost | VP | × | Text |
| --- | --- | --- | --- | --- |
| The Atom | 3 | 1 | 3 | Draw two cards, then discard a card. |
| Black Canary | 3 | 1 | 3 | +2 Power. Cycling 1. |
| Nightwing | 4 | 1 | 2 | +1 Power. Discard up to two cards, then draw that many cards. |
| Doctor Mid-Nite | 4 | 1 | 2 | +2 Power. Morbid — Draw a card. |
| Red Tornado | 5 | 1 | 1 | Draw two cards. Flashback 3. |
| Metamorpho | 6 | 2 | 1 | You may destroy a card in your hand. If you do, +3 Power and draw a card. Otherwise, +1 Power. |

### Villains (15)

| Card | Cost | VP | × | Text |
| --- | --- | --- | --- | --- |
| The Mad Hatter | 2 | 1 | 3 | +2 Power. Madness. |
| Firefly | 3 | 1 | 3 | +1 Power. You may destroy a card in your hand or discard pile. |
| The Ventriloquist | 3 | 1 | 2 | +1 Power. Attack: Each foe chooses and discards a card. Madness. |
| Gentleman Ghost | 4 | 1 | 2 | +2 Power. Flashback 1. |
| Killer Croc | 4 | 1 | 2 | +2 Power. Madness — If you played this by Madness, +2 more Power. |
| Psycho-Pirate | 5 | 1 | 2 | +2 Power, and +1 Power for each card you've discarded this turn. |
| Cyborg Superman | 7 | 2 | 1 | +2 Power. You may destroy up to two cards in your hand. Draw a card for each card destroyed this way. |

### Super Powers (7)

| Card | Cost | VP | × | Text |
| --- | --- | --- | --- | --- |
| Berserk | 3 | 1 | 2 | +2 Power. Madness — If you played this by Madness, draw a card. |
| Transmutation | 4 | 1 | 2 | You may destroy a card in your hand. If you do, draw two cards. Otherwise, +2 Power. |
| Regeneration | 5 | 1 | 2 | +2 Power. Morbid — Put a card from your discard pile into your hand. |
| Meltdown | 7 | 2 | 1 | Discard your hand. +2 Power for each card discarded this way. |

### Equipment (10)

| Card | Cost | VP | × | Text |
| --- | --- | --- | --- | --- |
| Batarang | 2 | 1 | 2 | +1 Power. Cycling 1. |
| Size-Changing Belt | 2 | 1 | 2 | You may discard a card. If you do, +2 Power. Otherwise, +1 Power. |
| Black Lantern Ring | 3 | 1 | 3 | Draw a card. Flashback 1. |
| Smoke Pellets | 3 | 1 | 2 | +1 Power. Defense: You may discard this card to avoid an Attack. If you do, draw a card. Flashback 1. |
| Nth Metal Mace | 5 | 1 | 1 | +2 Power. You may destroy a card in your hand or discard pile. If you do, draw a card. |

### Locations (2)

Each: "When you play this card, leave it in front of you for the rest of the game."

| Card | Cost | VP | Ongoing |
| --- | --- | --- | --- |
| The Lazarus Pit | 5 | 1 | The first time you destroy a card on each of your turns, draw a card. |
| Belle Reve | 5 | 1 | The first time you discard a card from your hand on each of your turns, draw a card. |

### Super-Villains (3)

Added to the base set's 11 (Ra's al Ghul still on top).

| Card | Cost | VP | Text | First Appearance — Attack |
| --- | --- | --- | --- | --- |
| Black Hand | 9 | 5 | +2 Power. You may destroy up to two cards in your hand and/or discard pile. Morbid — +3 Power. | Each player destroys a card with cost 1 or more in their hand or discard pile. |
| Mongul | 10 | 5 | +1 Power. Discard any number of cards. +2 Power for each card discarded this way. | Each player discards two cards. |
| Nekron | 12 | 6 | Choose up to two non-Location cards in the destroyed pile. Play them, then return them to the destroyed pile. | Each player reveals their hand and destroys the card with the highest cost in it (their choice between ties). |

## How it fits the base set

- The base set already destroys (King of Atlantis, Lobo, Heat Vision, Nth Metal, Bulletproof, Darkseid, Atrocitus)
  and discards (The Penguin, Batmobile, Bane, Black Manta), so those cards become better here rather than new.
- Batmobile ("discard your hand and draw five") plays every Madness card in the hand; Meltdown and Mongul do the same.
- Discard attacks (Bane, The Ventriloquist, Mongul) do nothing to a Madness card, which goes back to the hand.
- Flashback cards do something twice and then destroy themselves, which pays Hawkman, Morbid and The Lazarus Pit.
- It has one new Defense (Smoke Pellets) and one new Attack (The Ventriloquist): it's about your own deck, not your foes'.

## Decided (2026-11-05)

The four open choices took the recommended answers (the user: "just build"):

1. **The Flash** goes first only when heroes are dealt. In a draft the picks decide the order, and he keeps his extra card.
2. **The draft** is always on with the expansion; the base set alone has a switch (HEROES DEALT | HERO DRAFT).
3. **The Super-Villains:** Black Hand, Mongul and Nekron are always in, shuffled with four of the base set's eleven,
   under Ra's al Ghul (8 in all, as before).
4. **The name** stays Blackest Night for now.

## As built

- **Cards:** `src/data/dcBnCards.ts` (ids start with `bn`; the heroes are `firestorm` and `hawkman`). Keywords are
  flags on the card (`madness`, `cycling`, `flashback`); `bn.test.ts` checks they match the printed text.
  `dcCard` and `dcHero` find them.
- **State:** `bn: true` and `draft: true` on a base-set room (`setDcBaseOptions`, the host's; cleared by choosing
  another set; kept by Play again; rebuilt by `normalizeDc`). The turn's memory is `turn.mem`: `disc`, `destroyed`,
  `mad_<inst>`, `pit`, `belle`.
- **Engine:** `src/utils/dc/bn.ts`, called by the base set's rules (`base.ts`): each card's steps (`bnStep`; the plain
  ones are in the base set's table through `BN_SIMPLE`), its First Appearances, the draft (`startDraft`, the `_draft`
  prompt one player at a time), and Cycling and Flashback as abilities (`bnAbilities`, `activateBnAbility`, behind
  `dcAbilities`). Two hooks were added to `DcRules` in `core.ts`: `discarded` (a card discarded from a hand, from
  `discardCard`) and `destroyedBy` (from `destroy`), which set off Madness, Firestorm, Hawkman, Morbid's memory,
  Psycho-Pirate's count, The Lazarus Pit and Belle Reve. A Location's draw is queued (an `after` op), never drawn in
  the middle of a step. Smoke Pellets is a Defense like Lasso of Truth.
- **The draft:** a random player will go first; the picks run the other way round the table, so the last to pick
  starts and the first to pick plays last. Seats don't move.
- **Screens:** the lobby's two rows (`DcLobbyScreen`); `DraftView` (`components/dc/Views.tsx`): the pick order across
  the top (each place: PICK n, the name, the hero picked or "picking…", PLAYS nth), every hero as a tile (taken ones
  dimmed with the picker's name), the tapped hero's ability under the grid, and PICK <HERO> on your pick. Then the
  usual hero cover, titled HEROES DRAFTED!. Cycling and Flashback are `AbilityChip`s in the hand's chip row before the
  Locations, dashed while you can't pay.
- **Pictures:** the Rework's, where the character is the same (`components/dc/artAliases.ts`: Black Canary, Nightwing,
  Metamorpho, Killer Croc, Mongul, Batarang, Hawkman). The other 21 cards and Firestorm keep the drawn fallback until
  pictures are generated (`tools/dc-art/`, `docs/games/dc.md` "Card art").
- **Tests:** `src/utils/dc/bn.test.ts` (the counts, the deal, the draft's order, each keyword and ruling, the heroes, the
  Locations, 60 random games with Cycling and Flashback, checking no card is lost or copied);
  `dcScreens.test.ts` renders the lobby, the draft from every seat and random games.
- **Motion lab** (`/#/dc-lab`, base set): 40 the draft, 41 Madness, 42 Cycling and Flashback with Hawkman, 43 Madness on
  a foe's turn.

## Not done

- Pictures for 21 cards and Firestorm.
- Played on phones: only seen in a headless browser (the lab, at 375 × 667, 390 × 844, 430 × 932).
- No motion of its own: a card played by Madness or Flashback flies as any play does; Cycling is a discard and a draw.
- Balance is untested in play: Firestorm, Hawkman, Meltdown and Mongul are the cards to watch.
