# DC Deck-Building Game: Blackest Night (our own expansion)

An expansion for the base set (`docs/games/dc.md`), our own design, standalone: 50 main-deck cards shuffled into the
base set's, 4 Super-Villains, 4 heroes for a hero draft. It's a **graveyard** set: the discard pile is a second hand,
and destroyed cards are kept. It is the first of four planned expansions (Task Force X, Legion of Doom, Apokolips: one
archetype each), which the host adds in the lobby; each is standalone for now. Decisions: #264 (the first version),
#265 (this redesign), #266 (design's screens).

**State (2026-11-05):** redesigned with the user over one session (the pitch page is the artifact "Blackest Night"),
replacing the first version (#264, built and pushed the same day: Madness, Cycling, Flashback, Morbid, Firestorm and
Hawkman, 46 cards). **Built:** every card, back, hero and Super-Villain in the engine (`src/data/dcBnCards.ts`,
`src/utils/dc/bn.ts`, tested), all 59 pictures (picked by the user), and **design's screens and motion** (2026-11-06,
the handoff `design_handoff_blackest_night`, SPEC.md + CLAUDE_CODE_PROMPT.md, all 12 steps; see Screens below).
Threshold's line (7) and the lack of a deck floor are to be tuned in play.

## As built

- **Cards:** `src/data/dcBnCards.ts`: `BN_MAIN_DECK` (46, 50 copies), `BN_BACKS` (the five Black Lantern sides,
  `blFront`; a front names its back in `blBack`), `BN_SUPER_VILLAINS`, `BN_HEROES` (`bnAtom`, `bnHawkman`, `bnStarSapphire`,
  `bnBlackRacer`). No name repeats a card or hero of the base set or Justice League Dark, the sets it is played with (#267; the Rework, a game of its own, still shares many). Rise is the `rise` flag.
- **The Crypt:** `crypt` on each player in a Blackest Night game (`normalizeDc` keeps it; `ownedCards` counts it, so
  it scores). `destroy()` in `core.ts` asks the set's `buried` hook where a destroyed card goes (`bnBuried`: the
  owner's Crypt, a Weakness to its stack, a Black Lantern front renamed to its back, `<backId>#<n>`, into the hand,
  logged `rebirth`); the Line-Up's and the main deck's cards still go to `st.destroyed`.
