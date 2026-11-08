# DC Deck-Building: War of Light

Our own set for the DC Deck-Building Game (#280): the Lantern Corps at war. It is a set of its own, played on the base
set's rules (`docs/games/dc.md`) in place of the base set's main deck. In the lobby it is the third tile on the base
game's shelf, in the slot kept for Task Force X; it and Blackest Night take each other out, and adding it turns HERO
DRAFT on. Its full card list, with the decks, keywords and balance, is the artifact
https://claude.ai/artifact/V5siyXXurQRdNV4PjHZkJk (built by `node tools/wol/build.mjs`, republished with each change).

## The set

- **Main deck:** 121 designs, 150 cards; most cards are single, none added since #282 has more than one copy (`WL_MAIN_DECK`). Starters, Kicks and Weaknesses are the base set's.
- **Super-Villains:** eight. Black Hand starts face up on top; the other seven are shuffled under him. Each First
  Appearance hits every player.
- **Heroes:** twelve, two for each main Corps; drafted (players + 1 on the rack) or dealt.
- **Black Lantern sides:** nine heroes, one in each colour (#282: Firestorm Yellow, Martian Manhunter Black, Hawk Red,
  Superman of Earth-2 White, Elongated Man Blue, Dove Violet, Blue Beetle Orange, Ice Indigo, Jade Green) flip into their
  owner's hand as their Black Lantern side when destroyed. A card that brings one back from the Crypt brings the hero.
- **The Crypt:** each player's destroyed cards stay theirs, face up, and score. A Weakness destroyed goes back to its
  stack. Cards destroyed from the Line-Up or the main deck go to the destroyed pile.
- **The line-up moves on (#281):** at the end of a turn in which no card left the Line-Up (none bought, gained or
  destroyed from it), the card that has been there longest goes to the bottom of the main deck before the refill, so at
  least one new card comes in every turn. Not when the main deck is empty. `st.wlOrder` keeps the Line-Up oldest first.

Three macro decks, each from an enabler colour into a payoff colour; three general colours:

| Deck | From | Into |
| --- | --- | --- |
| The pile deck | Yellow, the Sinestro Corps (fear): discard from your hand, **Madness** | Black, the Black Lanterns (death): play from your discard pile, **Rise** |
| The Crypt deck | Red, the Red Lanterns (rage): destroy for value, **Fallen** | White, the White Lantern (life): back from your Crypt, **Reborn** |
| The Memory deck | Blue, the Blue Lanterns (hope): fill the pile from the deck, **Surveil**, **Tide N** | Violet, the Star Sapphires (love): hold the pile, **Threshold**, **Linger** |

Orange (avarice: gain, Super-Villain discounts), Indigo (compassion: play cards from anyone's Crypt) and Green (will:
small rewards for playing several card types) are general.

Every main colour has a Location, two Attacks, a Defense, its Ongoing cards and a card worth VP at the end of the game
(1 VP for each card you own with its keyword, up to 5). Attacks that take apart an engine: Atrocitus, Purify and The
Predator destroy an Ongoing card or Location a foe has in play; Warth's Staff puts one on top of its owner's deck; The
Spectre and The Anti-Monitor destroy any in play.

## Keywords

- **Madness —** when this is discarded from your hand during your turn, this happens. Not from the deck. Yellow's,
  Dark Summons and Scar in Black (Rise's discard sets them off), Firestorm, 11 cards.
- **Rise.** On your turn, discard a card from your hand to play this from your discard pile; then it's destroyed.
  Gentleman Ghost rises with no discard; Black Central Battery gives Rise to the cards in your pile costing 3 or less.
- **Fallen —** when this card is destroyed, this happens. On any turn; Power counts only on your own. Red's, Martyr's
  Light in White (back from the Crypt) and Fatal Devotion in Violet (fills the pile), 9 cards.
- **Reborn —** when this card comes back from your Crypt (to your hand or the top of your deck), this happens.
- **Surveil N.** Blackest Night's.
- **Tide N —** if N or more cards went from your deck into your discard pile this turn, this also happens.
- **Threshold —** if your discard pile has more cards than your deck, this also happens.
- **Linger.** When your discard pile is shuffled into a new deck, this card stays in the pile. If nothing but Linger
  cards is in the pile, they all go in. Zamaron gives Linger to your cards costing 1 or 2.

Ongoing is a frame, not a keyword: the card stays in front of you. Some have a button (an ability) in the Locations
row: Book of Parallax (discard a card: +1, any number of times), Scythe of Nekron, Blood Altar, White Power Battery,
Precognition.

## Rulings made while building

- "Card types played" counts Heroes, Villains, Super Powers, Equipment and Locations, not starters or Weaknesses.
- An Attack that destroys or bounces an Ongoing card picks one card among all the players hit, not one each.
- Larfleeze and Agent Orange's gains are compulsory when the Line-Up has a card that fits (always a gain).
- A card played from a Crypt (Munk, Indigo-1, Nekron) is borrowed: it stays in that Crypt. Cards that stay in play
  (Locations, Ongoing cards) are never played from a pile or a Crypt.

## The code

- Cards: `src/data/dcWolCards.ts`. Each card's effect is data (`wl`): `fx` when played, `madness`, `fallen`, `reborn`,
  `defend` (a Defense once used), `on` (an Ongoing card's or Location's passive), `pile` (while in the discard pile),
  `use` (an ability), `fa` (a First Appearance), `vp`. The text says the same; a test checks the keywords match.
- Rules: `src/utils/dc/wol.ts`, the interpreter (`runOps`, `runFoe`), the passives (`fire`), the hooks base.ts calls
  (`wolDiscarded`, `wolBuried`, `wolDestroyed`, `wolPlayed`, `wolBegan`, `wolLingers`), the line-up moving on
  (`wolSweep`, `wolLineUpOrder`, called from base.ts's end of turn), the deal (`wolSetup`), the
  abilities and the VP. `st.wol` marks the game. Linger is core's `lingers` rule at each reshuffle. Rise, Threshold
  and Surveil are Blackest Night's, taught War of Light's rules (bn.ts).
- Tests: `src/utils/dc/wol.test.ts`, every keyword and frame, and 60 random full games with no card lost or copied.
- Lab situations 68–71 (`/#/dc-lab`): the lobby, the draft, the pile deck, the Crypt deck with an Attack on an
  Ongoing card.
- Pictures: `tools/dc-art/prompts-wl.json` (a 1980s cosmic comic style, each Corps in its own light), two of each on
  ComfyUI (`node tools/dc-art/generate.mjs --set wl --variants 2 --one --skip-done`); the user picks.

## Screens: what's built and what waits on design

Built on Blackest Night's parts: the Crypt, the pile rail, Rise, the in-play row's buttons, the draft rack, the card
call, the reminders on the full cover. Stand-ins until design answers `docs/briefs/wl-design.md`: the four new keywords
are set as an ability's word; the Threshold gauge shows "n/line" past ten pips; the draft rack labels its heroes WAR OF
LIGHT in text; covers carry no set label; no Corps colour on cards; the 12 heroes have no art or emotes yet; the card
 leaving the Line-Up as it moves on has no beat of its own (the log says it; the refill brings the new one in).

## Open

- Design's round (`docs/briefs/wl-design.md`); the pictures picked and made into webp; the heroes' art.
- Play it on phones; the balance by play, not just by count.
