# DC Deck-Building: War of Light

Our own set for the DC Deck-Building Game (#280): the Lantern Corps at war. It is a set of its own, played on the base
set's rules (`docs/games/dc.md`) in place of the base set's main deck. In the lobby's setup sheet it is ticked under THE CARDS,
in the slot kept for Task Force X; it and Blackest Night grey each other out, and adding it turns the draft on (shown as
COMMANDER DRAFT, and WAR OF LIGHT on THE GAME card: W9, #287). Its full card list, with the colours, keywords, balance, saturation and commanders, is the artifact
https://claude.ai/artifact/3sARj9cqDHgmgw53kNXPvG (built by `node tools/wol/build.mjs`, republished with each change).

**Lantern Ages** (#576, `docs/games/wol-ages.md`) is a mode of this set: the cards drafted from three Ages' structures,
7 Wonders Duel style, in place of the Line-Up (LANTERN AGES under WAR OF LIGHT in the setup sheet).

**Lantern Forge** (#595, `docs/games/dc-war-of-light-forge.md`) is a mode of this set as an engine builder: `st.wlPool = 'forge'`, a
Battery zone where charged cards keep going off (LANTERN FORGE · PROTOTYPE under WAR OF LIGHT in the setup sheet).

**Saltroad** (#577, #578, `docs/games/dc-saltroad.md`) is a world of our own on this engine: `st.wol` with
`st.wlPool = 'saltroad'` swaps in its cards, Masters and words (SALTROAD · PROTOTYPE in the setup sheet).

## The whole-set rework, built (#310, 2026-11-11)

The artifact's Rework tab (`tools/wol/rework.mjs`, kept as the record of the proposal) is the game now, with the
verdicts the user left on its Yellow, Black and Red cards and its commanders. White, Blue and Violet were not reviewed
and are built as proposed. The sections below ("The set", "The colours", "Keywords", "Commanders") describe it.

- **Cut:** Fallen and Reborn, and every card worth 1 VP for each card with a keyword (the review: "I just don't like vp
  cards in general"). Karu-Sil, Rankorr, Captain Boomerang and Sapphire Crystal left; Blue Beetle (Yellow), Ice (Red),
  Jade (Blue) and The Life Equation (White) came in; Hawkgirl is Violet; Aquaman Reborn is Aquaman.
- **From the review** (each a number tuned or an effect swapped, never one added): Yellow Impulse surveils 2 (it was a
  worse Fear Lantern); Slushh is +2 and a discard for +1 more (it was Scarecrow with Madness tacked on); Terror Wave's
  Attack is "discard a card or gain a Weakness, their choice" (`discardOrWeakness`: the ask for more creative Attacks);
  Parallax's Whisper costs 5 with +2 Power (draw two belongs on dearer cards); Gentleman Ghost surveils 2 instead of
  drawing and Resurrection Man draws two and discards two (a draw every turn from the pile was too much); Undying Will
  costs 3; The Blackest Night costs 7; Black Lantern Corps and Superboy give +3; Bleez costs 4 with +2 Power; Blood
  Pact is Devour 3; Laira costs 4 ("Bulletproof does this for 4"), and Entity's Grace, the same card in White, with
  her; Red Lantern Oath draws one; Hawkman costs 3, Black Hand 6, The Entity's Champion Resurrects 3.
- **#451 (2026-11-24):** Black Lantern Ring gives +1 Power, not +2 (bought, then played free from the pile, it was a free card); every Defense draws a card; Tide is renamed Mill (display only); the five Dredge + Tithe cards (Dark Summons, Death's Embrace, Skallox, Red and White Lantern Ring) gain +1 Power.
- **#454 (2026-11-25, uncommitted card pass):** Relic, Anti-Monitor, Superboy-Prime and the destroy ops discard instead of Crypt; Tithe numbers down; Devour capped at 4; every Central Battery +2 Power; many cards retuned. Read the cards in `dcWolCards.ts`, not this list.
- **Left for the user:** Martian Manhunter was marked Adjust with no note (unchanged); Black Lantern Ring, Book of
  Parallax, Bedovian and Psycho-Pirate were marked Leave with a worry (unchanged, to watch).
- **Screens, our own (no design round, the user's word):** the tags DEVOUR N (Fallen's mark), RESURRECT N, DREDGE N,
  TITHE N (gold ✓ when met on your hand) and EVOLVE N on a Black Lantern side's face; Resurrect asks in Blackest
  Night's Crypt yard (every Crypt, TAKE NOTHING); Devour and Dredge ask on Round A's choice screen; the flip says TO
  YOUR DISCARD PILE; your Crypt tab says what its cards cost in all.

## After the first playtest (#302, 2026-11-08)

The set's artifact (https://claude.ai/artifact/3sARj9cqDHgmgw53kNXPvG, built by tools/wol/build.mjs) shows each card's picture (the app's art, published beside it as art/<file>.webp) and takes a verdict on every card and commander: Buff, Leave or Nerf, a note and a suggested change, kept in the artifact's database (collection `verdicts`, a document a card id), which Claude reads back.
The Card tiers tab (#570) ranks every main-deck card S to F by what the Champion buys and how its owners do, for War of Light and the base set; rebuild the rows with `npx tsx tools/ml/card-tiers.ts 250 src/data/<wol|base>Tiers.json <wol|base>` after a new Champion ships.

The two oldest Line-Up cards go to the bottom of the main deck at the end of every turn, whatever was bought (one card until #308; at first only when nothing left, and expensive cards sat there all game). No more than two cards of one colour in the Line-Up (#308). No NEW tag. A knock-out adds +1 to calling that commander again (`KO_TAX`, was +2). Destroying a card of yours and bringing one back from your Crypt (or playing one from a Crypt) are "may" unless a card's destroy is an exact cost: the card text is rewritten to say so (`mayText` in dcWolCards.ts). Tapping a player shows their Delirium (the types in their pile and Crypt together), not Threshold.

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

- **Main deck:** 177 cards, 154 designs (`WL_MAIN_DECK`): the six colours, about 30 each, each colour's keyword on
  about 15 copies (a test holds it between 13 and 17). No general cards (#307). New designs are single cards.
- **Commanders:** the twelve heroes, two for each main colour, drafted (players + 1 on the rack) or dealt. See below.
- **Super-Villains:** ten. Nekron starts face up on top; seven of the other nine are shuffled under him
  (`WL_SV_IN_GAME`, 8 a game). Each First Appearance hits every player. Beating one is a choice, and the leader pays
  more for the next (#468, below).
- **Victory Points** (`WL_VP`, #308, Wes's idea from the playtest): in the Kicks' place, sixty, 3 Power each, as many as
  you like. Bought, one goes in front of the player (`DcPlayer.wlVp`, `wolGained`), never into the deck, and is worth
  1 VP at the end (its own line in the final count, "Victory Points"). The Lantern Charge is gone. Since #353 they show:
  a gold ★ count badge on every seat's disc (`Seat.vp`, `VpCount` in `PlayerStrip.tsx`; yours always, a foe's when above
  0), a VP tab in YOUR CARDS with a caption, vector art for the card (`wlVp` in `art.ts`: gold medal, star, red ribbon),
  and the end screen shows "★ N VP bought" on each row and a VP cards tab in their cards. Lab scenarios `wl-vp` and
  `wl-vp-end` (`dcLabScenarios.ts`). A Black Lantern flip goes through ScreenFx (fades out), waits for shown cards, and
  the news waits for it (`BnFlips` `wait`/`onUp`, `behind` on `TableShown`). Since #355 the news, NOT A SCRATCH!,
  shown cards and the knock sheet cover the whole phone, and Dredge's log entries carry `source` so the news says
  YOU DREDGED! rather than a hit by your own card. Since #356 Volthoom's hit is news (`taxHit` in `view.ts`; `untouchedBy` says 'touched' for it).
- **Black Lantern cards (#310):** three in each colour, eighteen in all (`WL_BACKS`, the sides; a front names its
  side in `blBack`). They start on their front. A front destroyed flips to its Black Lantern side, which goes into its
  owner's **discard pile** with its first **Evolve** counter (Evolve 1, #349). The Black Lantern side destroyed goes
  into the Crypt with one more (`st.wlEvolve`, by instance, up to 5: #351, #352). Resurrect brings it back still Black Lantern, with its counters; its text
  reads them ("+1 Power for each Evolve"). Every Black Lantern side is stronger than its front once flipped (#351).
- **The Crypt:** each player's destroyed cards stay theirs, face up, and score. A Weakness destroyed goes back to its
  stack. Cards destroyed from the Line-Up or the main deck go to the destroyed pile.
- **The line-up moves on (#281, #308):** at the end of every turn, whatever was bought, the two cards that have been
  there longest go to the bottom of the main deck before the refill (`wolSweep`, `WL_SWEEP`). Not when the main deck is
  empty. `st.wlOrder` keeps the Line-Up oldest first.
- **Two of a colour at most (#308):** every refill (`refillLineUp` calls `wolNextIn`) takes the first main-deck card
  whose colour isn't in the Line-Up twice already; the cards passed over go to the bottom. If every card left would
  break it, the top card comes in anyway.

## Super-Villain costs and VP (#529, 2026-12-01)

All ten cost 4 more and give 1 more VP (printed cost / VP): Nekron 12/5, Agent Orange 13/5, The Butcher 14/6, Relic 22/6, Atrocitus 14/6, Parallax 15/7, Krona 15/7, Superboy-Prime 15/7, Volthoom 16/7, Anti-Monitor 17/8 (his price is his health left). Atrocitus's First Appearance now gives each player two Weaknesses (was: destroy a random card in hand). Helper what's-new is version 10 (tips `wol-parallax`, new `wol-orange`). The bots and the ML nets were trained on the old rules.

## Trophy or weapon, and the leader pays more (#468, 2026-11-27)

The user's ruling ("trophy or weapon with weapon giving only 1vp and relative surcharge"). Super-Villains were the
score and the engine at once (a 4 to 6 VP card dropped into your deck); now beating one is a choice.

- **The choice** (`wolDefeated`, `spoils` step in `wolStep`, `wol.ts`; `base.ts`'s `defeated` hands over when `st.wol`).
  Beat one: it waits among your trophies while you choose. **Trophy:** stays in front of you (`DcPlayer.wlTrophies`),
  its full printed VP, never in your deck or any zone a card reads, so nothing can touch it. **Weapon:** into your
  discard pile, a card you play as before, worth only `WL_WEAPON_VP` = 1 VP wherever it ends up (`st.wlWeapons`, read by
  `vpOf(cards, weapons)` / `vpIn(st, cards)`; a foe who steals it or a Crypt that holds it still counts 1). A weapon keeps
  its printed cost, so it counts for Tithe and Devour (reviewer's note: strong fodder to destroy, being worth 1 VP).
  The **last** Super-Villain asks nothing and is a trophy (the game ends that turn's refill, so a weapon could never be
  drawn). Undo works while the question is open, never after the choice (`spoils` is a log kind in `SEEN`).
- **The relative surcharge** (`wolSvExtra`, `WL_SV_SURCHARGE` = 1): a Super-Villain costs +1 Power for each one you
  have beaten beyond whoever has beaten the fewest (`DcPlayer.wlBeat`; trophy or weapon both count; a voted-out seat does
  not hold the minimum down). The rack tile shows a gold +N under the price; the full card says why.
- **Ties on VP** go to whoever beat more Super-Villains (`scoresOf` reads `wlBeat`, so a stolen or destroyed weapon doesn't
  move it).
- **Screens:** the question waits for the defeat motion and shows the card with the question under it (`showAsk` on
  `ChoiceView`; options TROPHY · N VP and WEAPON · 1 VP). The tile line reads "Trophy N VP · M more". A Trophies tab in
  Your cards once you have beaten one. A player's sheet lists their beaten count with a gold button for each trophy. The end
  screen gives each row a line of its own ("2 trophies · 1 weapon"), Trophies and Weapons tabs, and count groups in the
  final count. Watchers see the surcharged price and weapons at 1 VP (`svCost`, `svExtra`, `weapons` on the spectator
  board); they don't see trophies. Helper tips and "what's new" are version 3.
- **Bots** choose in `spoilsAnswer` (`bots/answers.ts`), three params, untuned defaults: `weaponLate` 2 (this few
  Super-Villains left or fewer: always a trophy), `weaponPace` 0.35, `weaponEdge` 1. The sim reports have a "Super-Villains:
  trophy or weapon" section; a patch can set `svSurcharge` and `weaponVp`. The WoL workbook (`tools/wol`) has the patch note.
- **Lab:** situations 102 to 107 on `/#/dc-lab/wol` (`wl-surcharge`, `wl-spoils`, `wl-trophies`, `wl-spoils-news`,
  `wl-last-villain`, `wl-spoils-end`). Tests: `src/utils/dc/wolSpoils.test.ts`.
- **Open (the user, 2026-11-27):** "oaths we'll talk about a bit more later". Oaths are a discussion only; nothing is
  decided. The passives asked for at the same time are built (below).

### Super-Villain passives (decisions 470 to 473, 2026-11-27)

All ten Super-Villains have one, and each card's text says it ("While on top: ..."). The numbers are as the user gave
them: no sim tuning yet. The bots will be rebuilt later (user ruling), so they know little about the passives. The
balance read below is from before them.

While a Super-Villain is the face-up top one (`st.wol && st.svFaceUp && st.superVillains[0]`) his passive is active. It
ends the moment he is beaten (before the trophy-or-weapon question) and the next one's starts when he is turned over at the
refill, so nothing is active in between. Nekron is face up from setup. The registry is
`src/utils/dc/wolPassives.ts`: one entry per villain with generic hooks (`svBase`, `abilities`, `activate`, `onTurnEnd`,
`claimSwept`, `onLeave`, `step`) that core and base call without naming anyone; ability keys start `pv:`, steps are `_wl` steps
named `pv:...` carrying `data.pv`. Numbers are `WL_PASSIVE_RULES`, merged into `WL_RULES` (a sim patch can change them).
Built: **The Butcher, Feed the Beast** (once a turn, destroy a card in your hand for +3 Power; he costs +1 each time anyone does,
`st.wlFed`), **Atrocitus, Blood Plague** (playing a Weakness is the whole of it, #489: +2 Power and it goes to the discard pile of the
player on your left, skipping voted-out seats; a foe's pile changed, so it can't be undone. No button: the hook is
`resolve`, asked when a played card resolves; the Weakness in your hand is footed +2 → NAME and its full view says who
gets it), **Superboy-Prime, Tantrum**
(end a turn having made more than 10 Power, spent included: destroy the dearest card you bought or gained that turn still in
your discard pile; never a Victory Point or a Super-Villain; ties the first), **Agent Orange, The Hoard** (#529: his First Appearance steals a random card from each player's hand and puts it under him, `st.wlHoard`, owners in parallel `st.wlHoardFrom` since Firebase keys can't hold '#'; while he is on top the Line-Up has 4 cards, the 5th slot isn't refilled, rule `hoardLineUp`; swept cards no longer go under him and there is no hoard surcharge; whoever beats him chooses 2 of the cards under him, all if 2 or fewer, asked after the spoils question; the rest go back to their owners' discard piles, to the bottom of the main deck if the owner was voted out; #599: his on-top panel lists the cards under him and whose each was, `aoHoardRows`), **The
Anti-Monitor, Raid Boss** (#529: 11 health for each player still in the game, 33 at 3, 44 at 4, rule `amHealthPer`, was a flat 30; his price is 30 less the Power struck into him, plus the surcharge, never below 0; the
`pv:strike` ability spends 1, 2, 3, 5, 8 or "all" of your Power, never the last point of health; damage stays in
`st.wlDamage`; beaten: every OTHER player tied for the most damage among the others gets 4 VP in `wlPassVp`, added in
`scoresOf`). Nekron, Parallax and Krona are slice 2 (below). Relic and Volthoom are slice 3 (below). Watchers see `passive` and seat `passVp` on the board.
Bots: `legalMoves` offers a passive ability only when worth it (Butcher with a Weakness or a starter in hand,
Anti-Monitor with a played-out hand that can buy nothing else, always "all"). Tests: `wolPassives.test.ts`.

#### Slice 2 (decision 471): Nekron, Parallax, Krona

New generic hooks: `buysCrypt`, `onTurnStart`, `onPlay`, `chips` (the tile's small chips). Numbers: `graveVp`, `kronaClock`.
- **Nekron, The Open Graves**: any player may buy any card out of any Crypt (own or a foe's) at its printed cost into their own
  discard pile (`DcBuy {from:'crypt'; owner; inst}`, undoable like other buys, logged as a buy naming the Crypt). The foe whose
  Crypt it left gets 1 VP in `wlPassVp`; your own Crypt gives none. Evolve counters and weapon marks stay. Never a Super-Villain.
  The card is read in full from the Crypt tab (BUY FOR). Bots: crypt buys are legal moves, the Expert does not choose them.
- **Parallax, The Fear Tithe (#530, replaces Possession)**: every 5th Power (`parallaxEvery`) the turn's player makes is taken off them as it is made (`wolTithe`, run at the end of every `run()` and before the clean-up counts the turn), so it can't be spent first. It goes to the foe who made the least on their last turn (no turn yet counts 0; ties go to the first on the left), banked in `players[id].wlBank` and paid at the start of that player's next turn. Made = power + spent + tithe (`turn.wlTithe`) − bank paid (`turn.wlGot`): banked Power is never tithed again, and `wlLastPower` is what was made. Banner: TITHE → name, "1 in 5". (#529 sent a fifth at the end of the turn, which cost the maker nothing.) The old `wlRedirect` plumbing is left dormant; the next entry is the old Possession, kept for that code.
- *Old Parallax, Possession*: `st.wlLastPower[pid]` (Power made plus spent) is set at the clean-up. At the start of a turn the
  single highest last turn (a tie means nobody; at least 1) is possessed: `turn.wlRedirect` names the seat on their right and
  the first card they play sends its Power there, banked in `players[id].wlBank` and paid at the start of that player's next
  turn, even after Parallax is beaten. Only that card's own Power moves: what the cards it played made stays (each nested play's
  `after` op reports its total to its parent's, `after.nested`). A card making no Power spends the possession, and beating
  Parallax ends a possession not yet spent. Log note `possessed` / `siphon` / `bank`.
- **Krona, The Shared Clock**: `st.wlClock` counts every card played by anyone (plays only, not commander calls). The 24th
  resolves in full, then that player can play no more cards for the rest of the turn (`turn.wlLocked`, read by the base
  `canPlay` and by `wolAbilities`: no Undying plays and no ability that begins by playing a card); they can still buy, use their
  other abilities, cycle and end the turn themselves (nothing ends it for them). Beating Krona lifts the lock. The clock then
  restarts at 0. A turn with no card played resets it at the clean-up (anti-stall). The tile shows a CLOCK n/24 chip (red at
  23; it struck at 12 until #489), also on the watcher view and in the spectate `passive` entry. Log note `clock`.
Tests: `wolPassives.test.ts` (40 forced-passive games each, crypt buys included); lab scenarios `wl-pv-nekron`, `wl-pv-parallax`, `wl-pv-krona`.

#### Slice 3 (decision 472): Relic, Volthoom

New numbers: `relicOff` 2. New state: `st.wlDark` (colours, rebuilt in `normalizeDc` only when non-empty).
- **Relic, Draining the Spectrum**: his price base is his cost less `relicOff` for each DIFFERENT colour among the cards played this
  turn (`turn.playedIds`, so Undying, Crypt and replays count; the card colour is `wl.colour`, one per card, colourless cards
  such as base cards, Weaknesses and VP count none; `cardColours()` returns a list so a two-colour card would count both). It is
  applied as `svBase` (floor 0) BEFORE the surcharge and `svDiscount`. At each clean-up `st.wlDark` is replaced with the colours
  that player played (deleted when none) and the news reads "Colours go dark: X, Y" (log note `dark:x,y`); it is cleared when he is
  beaten and by a new game. Dark means: for the player now on turn, a card whose colour is in `wlDark` still gives its Power and
  every plain line, but its colour KEYWORDS are off. "Keyword" here is exactly: Madness (a discard no longer triggers it),
  Undying and Dredge (the card is not offered from the pile), the Devour and Resurrect ops (skipped), and the Mill, Delirium,
  Tithe and Evolve conditions (`holds()` is false). Each gate is one call to `wolDark(st, inst)` in wol.ts. Not gated: "per"
  counts (a Power scaled by Mill, Evolve or card types), Crypt play ops, Surveil, and the card text is not struck through.
  Ongoing cards and Locations in play are gated by their own colour the same way. The Dredge offer for the new hand at a player's own
  clean-up ignores dark (the colours just recorded are for the next player; the set that covered the ending turn is over). The tile shows a DARK · COLOURS chip (also on
  the watcher view, spectate `passive.dark`).
- **Volthoom, Stolen Rings**: each player uses the commander of the player on their left (`leftSeat`, the one Atrocitus uses,
  skipping kicked seats; in 2 players each uses the other's). The one place a commander is chosen is `commanderOf` in wol.ts
  (`wolStolenFrom(st, pid)` names the seat): everything reads it through there: `wolCommanderInst` (screen, bars), `wolCallCost`
  (the stolen card's cost plus the USER's knock-out tax) and `wolAbilities` / `activateWolAbility` (`call:`). The stolen
  instance is named for the user (`wlcX#user`), so the once-a-turn flag `u:<inst>`, knock-outs and `cmdKo` stay on the user, and a
  commander in play works through the usual `on` / `use` / `double` / `millPlus` readers of the player's own Locations. Only one commander
  may be in play: with one already in play you cannot call another (an own commander called before he arrived stays until it is
  knocked out; the tile then offers the stolen one, which cannot be called until it leaves). Hero draft / hero cards do not act as
  commanders. When he is beaten a stolen commander in play goes back beside its player (no tax); own ones stay. The commander place
  shows the stolen card with a FROM NAME band (the WAITING chip is dropped; short of Power the foot reads n MORE), and the full view's top line says "· STOLEN FROM NAME" (#485).
Tests: `wolPassives.test.ts` (windows, colour counting, floor, surcharge order, dark gates, 2 and 4 player rings, use flags, 40
forced-passive games each); lab scenarios `wl-pv-relic`, `wl-pv-volthoom`. Bots do not reason about either (user ruling).

#### Screens (decision 473)

- **The tile's chips** are one line each, laid over the top of the Super-Villain tile so a dimmed tile doesn't fade them.
- **The passives you press (#490):** the Butcher's and the Anti-Monitor's are the first TAP pill on your turn (`barsOf`,
  `passivePill`): its note says what it does, the tray presses it. His card opened from the rack (or the pill's READ THE
  CARD) has the same button when you can't or needn't buy him; DEFEAT wins when you can pay his price.
- **The Anti-Monitor on the rack (#510):** while the Raid Boss strike is ready for you (a ready `pv:strike` in `dcAbilities`,
  passed as `strike: true`), his tile is not greyed: the right slot shows a gold STRIKE and "+N to beat" in place of the dashed
  "+N NEEDED", and tapping it opens his card (action STRIKE HIM WITH POWER). On other phones, or when you can't act, he is greyed.
  His card's footer ends with "Damage dealt: Ben 7 · You 3" (`amDamageLine` in `passiveView.ts`, from `st.wlDamage`: most first,
  seat order breaks ties, kicked players left out; "no one has struck him yet" when empty). Lab situation 132 (`wl-pv-tap-antimonitor`).
- **Krona's lock:** on your hand the deck line becomes a red KRONA: NO MORE CARDS THIS TURN, the hand is dimmed and PLAY SEVERAL
  is off. A card read in full shows the same words on a dead button, Undying cards read locked and the rail's UNDYING
  count is 0.
- **Nekron:** BUY FOR is greyed when you can't pay, and the note says how much more Power you need.
- **Trophy or weapon:** the card asked about is wider, and in a short space its picture shrinks first, then its words
  scroll (for 375 × 667).
- **A narrow phone** (under 420 wide): the discard pill says DELIRIUM N with smaller type marks, and UNDYING sits over its
  count.
- A Super-Villain read in full names its VP and its Corps on two lines. The end count's passive VP group is
  "Super-Villain bonus".


##### The passive look (decisions 487, 497)

The passives' banner, moment band and intro card. Built as a lab draft (#487), live everywhere since #497: the
`PassiveDraft` context (`passiveDraft.ts`) is on unless `DcLabOptions.pvDraft` is false, which only the DC motion lab's
"Passive draft" box (or `?pvdraft=0`) sets, to compare with the tile's old chips. The news lines that repeat a moment
("Colours go dark", "CLOCK STRUCK") stay for now.

- **Banner** (`PassiveBannerBar`, wording in `passiveView.ts`): under the player strip in the hand, rack and watch views.
  Corps-coloured, with the villain's face, "NAME · PASSIVE NAME", one line on what it does to you now, and a count box that
  slams on a change and turns red when close (Relic shows dots, Volthoom a commander mark). Tap it for the card. It
  replaces the chips while the draft is on.
- **Moment band** (`PassiveMomentBand`): when a passive hits someone, a band shows for about 3 seconds or until tapped.
- **Intro card** (`PassiveIntroCard`): when a new Super-Villain is revealed, or at the start of a Nekron game; closes on a
  tap or after 6 seconds. It sits flush under the strip (+55, was +61). The moments don't run during the hero draft; they
  mount once it is over, so a Nekron start intro comes at the real start (#491).
- A queue (`PassiveMoments`) holds 4 at most, 8 seconds each, waits for a clear screen, and holds the news and shown cards
  behind it.
- Lab situations 117 to 129 (`wl-pvd-*`). `wolPassives.ts` gained `wolLeftSeat`, `wolRightSeat` and `wolTantrumPick`
  (Superboy-Prime's turn-end uses it; no change in play). Tests: `passiveView.test.ts`.
- Open: when it goes live, whether to drop the news lines that repeat the moments ("Colours go dark", "CLOCK STRUCK").

### Balance read (2026-11-27, Master model, 1,500 games, 2 to 5 players, no engine issues or stalls)

| | Surcharge on (as built) | Surcharge off |
| --- | --- | --- |
| Rounds, 2 / 3 / 4 / 5 players | 16.4 / 14.8 / 14.1 / 13.7 | 15.8 / 14.1 / 13.4 / 13.1 |
| Winner's VP | 40.9 | 38.1 |
| Seat win lift, seats 1 to 5 | 1.24, 1.05, 0.95, 0.81, 0.76 | 1.25, 1.10, 0.98, 0.73, 0.70 |
| The Entity's Champion lift | 1.65 (high) | 1.52 |
| A turn of 25+ Power, share of seat-games | 10.9% | 7.1% |

- As built the winner's 40.9 VP has 2.3 bought VP (5.7%); the winner beats 3.5 Super-Villains and keeps 2.4 as trophies.
  The other heroes sit at 0.83 to 1.15. The biggest turn: 76 Power and 67 draws (The Atom, 5 players, seed 501, game 175).
- Of 10,500 choices, 45.9% were a weapon. Weapon rate by card: Nekron 99.9%, Atrocitus 61.9, Parallax 61.0,
  Superboy-Prime 53.0, Krona 47.1, Volthoom 45.5, Anti-Monitor 27.0, The Butcher 19.5, Relic 15.6, Agent Orange 0.8.
- **Reading:** the surcharge adds about half a round and narrows the seat gap, but big-Power turns went up. The bots'
  weapon thresholds are untuned, so the weapon rates (Nekron nearly always) say little about a human table.

## Equal turns (#505, 2026-11-29)

The user's ruling ("let's implement equal turns"). The balance read had seat 0 at 1.24 lift and the last seat at 0.76: later
seats got fewer turns before the Super-Villains ran out. Now, when the end is reached (the last Super-Villain beaten, or the
main deck can't refill the Line-Up), the round plays out: the game ends after the seat before whoever took the first turn.

- `st.wlFirst` is set on the game's first turn (turnCount 1, in `wolBegan`). `wolGameOver(st, pid)` in `wol.ts` decides; the
  first call that doesn't end the game sets `st.wlFinal` and logs a keyword note `final` with `count` = turns still to go.
- In the last round an empty main deck doesn't end it, and the next Super-Villain is still turned over (with its First
  Appearance) if one is left. The last Super-Villain stays a trophy without asking.
- A room already under way without `wlFirst` ends as before. The base set and JLD are unchanged.
- **Screens:** a news line "LAST ROUND: ... (N more to go)", and a passive moment band LAST ROUND with the count
  (`passiveMoment` in `passiveView.ts`, pv `final`, shown with the face of the last Super-Villain beaten). Lab situation 134
  `wl-last-round` on `/#/dc-lab/wol`. Helper version 9, two news items. Not sim-tested (the user declined: "i don't want to sim it").
- The Entity's Champion's call now costs 5, not 4 (she was the strongest commander, lift 1.65 in the 2026-11-27 read; also
  a ruling, not simmed).

## The colours

Six main colours, each with its keyword; no colour is tied to another, but some flow together better (the user: "some
colour just flow together a little bit better than others"):

| Colour | Corps | Does | Keyword |
| --- | --- | --- | --- |
| Yellow | Sinestro Corps (fear) | discard from your hand; rewards for discarding two or more | **Madness** |
| Black | Black Lanterns (death) | play from your discard pile | **Undying** |
| Red | Red Lanterns (rage) | destroy your own cards for value | **Devour N** |
| White | the White Lantern (life) | take cards out of any Crypt | **Resurrect N** |
| Blue | Blue Lanterns (hope) | cards into your discard pile this turn; mill everyone | **Mill N** (was Tide) |
| Violet | Star Sapphires (love) | discard and mill in bulk | **Delirium** |

Yellow's discards set off Madness and count for Mill and Delirium; Red (and Dredge, and Attacks) fill the Crypts White
plays from; Blue and Violet both fill the pile, which Black plays from. **Dredge** and **Tithe** are on Black, Red and
White; **Surveil** on Yellow, Black, Blue and Violet. There are no general cards (#307).

Every colour has a Location, Attacks, Defenses, Ongoing cards and three Black Lantern cards; none has a card worth VP
by a count (#310). Since the second playtest (#305) no main-deck Attack makes a foe discard at random, steals a card,
or destroys or bounces an Ongoing card or Location: Attacks give a Weakness (`weakness`), make each foe put a card of
their choice from their hand on top of their deck (`topdeckHand`), put a starter from their pile on top
(`topdeckStarter`), turn over their top card, or (Terror Wave) make each foe discard a card or gain a Weakness, their
choice (`discardOrWeakness`). Atrocitus attacks only when his Devour is met, The Predator and Fatality only with
Delirium. What still takes apart an engine (never a commander): Relic and The Anti-Monitor destroy any in
play; Superboy-Prime destroys one at random (#454: the card goes to its owner's discard pile, not the Crypt); Relic's First Appearance gives a Weakness to each player with a commander in play (#445: a commander can't be destroyed, and Relic and the Anti-Monitor are "you may"). The Super-Villains'
First Appearances are unchanged (random discards among them). Eleven Defenses: Romat-Ru, Fear Shield, Grave Chill (#454: only surveils 2, no draw),
Laira, Red Lantern Oath, Osiris, Entity's Grace, Trickster, Foresight, Sapphire Gaze and Violet Shield.
Every Defense also draws a card when used (#451).

## Keywords

- **Madness —** when this is discarded from your hand or the top of your deck during your turn, this happens (#306:
  the deck too, the same effect). Never on a foe's turn. There is no limit on how often one card's Madness goes off
  in a turn (#465). The old loop was Amon Sur's surveil; his Madness is now +1 Power and draw a card.
- **Undying.** Once each turn, you may play one card with Undying from your discard pile, as if it were in your hand
  (#306, in Rise's place). It stays played; nothing is destroyed. Black Central Battery gives Undying to the cards in
  your pile costing 3 or less.
- **Devour N —** you may destroy a card from your hand or discard pile. If it cost N or more, this happens (`devour`).
  Whatever it eats goes into your Crypt. #454: no Devour costs more than 4. Mera in play: 2 less.
- **Resurrect N.** You may put a card costing N or less from any player's Crypt into your hand (`resurrect`). Your own
  is yours again. A foe's is borrowed (`turn.wlBorrowed`): at the end of the turn, played or not, it goes back to their
  Crypt (`wolReturnBorrowed`); destroyed meanwhile, it goes back there too. Never a foe's card that stays in play.
  Hal Jordan Reborn keeps a foe's card (`keep`); Ghostly Possession takes only from a foe (`foe`); Black Lantern
  Aquaman's N is 3 plus his Evolves.
- **Dredge N.** When you would draw a card, you may instead destroy the top N cards of your deck and put this card from
  your discard pile into your hand (`wl.dredge`, `wolDredgeAsk`, `wolDredgeTake`). Asked before every draw a card
  gives and before the five at the end of the turn; each card taken back replaces one card of the draw. Not offered
  when the deck has fewer than N cards (never a reshuffle). The Dredge choice has a **Your deck** button (`DeckPeek`)
  that lists the deck over it, grouped with counts and in no order (#467).
- **Bots and Dredge (#458).** The bot weighs what Dredge would destroy, not how many cards are left: the card taken
  back over the draw it replaces, plus `dredgeThin` for each point the destroyed cards fall below the deck's average
  (a Black Lantern front counts -1.5), plus `cryptPay` times what the Crypt would pay (`bots/crypt.ts`: Tithe, Delirium
  and Crypt minimums; a Weakness, a commander and a Black Lantern front do not reach the Crypt). It reads the cards it
  saw go on top of its own deck (`DcPlayer.topKnown`, set by surveil keeps and put-on-top effects, pruned before every
  reshuffle), else the deck's average (`bots/deck.ts`, never the order). Two Dredge cards are scored in turn.
  Params `dredgeDeck`, `dredgeOpen`, `dredgeOpenBuys`, `dredgeLate` are gone.
- **Tithe N —** if the cards in your Crypt cost N or more in total, this also happens (`{ tithe }`, `wolTithe`).
  Starters cost 0. #454 lowered the numbers across the set. Since #354 you can see it without counting: the pile rail shows TITHE N beside the CRYPT count (the total cost of your Crypt, `PileRail`'s `tithe` prop), and the Crypt tab's caption has a gold TITHE chip.
- **Evolve.** A Black Lantern side's counters (above: the first flip is Evolve 1, each later destruction one more), read by `{ of: 'evolve' }` and `{ evolved }`.
- **Surveil N.** Blackest Night's.
- **Mill N —** (was Tide; ids and the `tide` log note keep the old name) if N or more cards went from your deck or your hand into your discard pile this turn (not cards played
  or bought), this also happens (#283: discards count, so Yellow feeds Blue).
- **Delirium X —** if your discard pile and your Crypt together hold cards of X or more types, this also happens
  (#450: the Crypt never empties, so Delirium survives a reshuffle; #452: each card names its X, 3 on the cheaper and
  weaker payoffs, 4 on the big ones, was a flat 4). Starters and Weaknesses count (for now, the
  user). Volthoom's and Wonder Woman, Star Sapphire's "types in your discard pile" still count the pile alone. #454: Violet Central Battery makes your Delirium effects need one fewer type (`WlInfo.deliriumLess`); Light of Life counts types in pile and Crypt together (`pileCryptTypes`, power op `div`).
- "Discarded two or more cards from your hand this turn" is plain wording on cards, not a keyword.

Linger and Threshold were cut (#283). Ongoing is a frame, not a keyword: the card stays in front of you. Some have a
button (an ability) in the in-play row: Book of Parallax (discard a card: +1, any number of times),
Blood Altar, White Power Battery, Precognition, Zamaron, and the active commanders.

## Commanders (#283)

Each hero is a commander (`WL_COMMANDERS`, a card each, `wlc…`; `WlHero.cmd` names it). It waits beside its player and
does nothing (no ability while it waits: too strong, the user) until called: on your turn, pay its cost in Power and it
goes into your in-play row, where it stays like an Ongoing card. It can't be destroyed (#445): every effect that
destroys or moves an Ongoing card (aimed Attacks, Relic, the Anti-Monitor, Superboy-Prime) leaves commanders out of its
pick. The engine still knows a **knock-out** (back beside its player, calling again costs 1 more: `cmdTax`, `KO_TAX`),
but no card picks a commander now. Calling one can still cost more: Volthoom's First Appearance raises it by 2 for
everyone (news since #356: COMMANDER COSTS MORE!, tag ▲ COSTS 2 MORE, "Calling (commander) now costs N: 2 more, for
the rest of the game"; lab `wl-volthoom`). It's never a card of the deck: it scores nothing and doesn't count as
destroyed for Red's payoffs.

| Colour | Commander | Cost | Kind | In play |
| --- | --- | --- | --- | --- |
| Yellow | Psycho-Pirate | 3 | passive, simple | the first two cards you discard from your hand each turn: +1 Power each |
| Yellow | Sinestro | 6 | passive, engine | the first three times a card's Madness goes off during your turn, it happens twice (`WL_RULES.sinestroMax`, counter `sinDouble`) |
| Black | Hawkman | 3 | passive, simple | the first card played from your pile each turn: +2 Power |
| Black | Black Hand | 6 | passive, engine | play any number of Undying cards from your pile each turn |
| Red | The Black Racer | 4 | passive, simple | the first card of yours destroyed each turn: draw a card |
| Red | Mera, Red Lantern | 6 | passive, engine | your Devour effects happen if the card cost 2 less (`devourLess`) |
| White | The Entity's Champion | 5 | active, simple | once a turn: Resurrect 3 |
| White | Kyle Rayner | 6 | passive, engine | each Resurrect: +1 Power and a card (twice a turn) |
| Blue | The Atom | 3 | passive, simple | your first card each turn also mills two |
| Blue | Aquaman | 6 | passive, engine | your Mill counts two more cards (`tidePlus`) |
| Violet | Star Sapphire | 5 | active, simple | once a turn: discard a card, then draw a card (4 Power, two and two, until #448) |
| Violet | Wonder Woman, Star Sapphire | 6 | passive, engine | at the start of your turn, +1 Power for each card type in your pile (up to +3) |

## Rulings made while building

- "Card types played" counts Heroes, Villains, Super Powers, Equipment and Locations, not starters or Weaknesses.
- An Attack that destroys or bounces an Ongoing card picks one card among all the players hit, not one each.
- Mera's gain is compulsory when the Line-Up has a card that fits (always a gain). Agent Orange's is not (#450): "Gain any of the top cards of your foes' discard piles" takes any number, 0 up to one per foe, each from that foe's pile into yours (`{ k: 'steal' }`); bots never take a Weakness or junk on an optional gain.
- Cards that stay in play (Locations, Ongoing cards) are never played from a pile; a foe's is never Resurrected
  (your own may be, into your hand).
- Dredge at the end of your turn comes after your played cards reach the pile, so a Dredge card you played this turn
  can come straight back. A Black Lantern front destroyed from your deck by Dredge flips into your pile like any other.
- Tithe counts a borrowed card only in its owner's Crypt. Resurrecting your own card out of your Crypt lowers your Tithe.
- A Devour that eats nothing, or a card too cheap, still lets the card's other lines happen; Atrocitus's Attack is
  only made when his Devour is met.
- Surveil puts back on top only cards still in the deck (#283: an Attack milling them while the answer was awaited left
  them in two places).

## Bot levels

Easy, Medium, Hard, Expert, then two that only this set has: Master and, above it, Champion (#483), the self-play net.
What each does is in `docs/games/dc.md`, "Bots"; the Champion's weights and how a newer one ships are in `docs/ml.md`.

**Solo challenges (#561):** a six-rung ladder against Expert, Master and the Champion (rungs Black Hand's fixed deal,
Kyle Rayner, Hawkman's deal, Black Hand, Mera's deal, Psycho-Pirate with the Champion first) and the daily deal against
the Champion, from a lobby where the host is alone: `docs/games/dc.md`, "Solo challenges".

**Card lookup (#560):** hold any card (Line-Up, log, full log) for its rulings; the War of Light keywords (Madness,
Undying, Dredge, Delirium and the rest) and commanders are explained there in this set's words (`src/data/dcRulings.ts`;
`docs/games/dc.md`, "Card lookup and rulings").

**The Champion's habits (#504):** on top of the net, the Champion bot and the hints follow a few plain rules
(`docs/ml.md`, "Passive blind spots and rules").

- A Weakness or a Vulnerability stays in hand. It goes to the discard pile at the end of the turn anyway, and in hand it
  can still be fed, destroyed or discarded. Under Krona it doesn't move the clock.
- Atrocitus Unbound on top: a Weakness is played.
- Possessed by Parallax: a Weakness or Vulnerability is played first.
- The Butcher on top: he is fed as soon as possible, a Weakness, else a Vulnerability, else a Punch.

On its turn the net judges the table as if the held cards had been played, since it plays worse with junk left in hand
(#506). They stay in hand, and the Anti-Monitor can still be struck when they are all that is left.

Play several doesn't follow them: it plays whatever you pick, Weaknesses and Vulnerabilities too (#566).

## Champion hints (#484, 2026-11-28)

The user asked for the Champion bot's recommended moves as an overlay on your own turn, "like how a chess bot does it".
How it is worked out is in `docs/ml.md`, "Champion hints".

- **The switch:** CHAMPION HINTS in the lobby's setup sheet, under THE TABLE, for War of Light and (#656) Emerald Dawn, each from
  its own net. The host turns it on for the whole room, and THE GAME card shows a CHAMPION HINTS tag. It is kept through
  Play again, and while War of Light is switched off. No switch once the game has started, and no per-seat choice.
- **Who sees what:** each player sees advice for their own seat on their own phone, worked out from only what they can
  see. It never presses anything.
- **When:** your turn (plays, buys, commander calls and abilities, cycling, ending the turn) and the questions you
  answer (card picks, options, defending when attacked).
- **The strip** (`ChampionHint.tsx`), on top of the bottom bar: on your turn the header is POWER (the Power the first
  choice is predicted to make this turn, one decimal, e.g. 7.4) with your current VP under it ("N VP"), then its top
  three choices. A blue ring marks where to tap for the first one, and follows you between the hand, the Line-Up, a
  card in full and your discard pile. The win chance is no longer shown (#540).
- **Win chance per move (#657):** beside the pick odds, the first row shows WIN and your chance of winning once the turn
  is played out its way; the second and third show how much more (▲) or less (▼) likely they leave you to win than the
  first (± under half a point). Order-only differences usually read ±0%.
- On your turn each row shows how often the Champion would pick that move (its first look's odds, small, #581) and the
  Power that move leads to, right-aligned (a dash until it arrives, about a second after
  the first look). In a question the header is POWER NOW (Power made so far this turn, only on your own turn, else a
  dash) and the rows keep the net's percents. A small BEST tag before the number on the first row means the play-order
  search switched to it after trying the turn out (··· while it is still trying), or one of the Champion's habits puts
  it first (#504, also in the question of what to feed the Butcher). ONLY MOVE when there is one thing to do.
- The hints never advise playing a Weakness or Vulnerability the habits would keep in hand. On your turn the choices
  and Power are worked out as if those cards had been played (#506).
- In a question, the advice is for what is left to pick. Once the pick is full the list stays, and the ring moves to
  the confirm button only if every card picked is one it would pick, in any order. Otherwise the ring stays on the
  better card, and where it would stop sooner the ring is on the cards to take back.
- ▾ folds the strip to one line (for example "7.4 PWR · 12 VP", then the first choice), remembered per phone. A phone under 740 high starts folded.
- Short card rows (59 high or less inside) drop their type line to make room (`src/index.css`).
- It also says Champion warming up…, Waiting for the others… and Hints unavailable right now (it tries again after
  30 s). Nothing is asked while Play several runs (#566).
- **In the commander draft (#501):** on your pick, each commander still free shows how often the app's champion wins with it at this table size, at the foot of its art in the rack and as CHAMPION WINS on the one you're reading. The best is blue and ringed; the line under the rack gives an even share. The net never drafted, so these are measured, not guessed: `src/data/ml/wolDraft.json`, made by `node tools/ml/draft-table.mjs` (re-run after shipping a champion or patching cards), read by `src/utils/dc/ml/draftAdvice.ts`. Lab situation 133 `wl-draft-hints`. The table is measured with E0, the app's champion (#508), on equal turns and with The Entity's Champion at cost 5 (#505).
- **Win-chance bar (#555, #574):** with the hints on, a thin hint-blue meter (3px) under each seat in the player strip
  (`OddsMeter`, `PlayerStrip.tsx`); how full it is shows that seat's chance to win by the Champion's reading (read
  aloud as "N% to win"). Every seat's meter is the same width (28px; 24px at five seats), centred under the hero disc,
  and just below the pill for YOU and the seat on turn, so a wider pill no longer makes a longer bar. It reads only
  what everyone can see, so every phone shows the same, and it is the average over the last round, so it moves once a
  turn. Worked out on each phone; nothing goes to the room.
- **"Why?" (#555):** tap a hint row. In the same space: "Buy a Kick · 6.1", then "vs End turn 4.8 · +1.3 Power" (the
  first row against the second, any other against the first, "vs first choice"; percents on a question), and in hint
  blue what the Champion would do next, up to 3 moves, stopping before any card you haven't seen. Tap it to go back.
- **Game review (#555, #574):** reviews every move of yours like a chess site. The end screen has a strip, YOUR GAME ·
  Accuracy NN% · N mistakes · Review ›, with a sparkline of your win chance. Its sheet: everyone's win chance over the
  game (a line each), THE TURN where your chance moved most, ACCURACY (your average move accuracy and the grade counts),
  your three biggest mistakes (what you did, what the Champion would have done, what it cost in win chance and Power),
  then EVERY MOVE: your graded moves under YOUR TURN n, each with its badge, the move, its grade and a BETTER … / BEST …
  line with the win chance and Power it cost, filtered ALL or TO IMPROVE (Inaccuracy or worse, or Good with a better
  move). A move's accuracy is 103.1668·e^(−0.12·max(0, loss − error)) − 3.1669, held to 0–100 (Good about 85, Mistake
  about 60, Blunder 35 or less; `accuracyOf`, `review.ts`). Every move is graded whether MOVE GRADES is on or not: with
  it off they are graded at the end, with progress shown (`docs/games/dc.md`, "Every move graded at the end"). It stays
  on your phone; an archived game counts as graded when it has marks.
- **Every game reviewed, and the full log (#557):** with hints and grades both off the review is still there: the strip
  reads Full log with a Power sparkline, and the sheet has GAME IN NUMBERS (everyone's Power by round, your best turn,
  villains beaten and cards bought; also under the mistakes when graded). Full log › opens the whole game, with grade
  marks on the rows and TURN BY TURN. The game is kept on each seated phone and reopens from You → Game history. Details
  in `docs/games/dc.md`, "Every game reviewed, and the full log". A past game restores its own card look (`wolViewArgs`).
- Helper: version 7, news "Champion hints", tip `wol-hints`; version 12 adds the bar, Why? and the review; version 13
  "Full log" and "Reviews in your history".
- Lab situations 113 to 116 (`/#/dc-lab/wol`): `wl-hints` (your turn), `wl-hints-rack` (the Line-Up), `wl-hints-ask` (a
  question), `wl-hints-defend` (attacked); 139 `wl-odds`, 140 `wl-odds-five` (the bar), 142 `wl-why`, 143 `wl-why-ask`,
  145 `wl-review`, 147 `wl-review-clean`, 148 `wl-review-hints`, 149 `wl-fulllog`, 151 `wl-review-log`, 153
  `wl-review-late`.
- **A hand that doesn't fit** under the strip (#486; many cards, or a very short screen) scrolls, with an "n MORE" tag
  at its foot while cards are below.
- **Not in this version:** hints while watching, Surveil's order question, the search for question answers, Blackest
  Night and JLD.
- **Not verified:** a real phone, a real multiplayer room, how warm the phone gets.

## Move grades (#543, 2026-12-02)

The user asked for the chess bots' marks on a move once it is made, with or without the hints: "i just want the bot to give the symbols but i can have both if i want too". How the grade is worked out is in `docs/ml.md`, "Move grades".

- **The switch:** MOVE GRADES in the setup sheet under CHAMPION HINTS, War of Light only, and a MOVE GRADES tag on THE GAME card. Same handling as the hints (`champGrades`, `gradesOn`): kept through Play again and while War of Light is off, dropped for JLD. Independent of the hints: either, both, neither.
- **Whose:** your own turn's moves (plays, buys, commander call and use, abilities, Cycle, End turn). Only the switch is in Firebase; the marks stay on each phone (`moveGrades.ts`, localStorage, the last 3 rooms, since #555). Undo forgets the marks after it.
- **The marks** (`MoveGrade.tsx`): Brilliant (teal !!), Great (blue-grey !), Best (green star), Excellent (green thumb), Good (light-green tick), Book (brown open book), Inaccuracy (gold ?!), Mistake (orange ?), Miss (coral cross), Blunder (red ??).
- **Where:** a cream pill bottom-right, just above the hint strip or bottom bar, about 0.7 s after the move, held 2.4 s, then it fades. It never shows the best move. The log row of the move gets a small badge on its corner (End turn's goes on the turn heading).
- Helper: version 11, news "Move grades", tip `wol-grades`.
- Lab situations 135 `wl-grades` (the real net, grades only) and 136 `wl-grades-gallery` (all ten marks in the log, the Brilliant pop pinned).
- **Not in this version:** answers to questions (picks, options, defending), Play several, other players and bots, an accuracy %, showing the best move, the pop on the card itself, other DC sets.
- **Not verified:** a real phone, a real multiplayer room. A single grade is noisy at the edges (see the check in `docs/ml.md`); tune from real games, not more sims.

## The code

- The log: a keyword going off writes `keyword` (`note` devour, resurrect, dredge, undying, tide, delirium, tithe or evolve; for Devour `count` 1 when the card eaten cost enough), for the sound and the motion (#442); the motion also ghosts the keyword's printed word over that player's discard pile for 0.9 s (`keywordBeat`, #443; lab situation `wl-keywords`).
- Cards: `src/data/dcWolCards.ts`. Each card's effect is data (`wl`): `fx` when played, `madness`, `dredge`,
  `defend` (a Defense once used), `on` (an Ongoing card's, Location's or commander's passive), `pile` (while in the
  discard pile), `use` (an ability), `fa` (a First Appearance), `vp`, `double` (Sinestro). The text says the same; a
  test checks the keywords match.
- Rules: `src/utils/dc/wol.ts`, the interpreter (`runOps`, `runFoe`), the passives (`fire`), the commanders
  (`wolCallCost`, the `call:` ability, knocked out in `wolBuried`), the hooks base.ts calls (`wolDiscarded`,
  `wolBuried`, `wolDestroyed`, `wolPlayed`, `wolBegan`, and at the end of a turn `wolReturnBorrowed`, then
  `wolDredgeAsk` before the five cards: base.ts's `cleanUp`, `drawn`, `refill` steps), the line-up moving on (`wolSweep`, `wolLineUpOrder`), the deal
  (`wolSetup`), the abilities (Undying: `wolUndyingLeft`, `wolUndyingCards`) and the VP. `st.wol` marks the game.
  Surveil is Blackest Night's (bn.ts).
- Tests: `src/utils/dc/wol.test.ts`, the keywords and frames, and 60 random full games with no card lost or copied.
  Balance is tuned by the user's own games (#283: no new tests asked for).
- Lab situations 68–73 (`/#/dc-lab/wol`): the lobby, the draft, Madness into Undying, Devour into Resurrect with an Attack
  on an Ongoing card, the line-up moving on, calling a commander; 88 a Black Lantern card dying twice (Evolve), 89
  Dredge and Tithe.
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
- **The tags** (`wlMarks.tsx`): FALLEN, REBORN, MILL N, DELIRIUM and STAYS (which replaces the stays-in-play sentence on
  War of Light's and Blackest Night's cards); Mill and Delirium gold with ✓ when met on your hand; Round B's Madness
  (crimson, a mask) and Haunt (lantern-light, a ghost) tags; the reminders; WAR OF LIGHT's set line on the cover.
- **The Delirium gauge** on the pile rail (pile and Crypt types combined): the seven type marks (dashed when missing), its words, RISE N ›; **the pile
  sheet**: the types, WORKS FROM HERE, CAN RISE, the rest by type; **Mill's chip** under the Power burst.
- **The commander's place** (#286, `PillBars.tsx`, `barsData.ts`) at the head of Round B's TAP and ON bars: the Corps
  header, the picture (the hero's), WAITING or n MORE, the +2 badge per knock-out (`cmdKo`), and its foot (CALL N gold
  or ink, 1× · USE, ON, USED ✓); tapping it opens the commander in full (#485: `CardView`, zoom from 'cmd' in `DcGameScreen.tsx`). The top line reads
  "<CORPS> · COMMANDER", plus "· STOLEN FROM NAME" (Volthoom) or "· IN PLAY"; a note under the card gives the cost and the knock-out tax. The button is
  CALL NAME · N POWER; short of Power it is a greyed "N more Power to call him", off your turn "Call him on your turn · N Power"; in play with a
  once-a-turn use it is USE …. It opens even when short of Power, so it can be read. (The old note and tray buttons are gone; `pressLabelOf` is a module function.) Champion hints ring the full view's action for a commander (`hintAnchors.ts`). Foes' commanders are crowns on their seat tokens, filled in play, dashed waiting.
  Sapphire Crystal in your pile is an ON pill.

Still stand-ins until their phase: the Kick tile is the Kick's, as 1 VP (#308); the draft rack labels its heroes WAR OF
LIGHT in text; the commanders have no art or emotes yet (design's next round); the line-up moving on has no beat.

## Simulator findings (2026-11-13, #113)

`npm run sim -- --set wol --players 2-5 --games 1000 --report`: 1,000 games per policy (greedy and heuristic), 2 to 5
players dealt in turn, all finished (999 on the Super-Villains, 1 on the main deck), no invariant failed. Only what
both policies flag beyond the thresholds is listed. Nothing was changed. Even is 32.1% for a seat across these
player counts.

**Heroes**

| Hero | Win | 95% interval | Games |
| --- | --- | --- | --- |
| Star Sapphire | 80.0% | 75.2 to 84.1 | 303 |
| Kyle | 20.1% | 15.9 to 24.9 | 304 |
| Sinestro | 19.5% | 15.4 to 24.3 | 298 |
| Psycho-Pirate | 19.0% | 15.0 to 23.9 | 297 |
| Mera | 18.7% | 14.8 to 23.5 | 307 |

- **Star Sapphire is the one real outlier:** about two and a half times an even share, far past anything else. The
  next hero is Wonder Woman at 44.4% (not flagged). Read her power first.
- The low heroes sit at 18 to 20%; Black Racer (16.5%) and Aquaman (18.6%) are lower still but not flagged by both.

**Cards** (owner win rate; each offered about 940 times, bought about 450)

| Card | Owner win | Games |
| --- | --- | --- |
| Blackest Night | 48.2% | 440 |
| Martian Manhunter | 46.1% | 453 |
| Zamaron | 44.9% | 462 |

The bottom of the Line-Up (Second Chance 22.1%, Yellow Ring 22.7%, Memory 23.4%) is inside the threshold. Owner win
rate also rises with how late a card is bought (Blackest Night turn 15.7), so part of it is the winner's deck being
richer, not the card.

## The Helper (#382)

War of Light shares the DC Helper (`docs/helper.md`); content is `src/helper/content/wol.ts`, version 7 (4: news and tips for Nekron, Parallax and Krona; 5: Relic and Volthoom; each tip shows while that Super-Villain is on top, by its `pv_<id>` flag; 6: news of the Champion bot; 7: Champion hints, #484, whose tip shows on your turn when the room has them on, the `hints` flag). Version 3 was trophy or weapon and the surcharge (#468, the `surcharge` flag). News also covers Cycle the Line-Up and the knock-out tax now +1; at most the newest 12 items are shown. The Black Lanterns and Undying tips were dropped: no state yet to trigger them. A player-noticeable War of Light change bumps the version.

## Open

- Commanders can't be destroyed (#445): every destroy pool skips them; `wolBuried`'s knock-out stays only as a safety net. Check on phones that Relic, Anti-Monitor and Superboy-Prime aren't now too weak.
- Design's round (`docs/briefs/wl-design.md`, answering design's first questions); it now owes the #310 screens too:
  the five new tags, Dredge's question (above all at the end of a turn), Evolve on a card, a borrowed card's mark.
- The review's open cards (Martian Manhunter's Adjust; White, Blue and Violet not reviewed).
- `wl.vp` (`wlWorth`, `wlWhy`) and `wl.pile` (`wolWorksFromPile`) are unused since #310: no card has them.
- Play it on phones; the balance by play (commander costs first).
- Asked for by the user (2026-11-24), not built: rework or replace the whole Violet colour and Delirium (talk it through
  first); Central Batteries too tied to their colour's keyword; new keywords and playstyles; new Super-Villains and Heroes.

Tutorial: `#/tutorials/dc/4` (Learn to play, `docs/tutorials.md`, #567).
