# Lantern Ages (`wolAges`, a War of Light mode; prototype, More games)

War of Light's cards drafted the way 7 Wonders Duel deals its Ages: three structures of cards in rows, the bottom row
face up and open, the rows above alternating face down and face up, each card covered by the two below it. You see
what's coming, take it first, or burn it. The user's ask (2026-12-04): "dc deckbuilding game but in the seven wonders
duel style like drafting, 2-5 player … do it for war of light … ship as a prototype". Decision #576.

It is a mode of the DC engine, not a game of its own: the room is a DC room (`gameType` 'dc') with `wol`, `draft` and
`wlAges` on. The Home tile (`wolAges` in `src/design/games.ts`, More games only, hue 105) opens one; the DC lobby's
setup sheet has a LANTERN AGES switch under WAR OF LIGHT. Solo test mode has a Lantern Ages entry (2–5).

## Rules as shipped

Everything is War of Light (`dc-war-of-light.md`) except:

- **Setup.** The commander draft is on. 8 Super-Villains (`AGES_RULES.svInGame`). No Victory Point pile to buy from.
  The box is split by cost: Age I is cost ≤3, Age II cost 4–5, Age III cost ≥6 topped up with cost-5 cards held back
  before Age II is dealt; the rest of the box is the main deck.
- **The structures** (rows, top to bottom; the bottom row is open):

  | Players | Age I | Age II | Age III |
  | --- | --- | --- | --- |
  | 2 | 3-4-5 (12) | 5-4-3 (12) | 2-3-2-3-2 (12) |
  | 3 | 3-4-5-6 (18) | 6-5-4-3 (18) | 4-3-4-3-4 (18) |
  | 4 | 2-3-4-5-6-5 (25) | 5-6-5-4-3-2 (25) | 4-5-4-5-4-3 (25) |
  | 5 | 3-4-5-6-5-6 (29) | 6-5-6-5-4-3 (29) | 5-4-5-4-5-6 (29) |

  A card is covered by the cards in the row below at half a card either side. It opens the moment both are gone; a
  face-down card turns face up then (a "flip" in the log, so undo stops there).
- **Takes.** At most 2 a turn (`AGES_RULES.takes`): a buy from the structure, or a **Salvage** (any open card to the
  destroyed pile for +2 Power, `AGES_RULES.salvage`, from the card's zoom). Super-Villains are not takes.
- **Erosion.** If nothing left the structure in a turn, the card that has been open longest goes to the destroyed pile
  at the end of it (the NEXT OUT tab marks it).
- **Ages.** When a structure is empty at the end of a turn, the next Age is dealt (AGE II BEGINS). When Age III runs
  out, War of Light's last round plays out (equal turns) and the game ends. Beating every Super-Villain ends it too.
- **Attacks.** Each foe is hit at most once a turn by your Attacks.
- **Gone from War of Light:** the Line-Up sweep, Cycling, the colour cap and Agent Orange's slot.

Code: `src/utils/dc/wolAges.ts` (deal, sync, erosion, salvage, aim, the bots' salvage), hooks in `core.ts` (`run`
calls `agesSync`; `buyCard` counts the take), `base.ts` (end of turn), `wol.ts` (setup, abilities, Attacks). Tests:
`wolAges.test.ts`, `dcScreens.test.ts` (Lantern Ages renders).

## Screens

`src/components/dc/ages/AgesStructure.tsx` replaces the Line-Up on the rack: a header (AGE numeral, a BEGINS pill the
turn an Age is dealt, cards left, Takes n/2, the Super-Villain as a compact chip) and the pyramid, sized to the space
(six cards across at most; rows step further apart on taller phones). Open cards have a cost disc, a gold ring when
affordable and +N when not; covered face-up cards are darkened with the name in the top band; face-down cards are ink
backs with the Age in a gold ring. The zoom of a covered card says AGE · UNDER N CARDS; an open card's zoom has
SALVAGE · +2 POWER. The watch page shows the open cards as its Line-Up. Lab: `/#/dc-lab/wol`, situations 166–169.

Bots: Easy to Master; no Champion (its net doesn't know the structure), so a Champion seat plays as Master, and
Champion hints, move grades, the win-chance bar, the review and solo challenges are off in the mode. Bots salvage to
reach a Super-Villain, to deny a dear card, or when nothing is affordable.

## The sim (`npm run sim -- --leader`)

Expert in every seat, seed 1. "Round-4 leader" = whoever led on VP after round 4 (ties dropped); "even" is 1/players.

| | games | round-4 leader wins (even) | margin | spread | turns each | stalls |
| --- | --- | --- | --- | --- | --- | --- |
| War of Light | 100 (25 a count) | 38.2% (32.6%) | 19.8 VP | 33.4 VP | 24.8 | 0 |
| **Lantern Ages, 2 takes, +2** (shipped) | 160 (40 a count) | 46.8% (34.1%) | 6.0 VP | 10.9 VP | 14.3 | 0 |
| takes 3, +2 | 160 | 52.6% (33.5%) | 5.8 | 10.4 | 13.9 | 0 |
| takes 2, +3 | 160 | 51.6% (33.7%) | 6.3 | 11.2 | 14.0 | 0 |
| takes 3, +3 | 160 | 51.7% (33.9%) | 6.5 | 10.9 | 13.7 | 0 |

Read: the snowball's size is gone (margin and spread a third of War of Light's; no runaway scores), games are 14 turns
each, none stall. The round-4 leader still wins more often than in War of Light, but round 4 is about 30% of an Ages
game against 16% of War of Light's, so the two are not like for like. 2 takes / +2 was the best lever setting. Salvage
is used about 10 times a game; erosion almost never fires (Experts always take something).

## Open

- Not played on a phone. Play-test: whether 2 takes feels tight, whether Salvage is worth a take, the Age III shapes.
- The round-4 leader rate: compare at an equal share of the game, then try a catch-up lever (first pick to the
  trailing player, or the trailing player opens each Age).
- A Champion net for the mode; the Home tile's card back is DC's.
