# DC Deck-Building Game: Justice League Dark (planned)

The second set for the DC Deck-Building Game (`docs/games/dc.md`): Cryptozoic's 2024 standalone *Justice League
Dark*, which players rate the best of the line. **Nothing is built yet.** This page is the plan: the rules as the
rulebook gives them, what the base-set engine already does, what is new, and the order to build it in. Decision: #159.

- **Card data:** `docs/data/jld/` (every card's text, the Nemeses with levels, the characters; retail, Kickstarter
  and promo; checked against the rulebook). Refetch with `node tools/dc-jld/fetch.mjs`.
- **Rulebook:** `https://cerberusdeckbuilding.com/static/rulebooks/justice-league-dark.pdf` (not in the repo). Read
  pages 10–11 ("New concepts") and 12–14 (card clarifications) before writing the engine; this page summarises.
- **Design:** `docs/briefs/dc-jld.md` (what to ask Claude Design for, and how to set up a new Claude Design account).

## Decided

- **It is a set inside the DC game, not a new game.** The host picks *Base set* or *Justice League Dark* in the DC
  lobby. One Home box, so nothing moves to More games. Same Newsstand look, same motion layer, same screens.
- **No published art.** As with the base set: DC names as text, our own ComfyUI pictures (`tools/dc-art/`), never the
  card images the fan site hosts.

## To ask the user before building

1. **Kickstarter and promo cards:** in the box by default, a lobby switch, or left out? (Recommended: in, with a
   switch: 22 more main-deck cards, 3 more Transformed, 9 more Nemeses, 3 more characters.)
2. **Players:** the box is 2–4; the rulebook allows 5 with extra Starters and one fewer Level 3 Nemesis. Our base set
   does 2–5, so 2–5 is the proposal.
3. **Characters:** the rulebook deals two and each player picks one (or plays a favourite). Proposal: deal two, pick
   one, on the "heroes dealt" screen.
4. **Variants:** Short game (no Level 4) and Extended (one more Level 2 and Level 3) as a lobby option, or not at all?
5. **Mixing with the base set** (the rulebook allows it): proposal is not now.

## The rules (from the rulebook)

**Setup.** Each player: 6 Punch, 2 Vulnerability, 1 Incantation, 1 Sealed Defense; a character; a Seal token (only a
marker, no rules). The **Transformation Zone**: the Transformed cards set apart, not buyable, gained only by card
effects. The **main deck**: 107 cards (129 with Kickstarter). The **Line-Up**: 5 cards. The **stacks**: 12 Mystic
Ritual (in place of the Kick: cost 3, 1 VP, "+2 Power. You may Surge.", and the stack can run out) and 16 Weakness.
The **Nemesis stack**: one Level 4 at the bottom, two Level 3, three Level 2, one Level 1 face up on top (7 Nemeses;
Hecate is the retail Level 1). Five players: one fewer Level 3.

