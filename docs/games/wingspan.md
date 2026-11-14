# Wingspan Pocket (Pokémon theme) — `wingspan`

Status (2026-11-14): playable, for 2 to 5 players, advanced mode included; solo test mode runs 2 to 5 seats. On More
games (Home box hue 85). Not yet played on real phones. Bots and the solo Automa are out of v1. Brief: `docs/briefs/wingspan.md`.
`database.rules.json` has `wingspan` in both game regexes but is NOT deployed yet (`firebase deploy --only database`).

Rules source: `WS-Pocket_Rulebook_r14.pdf` (Stonemaier, 12 pages, in the user's Downloads). Facts below are from it.

## Theme (the user's rulings, 2026-11-14)

- The birds are replaced by Pokémon: same 106 cards, same costs, points, egg limits and powers. Internal keys
  (`invertebrate`, `seed`, `fish`, `fruit`, `rodent`, `brown`, `green`, `wingspan`, `beak`) stay; only labels change.
- Wingspan cm becomes the Pokémon's height in cm. Beak direction becomes type group: group A = Water, Flying or Bug;
  group B = any other. Each covers 53 of 106 cards, so type goals keep the strength of the beak goals.
- Art: PokéAPI sprites hotlinked by dex number (nothing copied into the repo), cached by the service worker, with a
  text-only card as fallback. The user accepted the takedown risk knowingly.
- The game gets its own look, not Home's (see memory: new games get their own theme). Home box keeps hue 85.

## Rules (rulebook)

**Setup.** Shuffle the double-sided cards. Deal 6 to each player (a pile aside). Split the rest into 4 roughly equal
food-side-up decks; flip the top card of each deck bird-side up beside it. One discard pile, the eggs. Advanced: two
random goal cards on the goal display. Each player takes a Nest card (the start of their Flock), a player token and
1 egg (put on the Nest). They flip the top 2 of their 6 cards to the bird side; those 2 birds + 4 foods form their
Reserve (advanced: the player may choose which 4 are food and which 2 are birds). Random first player.

**Turn.** 1. One Nest action. 2. Activate brown powers left to right. 3. Refill the bird supply.
Play goes clockwise until a player has 6 birds in their Flock.

**Nest action 1, play a bird.** Add it to the right end of the Flock, paying its cost: food cards from the Reserve
(discarded food-side up) and/or an egg from the Nest or a bird. A cost "any food" icon may be paid with any food.
Food conversion: 2 food cards stand in for 1 food you lack (eggs are not food; no conversion for eggs). A dual-food
card pays as either of its two foods, not both.

**Nest action 2, draw 2 cards.** From the Supply into the Reserve: 2 face-up birds, 2 food from deck tops, or 1 of
each. Food from the same deck twice is allowed. A card stays the way up it was gained. The bird supply is refilled at
the end of the turn from the adjacent food deck (flip its top card). Optional: at any time while drawing, if 3 or more
face-up food cards in the Supply (decks' tops) are exactly the same, discard all the matching cards. No Reserve limit.

**Nest action 3, lay up to 3 eggs.** Each on a different card (bird or Nest) below its egg limit (Nest holds 3).
Fewer than 3 is allowed if fewer cards have room. An egg, once placed, can be paid as a cost but never moved.

**Brown powers.** After the Nest action, step through the Flock left to right; each brown bird's power may be
activated (all optional, including the one just played). Skipping a power that affects others means they don't
benefit either. Green powers are permanent during your turn and are skipped while stepping.

**Power reference.** Two icons joined by an arrow: the left part is mandatory to gain the right. Two actions with no
arrow: either or both. Draw a card: specific food (the card must show that food; "any food" draws any food card),
bird. Tuck a card (1 point each): from the Reserve behind this bird; no limit per bird. Hunt: look at the top card of
any food deck; if the bird on its back has a wingspan less than the number shown, tuck it behind this bird,
otherwise discard it. Lay an egg: on a card below its limit. Discard: an egg from Nest/any bird, or a card
from the Reserve (note a specific food type); discards go food-side up. "All players": each player (including you)
gets the benefit; "From 1 deck" means all players draw 1 card from the deck of your choice, in turn order, you
choose first. Copy a brown power: carry out the action as if this card were the copied card.

**Green powers.** "Ignore 1 [food] in bird costs" (one fewer of that food; not usable to ignore a food that is not
in the cost; 3 rodent cost → pay 2). "Use [food] as any food when playing birds" (3 rodent cost → 2 fish + 1 rodent).
"[Food] in powers are any food" (a power that draws a fruit now draws any food). "Copy a green power in any Flock":
choose any other player's Flock and copy 1 of its green powers.

**Empty food deck.** Take the bottom half of the discard pile (or of the largest deck if there's no discard),
shuffle it and use it as the new food deck immediately, even mid-turn. "Half" may be approximate. In the rare case
there is no discard and the other decks have only 1 or 2 cards left when refilling, the game end is triggered.

**End.** When a player reaches 6 birds: they finish their turn; if they weren't last in turn order, others take turns
until everyone has had the same number. Score: printed bird points + 1 per egg + 1 per tucked card + (advanced)
goals: 1 point per egg on birds of the specific kind, the same egg can count for both goals. Most points wins; a tie
goes to the most cards left in the Reserve; a further tie is shared.

## Pokémon mapping of terms (plan, 2026-11-14)

| Wingspan | Here |
| --- | --- |
| invertebrate / seed / fish / fruit / rodent / any food | Honey / Apricorn / Lure / Berry / Rare Candy / any item |
| Flock of six | Party of six |
| Nest card | Day Care |
| Reserve | Bag |
| Supply | Tall Grass |
| Tuck | Train (XP, 1 point each) |
| Hunt | Battle |
| Brown power / green power | Move / Ability (always labelled in words as well as colour) |
| Wingspan | Height |

## Data mapping

`src/data/wingspanCards.ts` (106 cards, rules source) plus `src/data/wingspanPokemon.ts` (per card: dex, name,
`heightCm`, `types`). A test (`wingspanPokemon.test.ts`) enforces unique dex numbers and that the height stays in the
card's wingspan bucket, so goals and Battle thresholds fall the same way. The 53 beak-left cards get a type from group A
(Water, Flying, Bug); the 53 beak-right get none (group B). Art is hotlinked from PokéAPI's public sprites by dex number,
with a text fallback; removing it is a one-line change (decision 345).

## Engine

`src/utils/wingspan/`: `powers.ts` parses the ~85 power strings; `cost.ts` (food conversion, greens); `wingspanLogic.ts`
(setup, the three Nest actions, Moves, turn and end); `wingspanScore.ts`; `wingspanView.ts`. Types in
`src/types/wingspan.ts`. Wired in `useGame`/`gameDefs` (solo test mode 2 to 5), the records adapter and the spectate
public view. Rulings the engine chose are in decision 344: "gain" food comes from the discard pile; "any food" in powers
covers draw, tuck, discard and gain, not cost filters; Abilities only on your own turn; Lyrebird copies one green from
another Party once a turn and a copy of a copy does nothing; "left" is the next seat clockwise; an empty deck is rebuilt
before the Tall Grass refills. The host's phone auto-picks the first two dealt Pokémon for an away player in advanced
games and answers pending questions for away players after 4 s.

## Screens

`WingspanLobbyScreen`, `WingspanGameScreen` (with `WingspanTable`), `WingspanEndScreen`; parts in
`src/components/wingspan/` (`theme.ts`, `marks.tsx`, `PokeCard.tsx`, `ui.tsx`, `TableParts.tsx`, `Sheets.tsx`). The look
is one handheld theme, the classic menu screen (decisions 343, 346, 350): cream dialog boxes, Pixelify Sans and Silkscreen,
a ▶ cursor, HP-bar meters, ball seats, own item marks. Card art is the PokéAPI pixel sprite (pixelated, whole-number
scale), falling back to official artwork, then a monogram. The other eight looks (Pokédex, Notebook, Holo, Neon, Woodblock,
Meadow, Comic, Swiss), the look picker and the gallery were removed; they are in git history at commit df28fb5. A slim seat
strip (`WsSoloBar`) replaces the floating Solo chip. Phase 2 (decision 361, `Battle.tsx`): pixel item sprites, dialogue box, 2 x 2 battle menu, seat HP bars, title-screen lobby, stepped motion.

## Labs

`/#/wingspan-lab`: all 106 cards at mini, row and full size, art on or off. `/#/wingspan-table` (and `/play`, `/adv`,
`/end`): the real screens on a local 3-seat table.

## Open questions and next

- **Blue Jay** copying a rightmost brown power that is itself a copy power: does nothing for now; the rulebook is silent
  (the user owes a ruling).
- A rules sheet in the app; a host "end stalled game".
- Which Pokémon the user wants swapped (for example Bald Eagle is Arcanine; Pidgeot is unused).
- Deploy the database rules.
- Bots and the solo Automa (out of v1).