- **Engine:** `src/utils/dc/bn.ts`. Surveil is a two-step choice (into the pile; then the order of the rest, first
  picked on top) that carries on at the card's next step with `binned`. Rise is an ability (`rise:<inst>`) asking
  for the card to discard, then the card is played from the pile and destroyed when its effect is done (`_bn/destroy`;
  Restless Spirit's goes to the bottom, `_bn/bottom`). Grave Chill and White Lantern Ring hand their defenders here from
  base.ts's defences (`_bn/defend`). The turn's memory (`turn.mem`): `pile`, `mera` (Star Sapphire), `deadman` (The Black Racer), `pit`, `coast`, `seen` (a Surveil looked at the deck: no undo back past it).
- **Tests:** `src/utils/dc/bn.test.ts` (the counts, the deal, the Crypt and its save, the backs, Rise, Surveil,
  Threshold, the discard cards, the heroes, Crypt plays, a Defense, 60 random games checking no card is lost or
  copied). **Motion lab** (`/#/dc-lab?s=<id>`, `&shot` hides the panel): 40 the draft, 41 Rise and the owner's
  Black Lantern flip, 42 Surveil then Threshold, 43 the Crypt, 44–46 the lobby (host, JLD, guest), 47–49 the hand's
  pile rail (off, on, Sector 666), 50 Surveil's screen, 51–52 the Crypt picker, 53 the end, 54 a flip on someone
  else's turn. **Cards lab:** `/#/bn-cards` (colours, marks, every size, both Black Lantern sides).

## Screens (design's handoff, 2026-11-06)

- **Parts:** `tokens.ts` (`lantern`, `lanternLight`, `lanternDeep`), `bnMarks.tsx` (Rise, Surveil, Crypt, two sides,
  the ring, When discarded, the discard pile), keyword tags in card text (`keywordTags` in `CardFace.tsx`: RISE,
  THRESHOLD, gold ✓ THRESHOLD only in your own hand while on, WHEN DISCARDED, Surveil in words), reminders on full
  covers, Black Lantern sides at every size with a side switch in the card view.
- **Lobby** (`DcLobbyScreen.tsx`): BASE GAME | JUSTICE LEAGUE DARK; expansions add to the base game on a shelf;
  HERO DRAFT and OPEN ROOM switches (no HERO DRAFT with JLD, the user's call); seats tagged HOST, VIA OPEN ROOMS,
  AWAY (`viaList` is set on a player who joined from the list). Adding Blackest Night turns the draft on; it can be
  turned off (heroes then dealt, the expansion's four among them).
- **Draft** (`DraftView`): players + 1 heroes (random from the base set's seven and every added expansion's), pick
  panels, one big cover, the rack; the last hero goes back in the box; then Heroes dealt with YOU PLAY nTH.
- **Game** (`BnViews.tsx`): the pile rail under the hand (the discard gauge: pips against the line, THRESHOLD ON in
  gold, RISE N; the Crypt count), the discard pile sheet (Rise cards first, RISE on each), paying for Rise, Surveil
  (a numbered row and the discard tray), the Crypt picker (headstones), the Black Lantern takeover (owner) and band
  (everyone else, `BnFlips` in `DcGameScreen`), the Crypt tab in Your cards and the player sheet, Crypt counts on
  the seats, and the end's DECK / CRYPT / WEAK / VILL. / VP columns.
- **After the user tried it** (#267): READ on Surveil's and the Crypt picker's cards, ← Look at the table on both, ↶ Undo
  on the Crypt picker and any choice your own card asks on your turn (never after Surveil); the Crypt picker's cards
  fill each stone in rows (no fan); the flip stays until TO YOUR HAND (design had it close itself); the side switch
  names the front alone.
- **Rise, Surveil, Crypts** (#269): Rise plays out pile → over the hand → table → Crypt (a choice it asks waits for
  it), leaving a dashed place on the table; Surveil's move into the pile flies the big card shrinking; the Crypt picker
  stacks its stones one to a row (the yard scrolls) when side by side would make cards under 92 px.
- **Motion** (SPEC §5): `bnMotion.ts` (FLIP and Web Animations on `translate`/`scale`, reduced motion a 150 ms fade),
  `dc-flood`, `dc-ebb`, `dc-beam` in `motion-dc.css`; beats for To the Crypt, Rise, When discarded, a Crypt card
  dropping back (`cryptReturn`, from `cryptOf`); the gauge, hand tags, Surveil, Crypt picker and draft animate in
  their own views.

## The shape: four roles

Every card does one of the four things a graveyard deck needs (many touch two):

| Role | Cards | How |
| --- | --- | --- |
| Fill the graveyard | 10, and Coast City | Surveil, putting your top cards in the pile, discarding, an Attack that steals a discard |
| Come back from it | 12, and The Lazarus Pit | Rise, taking cards back to hand, playing from your pile or any Crypt |
| Benefit from it | 10, and Sector 666 | Threshold, and counts of your pile, your Rise cards or your Crypt |
| Want to be there | 11 | Black Lantern backs, "when you discard this", two Defenses, ways to destroy on purpose |

## Two table rules (only in games with Blackest Night)

- **The Crypt.** A card a player owns that's destroyed goes face up in front of them, their Crypt, and **still counts
  for their VP**. A destroyed Weakness goes back to the Weakness stack (its −1 goes with it). Cards nobody owns (from
  the Line-Up or the main deck) go to the shared destroyed pile, as in the base set. Some cards play from **any**
  player's Crypt. No deck floor for now (the user will see in play).
- **Black Lantern backs.** Five Hero cards have a second side, a Villain. When the front is destroyed it flips to the
  Black Lantern side and goes into its owner's hand, not the Crypt. When the Black Lantern side is destroyed it goes
  to the Crypt as normal. It is a kind of card, not a keyword.

## Keywords

| Keyword | Rule |
| --- | --- |
| **Surveil N** | Look at the top N cards of your deck. Put any of them into your discard pile and the rest back on top in any order. |
| **Threshold —** | If your discard pile has 7 or more cards, the card also does this (Sector 666: 5, for its owner). |
| **Rise** | On your turn, you may discard a card from your hand to play this from your discard pile. Then destroy it. |

Rulings:

- **Threshold** is checked when that line of the card resolves, so cards put in the pile earlier in the same card
  count. Cards played this turn are not in the pile (they go there at the end of the turn).
- **Rise** is a choice on your turn, like playing a card: pick the Rise card in your discard pile, then the card to
  discard from your hand. The discard is a discard from your hand ("when you discard this" goes off). The risen card is
  destroyed once its effect is done: to your Crypt, or flipped if it's a Black Lantern front. A card played from the
  pile counts as played (Batman, Green Lantern, the Locations).
- **"Play from your discard pile"** (Hawkman, The Black Racer, The Lazarus Pit) counts Rise, Phantom Stranger, Restless Spirit,
  Necromancy, Black Hand; not cards played from a Crypt.
- **"When you discard this from your hand"** goes off on any turn, from any discard from the hand (a card's choice, an
  Attack, a First Appearance, paying for Rise). Power made on a foe's turn is lost. The end of a turn putting a hand
  away is not a discard.
- **Playing from a Crypt** (Kid Eternity, Book of the Black, Nekron): the card is played, then goes back to that Crypt.
  Its owner keeps its VP.

## The draft

With the expansion the heroes are drafted by default: players + 1 drawn at random from the base set's seven and the
four below, face up, one pick each in turn; the one left goes back in the box; **the first to pick plays last**. The
Flash keeps his extra card but doesn't go first. HERO DRAFT is a lobby switch for the base game, with or without
expansions.

| Hero | Role | Ability |
| --- | --- | --- |
| The Atom | Fill | +1 Power for each card you put into your discard pile by surveilling during your turn. |
| Hawkman | Come back | +1 Power for each card you play from your discard pile during your turn. |
| Star Sapphire | Benefit | The first time you play a card during each of your turns while your discard pile has 7 or more cards, +2 Power. |
| The Black Racer | Want to be there | The first time a card you own is destroyed during each of your turns, draw a card. |

## Super-Villains

All four go under Ra's al Ghul with three of the base set's (eight in all). Black Lantern Max Lord keeps his VP when he
rises (the Crypt rule).

| Super-Villain | Cost | VP | Text | First Appearance |
| --- | --- | --- | --- | --- |
| Black Hand | 9 | 5 | +2 Power. You may play a card from your discard pile. Then destroy it. | Each player puts the top three cards of their deck into their discard pile. |
| Scar | 10 | 5 | Surveil 4. +1 Power for each card you put into your discard pile this way. Threshold — +2 more Power. | Each player destroys a card in their hand. |
| Black Lantern Max Lord | 11 | 6 | +4 Power. Rise. | Each player discards two cards. |
| Nekron | 12 | 6 | Play up to two non-Location cards from any players' Crypts. Then return them. | Each player destroys the card with the highest cost in their hand. |

## The cards

50 copies of 46 cards (Resurrection Man, Black Lantern Ring, Vandal Savage and Black Power Battery have two). The
full list with text is in `docs/briefs/dc-blackest-night.md` until the data file (`src/data/dcBnCards.ts`) is rebuilt;
then that file is the source. By type: 17 Heroes (5 with Black Lantern backs), 11 Villains, 9 Super Powers, 10
Equipment, 3 Locations. Costs 2–7, VP 1 (2 from cost 6).

## Decided (2026-11-05)

- One archetype per expansion, one main mechanic, 50 cards, many different cards and few copies of each (the user).
- Keywords: Rise, Surveil, Threshold (the user's pick from a longer list); Black Lantern backs for "want to be there".
- Destroyed cards keep their VP (the Crypt; the user's idea); Weaknesses go back to their stack.
- No deck floor; Threshold at 7; both to be tested in play.
- Attacks put pressure on without fighting the theme.
- Destroyed Line-Up cards stay in the shared destroyed pile.
- Draft heroes may be villains (for the later expansions).
- Art: all new, in the base set's style; the user decides from versions side by side.
- Order of work: design and art first, the engine meanwhile; then Task Force X, Legion of Doom, Apokolips.