**A turn** is the base set's: start-of-turn abilities, play cards, buy from the Line-Up, Mystic Rituals or the top
Nemesis (at most one Nemesis a turn, as the next stays face down), more plays after buying allowed. **End of turn:**
hand to discard; end-of-turn abilities; played non-Ongoing cards to discard; draw 5; refill the Line-Up to 5; flip a
face-down Nemesis, whose First Appearance attacks everyone, in turn order **starting with the player who defeated
it** (between turns, so "during your turn" abilities don't apply).

**The end:** at the end of the turn the last Nemesis is defeated, or **immediately** when the Line-Up can't be
refilled to 5. Count VP in deck (hand, discard, Ongoing cards in play included) **and score pile**. Ties: more
Nemeses, then more cards in deck.

**New concepts** (rulebook pages 10–11):

- **Score pile and Seal.** Each player has a score pile. To **Seal** a card is to put it there: it leaves your deck for
  good but counts for VP. You own but don't control it. Sealing a card you don't own (Line-Up, main deck, a foe's
  zone, destroyed pile) gains it. "Sealed cards" means your score pile. A defeated Nemesis (any card with "Reward:")
  goes to the score pile, then its Reward resolves.
- **Transform.** A card with "Transform:" checks its condition **when played**. If met (it's usually "you may"),
  Seal it and gain the named card **into your hand**, looking in order: your score pile, the Transformation Zone, the
  destroyed pile; if none, you gain nothing. Otherwise resolve the "Otherwise" text. Mordru's Reward Transforms
  without the condition, into your discard pile. Enchantress, Dzamor Transforms as a Defense, not when played.
- **Revert.** A Transformed card with "Revert:" must Revert when its condition is met: it goes to your score pile
  (the Power it made stays), and you gain the named card **from your score pile only**, into your discard pile.
- **Surge.** Add the top card of the main deck to the Line-Up, which may go past 5. Surging with an empty main deck
  does not end the game. (The refill only tops the Line-Up up to 5.)
- **Weakness** is −2 VP. On your turn, play it and discard 2 other cards to return it to its stack. A destroyed
  Weakness or Mystic Ritual goes back to its stack.
- **Blue banner text** ("After you Seal / destroy / discard this card…": Word of Power, Fuseli, Ancient Tomes,
  Man-Bat Serum, The Hellblazer, Tannarak) triggers when the card changes zone, not when played.
- **Ongoing** (all Locations and Magical Shield): stays in play, ability active only while in play. Magical Shield's
  Defense works only while it is in play, not from the hand.
- **Control.** You control the cards in your play zone (played this turn, and Ongoing cards). Houdini Key and New
  Avatar of the Green take control of Locations from the Line-Up or a foe until the end of the turn, without gaining
  them.
- **Characters' payment abilities** ("Discard a non-Weakness card: Surge", Swamp Thing): on your turn, any number of
  times unless limited.
- **Unavoidable** First Appearances (Upside-Down Man; Klarion in the Kickstarter set) can't be defended.
- Defending against an Attack that would do nothing still gives the Defense's reward.

## What the base-set engine already has

`src/utils/dcLogic.ts` (pure, 1,360 lines) and `src/types/dc.ts`: instance ids (`<cardId>#<n>`), the turn, buying,
the Line-Up and refill, attacks and Defenses on every phone at once, prompts (`pending`, `cont`), deterministic
randomness (`seed`), Locations staying in play, the destroyed pile, the Kick and Weakness stacks, the Super-Villain
stack with First Appearances, end-of-game scoring, undo, away players, `dcPatch`, the motion log. Most of
`DcTurn`'s fields are base-set cards' memory (Riddler, Flash, Cyborg…).

## What is new

| Piece | Engine | Screens |
| --- | --- | --- |
| Set choice in the lobby (and Kickstarter, players, variants) | `set` in the state; card data per set | lobby option |
| Score pile per player | new zone; scoring counts it; owner vs control | a pile, a count, a tab in Your cards, the end screen |
| Seal (80 cards mention it) | move to score pile, gain if not owned, blue-banner triggers | Seal motion |
| Transformation Zone | a pool by card id; Transform lookup order; Revert | read-only sheet; Transform and Revert motion |
| Mystic Ritual stack | replaces the Kick; can run out | the Kick tile renamed |
| Surge | Line-Up may exceed 5 | rack with 6–8 rows |
| Weakness return | a payment action: discard 2 | button on a Weakness in hand |
| Nemesis levels | stack built by level; Rewards; unavoidable | level on the card; Reward text |
| Ongoing beyond Locations | Magical Shield; control-only Defense | the Locations row holds any Ongoing card |
| Borrowed Locations | control until end of turn | chip marked borrowed |
| Characters: deal two, pick one; payment abilities | | heroes-dealt screen with a choice; ability button |
| About 105 card effects (141 with Kickstarter) | one step each in the card table | art: ComfyUI pictures |

## Order to build in

1. **Ask the five questions above.** Then send the Claude Design brief (`docs/briefs/dc-jld.md`), which runs in
   parallel with steps 2–5.
2. **Card data:** generate `src/data/dcJldCards.ts` from `docs/data/jld/*.json` by script (as `dcCards.ts` was), ids
   in camelCase with the kind where names repeat; a test pins the counts in `docs/data/jld/README.md`.
3. **Split the engine** so both sets share the core: turn, buy, prompts, attacks, patch, undo in one place; each set's
   cards, setup and scoring in its own module (`src/utils/dc/`). No behaviour change for the base set: its tests and
   the 60 random games must still pass.
4. **Justice League Dark's rules:** score pile, Seal, Transform and Revert, Surge, Mystic Ritual, Weakness return,
   Nemesis levels, Ongoing and control, characters. Tests for each, from the rulebook's examples (Billy Batson and
   Shazam!, Word of Power, Mordru, Enchantress, Black Adam, Zatanna, Nergal, Raeppasid, Ragman and Wonder Woman).
5. **Every card's effect**, in batches by type; the random-games test extended to Justice League Dark (no card lost
   or copied, counting the score piles and the Transformation Zone).
6. **Screens** from the design handoff, then motion.
7. **Art:** a prompt per new card in `tools/dc-art/prompts.json`, generated with ComfyUI.
8. Solo test mode with the new set; the motion lab gets Justice League Dark scenarios.
