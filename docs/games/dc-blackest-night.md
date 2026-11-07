# DC Deck-Building Game: Blackest Night (our own expansion)

An expansion for the base set (`docs/games/dc.md`), our own design, standalone: 50 main-deck cards shuffled into the
base set's, 4 Super-Villains, 4 heroes for a hero draft. It's a **graveyard** set: the discard pile is a second hand,
and destroyed cards are kept. It is the first of four planned expansions (Task Force X, Legion of Doom, Apokolips: one
archetype each), which the host adds in the lobby; each is standalone for now. Decisions: #264 (the first version),
#265 (this redesign), #266 (design's screens), #267 (after the user tried it), #269 (Rise step by step), #270 (the base set, revised, and PRINTED), #272 (Nightwing and Black Canary), #273 (The Flash, Green Lantern and the speed lane), #276 (Rise to the deck or the Crypt, and five cards and heroes).

**State (2026-11-05):** redesigned with the user over one session (the pitch page is the artifact "Blackest Night"),
replacing the first version (#264, built and pushed the same day: Madness, Cycling, Flashback, Morbid, Firestorm and
Hawkman, 46 cards). **Built:** every card, back, hero and Super-Villain in the engine (`src/data/dcBnCards.ts`,
`src/utils/dc/bn.ts`, tested), all 59 pictures (picked by the user), and **design's screens and motion** (2026-11-06,
the handoff `design_handoff_blackest_night`, SPEC.md + CLAUDE_CODE_PROMPT.md, all 12 steps; see Screens below).
Threshold's line (7) and the lack of a deck floor are to be tuned in play. **2026-11-06:** half the base set revised
for Blackest Night games, with its own REVISED mark (#270, below); The Flash and Green Lantern revised with a speed lane (#273). **2026-11-07:** patch #276 (below): Rise ends in the Crypt or the bottom of the deck, your pick; Gentleman Ghost, Resurrection, Hawkman and The Black Racer buffed; Cyborg nerfed (revised only).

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
  else's turn, 55–58 the revised base set and its two heroes, 59 the draft with The Flash and Green Lantern revised, 60 The
  Flash, 61 Green Lantern, 63 patch #276 (Gentleman Ghost to the deck, Vandal Savage to the Crypt, Resurrection), 64 Cyborg revised. **Cards lab:** `/#/bn-cards` (colours, marks, every size, both Black Lantern sides).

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
- **The base set, revised** (#270): half the base set plays differently, and two heroes join (#272); below.

## The base set, revised (#270, 2026-11-06)

Only in Blackest Night games, unless the host picks PRINTED; the base game, its tutorial and Justice League Dark play every card as printed. The
user's aims: a card that fits your hero's lane should beat the most expensive card, the set should hang together
within itself (and meet the graveyard a little), and no attack lets its target choose what to throw away.

- **REVISED or PRINTED:** with Blackest Night added, the lobby's entry for it has BASE SET CARDS · REVISED | PRINTED
  (the host's; REVISED by default; drawn without a design round at the user's ask). PRINTED (`bnPrinted`) plays the
  base set as printed with the expansion; Blackest Night's own cards (their random discards too) are the same either
  way. `revisedIn(st)` is the one check.
- **Where:** the text in `src/data/dcBnRevised.ts` (`BN_REVISED`), the effects in `src/utils/dc/bnRevised.ts`
  (`revisedStep`, asked before the printed card; `revisedPlayed` for the Locations; `revisedPrice` for Lasso of Truth),
  tests in `bnRevised.test.ts`. Faces read the revision while `setRevisedView` is on (DcGameScreen and DcEndScreen set
  it from `revisedIn`; the cards lab at `/#/bn-cards` shows all of them). **The full set list** at `/#/bn-set` (linked from
  the changes lab, #271) lists every card a Blackest Night game plays, by type, each marked REVISED, NEW or AS PRINTED,
  with a revised card's printed text under its new one; it reads the data files, so it stays true by itself.
- **The mark (the user asked us to make it, no design round):** a lantern-violet corner folded down at the top right of
  the text on tiles, rows and minis; a tilted REVISED sticker in Bangers across the foot of a full cover's picture;
  REVISED | PRINTED under a revised card read in full (the side switch's look). Blackest Night's own cards never carry
  it.
- **Ruling:** "already played … this turn" counts the cards played before this one resolves.
- **Discards:** any attack or First Appearance whose target chose the card discards at random instead (Bane, Darkseid,
  Sinestro; and the expansion's Hector Hammond, Black Lantern Martian Manhunter, Count Vertigo, Black Lantern Max Lord).
  Black Manta's choice ("destroy it, or discard your hand") is gone: a graveyard player always discarded. Black
  Lantern Corps keeps its choice (the attacker takes one). Random, top-of-deck and forced discards stay.
- **As printed, on purpose:** Nth Metal and Batmobile (the user's call), the starters, the cards that already reward a
  lane, and the destroy cards (the Crypt makes them thin a deck without losing VP).

| Lane | Card | Revised |
| --- | --- | --- |
| Heroes | Catwoman (2) | +2 Power. If you've already played another Hero this turn, +1 more. |
| Heroes | Blue Beetle (6) | +3 Power. If you've already played another Hero this turn, draw a card. Defense as printed. |
| Heroes | J'onn J'onnz (6) | +1 Power. If you've already played two other Heroes this turn, play the top Super-Villain, then return it. (The nerf.) |
| Heroes | The Bat-Signal (5) | +2 Power (was +1). A Hero from your discard pile into your hand. |
| Heroes | The Watchtower | First Hero each turn: draw a card. **The third: +2 Power.** |
| Villains | Cheetah (2) | Gain a card costing 3 or less, or a Villain costing 5 or less, from the Line-Up (was any card costing 4 or less). |
| Villains | Harley Quinn (2) | +1 Power, +2 more after another Villain. Attack as printed. |
| Villains | Gorilla Grodd (5) | +2 Power, +1 for each other Villain already played (up to +3). |
| Villains | Doomsday (6) | +3 Power. **Rise.** |
| Villains | Lasso of Truth (2) | +1 Power. Villains in the Line-Up cost you 1 less this turn. Defense as printed. |
| Villains | Arkham Asylum | First Villain: draw. **The third: +2 Power.** |
| Super Powers | Supergirl (4) | +1 Power. A Kick into your hand. |
| Super Powers | Super Strength (7) | +3 Power. +3 more after another Super Power (a Kick counts). |
| Super Powers | Heat Vision (6) | +3 Power, +2 more after two other different Super Powers. Destroy as printed. |
| Super Powers | Fortress of Solitude | First Super Power: draw. **The third: +2 Power.** |
| Equipment | The Cape and Cowl (4) | +2 Power. Draw a card after another Equipment. Defense as printed. |
| Equipment | The Batcave | First Equipment: draw. **The third: +2 Power.** |
| Many cards | Power Ring (3) | +2 Power, +2 more after two other cards with different names costing 1 or more (Green Lantern's three). |
| Many cards | The Fastest Man Alive (5) | Draw two cards; a third after three other cards. |
| Speed (#273) | Kid Flash (2) | Draw a card. **+1 Power after two other cards.** |
| Speed (#273) | Super Speed (3) | Draw a card, **+1 Power**. Defense as printed. |
| Many cards | Titans Tower | First card costing 2 or 3: draw. **The third: +2 Power.** |
| Top of deck | Zatanna Zatara (4) | +2 Power (was +1). Up to two cards from your pile on **top** of your deck (was the bottom). |
| Top of deck | X-Ray Vision (3) | You **and** each foe reveal the top card; play one, it goes back on its owner's deck. |
| Locations | Poison Ivy (3) | +1 Power, +2 more if you control a Location. Attack as printed. |
| Graveyard | Mera (3) | Empty pile +4; **Threshold +3**; otherwise +2. |
| Graveyard | Solomon Grundy (6) | +3 Power. **Threshold — +2 more.** Top of the deck when bought, as printed. |
| Discards | Bane (4) | +2 Power. Each foe discards **a random** card. |
| First Appearances | Darkseid · Sinestro · Black Manta | Two random cards unless a Villain is shown · a random card per Hero · the top card, if it costs 1+, is destroyed. |

## The Flash and Green Lantern, revised (#273, 2026-11-06)

The two base heroes the revision left behind (the user found them underpowered). They share a **speed lane**: cheap
cards that replace themselves (Kid Flash and Super Speed above, The Fastest Man Alive, Titans Tower). Only when the
base set is played revised; their faces read the new text then (`BN_REVISED_HERO_TEXT` in `dcBnRevised.ts`,
`heroText` in `view.ts`), and the set list marks them REVISED. `BN_PATCHES` lists what a patch changed, for the
changes lab's card list (`/#/bn-set?patch=273`). Super Powers were left as they are (the Kick stack keeps them common).

| Hero | Revised |
| --- | --- |
| The Flash | **+1 Power for each card you play during your turn that tells you to draw.** The first time a card tells you to draw each turn, draw an additional card (as printed). Goes first when heroes are dealt. |
| Green Lantern | Three or more cards with different names costing 1 or more: +3 Power, **and +1 more for each such card beyond the third.** |

Rulings: a card counts for The Flash once a turn, and only when it does draw (a Threshold draw below the line doesn't);
a Location's draw, a Defense's and the end of the turn's don't count. Green Lantern's +1 comes as each new name is
played; a name already played adds nothing.

## Patch #276 (2026-11-07, after play)

The user's list after playing: Cyborg too strong, Gentleman Ghost useless, Hawkman and The Black Racer weak,
Resurrection fighting its own lane (it counted Rise cards in the pile, which rising empties), and Rise cards feeling
spent after one use. `BN_PATCHES[276]`; the set list at `/#/bn-set?patch=276`. Blackest Night's own cards change in
REVISED and PRINTED games alike; Cyborg only revised.

| Card or hero | Now | Was |
| --- | --- | --- |
| Rise (the keyword) | ... then destroy it, **or put it on the bottom of your deck** | then destroy it |
| Gentleman Ghost (2) | +2 Power. Rise. **Needs no discard to rise.** | +1 Power. Rise. |
| Resurrection (5) | +2 Power. You may play a card with Rise **from your Crypt**, then return it there. | +1 for each Rise card in your pile (up to +4) |
| Hawkman | +1 for each card played from your pile; **the first each turn draws** | +1 each |
| The Black Racer | **+1 for each card you own destroyed on your turn**; the first draws | the first draws |
| Cyborg (revised only) | Super Power: +1. **A Super Power and an Equipment** both played: draw a card. | an Equipment: draw |

Rulings: Resurrection's picker shows only your own Crypt (`bnResurrection` in the Crypt picker); a card played from a
Crypt doesn't count for Hawkman. Cyborg's card comes when the second lane is played, either order.

## Keywords

| Keyword | Rule |
| --- | --- |
| **Surveil N** | Look at the top N cards of your deck. Put any of them into your discard pile and the rest back on top in any order. |
| **Threshold —** | If your discard pile has 7 or more cards, the card also does this (Sector 666: 5, for its owner). |
| **Rise** | On your turn, you may discard a card from your hand to play this from your discard pile. Then destroy it, or put it on the bottom of your deck (#276). |

Rulings:

- **Threshold** is checked when that line of the card resolves, so cards put in the pile earlier in the same card
  count. Cards played this turn are not in the pile (they go there at the end of the turn).
- **Rise** is a choice on your turn, like playing a card: pick the Rise card in your discard pile, then the card to
  discard from your hand. The discard is a discard from your hand ("when you discard this" goes off). The risen card is
  destroyed once its effect is done, or goes to the bottom of your deck: its player picks (an option, after any
  choice its effect asks; #276). Destroyed, it goes to your Crypt, or flips if it's a Black Lantern front. Gentleman
  Ghost rises with no discard. A card played from the pile counts as played (Batman, Green Lantern, the Locations).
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

**Nightwing and Black Canary (#272, 2026-11-06)** join the heroes, dealt or drafted, only while the base set is played
revised (not PRINTED; `heroesIn` in `dcCards.ts`, the list `BN_REVISED_HEROES`): they are the two lanes no base hero
had, Heroes (Batman's ability, for Heroes) and Attacks. Their pictures are the Rework's Nightwing and Black Canary
(`artAliases.ts`) until design draws their own. A card with an Attack counts for Black Canary whether or not anyone
avoids it.

| Hero | Role | Ability |
| --- | --- | --- |
| The Atom | Fill | +1 Power for each card you put into your discard pile by surveilling during your turn. |
| Hawkman | Come back | +1 Power for each card you play from your discard pile during your turn. The first time you do each turn, draw a card (#276). |
| Star Sapphire | Benefit | The first time you play a card during each of your turns while your discard pile has 7 or more cards, +2 Power. |
| The Black Racer | Want to be there | +1 Power for each card you own that is destroyed during your turn. The first time one is each turn, draw a card (#276). |
| Nightwing | Heroes (revised only, #272) | +1 Power for each Hero you play during your turn. |
| Black Canary | Attacks (revised only, #272) | +2 Power for each card with an Attack you play during your turn. The first time you do each turn, draw a card. |

## Super-Villains

All four go under Ra's al Ghul with three of the base set's (eight in all). Black Lantern Max Lord keeps his VP when he
rises (the Crypt rule).

| Super-Villain | Cost | VP | Text | First Appearance |
| --- | --- | --- | --- | --- |
| Black Hand | 9 | 5 | +2 Power. You may play a card from your discard pile. Then destroy it. | Each player puts the top three cards of their deck into their discard pile. |
| Scar | 10 | 5 | Surveil 4. +1 Power for each card you put into your discard pile this way. Threshold — +2 more Power. | Each player destroys a card in their hand. |
| Black Lantern Max Lord | 11 | 6 | +4 Power. Rise. | Each player discards two random cards. |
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
