# DC Origins

A game of its own on the DC engine, as the Rework is: the DC Deck-Building Game rebuilt around engines, so a deck is
something you build over the game and fire in the right order, not a hand that's good or bad. 2–5 players, More
games. Designed with the user over 2026-11-06 (the pitch page is the artifact "DC Base Set Rebuilt"). Cards:
`src/data/dcOriginsCards.ts` (ids start with `or`); exported for design to `docs/data/origins/cards.json` by
`npx tsx tools/dc-origins/export.ts`.

**State (2026-11-06, #274):** built: every card, the engine with tests, the room (`gameType: 'dcOrigins'`, More games,
solo test mode) and lab situation 62. It plays on the DC game's screens, and borrows the DC game's lamp, emblem and
card back, until Claude Design's handoff (brief: `docs/briefs/dc-origins.md`, sent with
`Claude outputs/dc-origins-for-design/`). No bots (the user's call). A simulator is wanted after all (#113, overriding the earlier call for the simulator only): see `docs/sim.md`. **The look (the user's call):**
the DC game's Newsstand, with new parts drawn in its style, as Blackest Night was; still a game of its own on Home,
with its own box. The draft, the moments, the choices and every screen away from the hand, the rack and watching are
to be the most exciting.

## Where things are

- **Cards:** `src/data/dcOriginsCards.ts` (text, types, archetype, role; heroes with their scoring lines; Super-Villains
  with their Rewards). **What they do:** `src/data/dcOriginsFx.ts`, each card a script of steps (`OrFx`) and standing
  abilities (`team`, `equipped`, `stays`: an event, a cost used from the table, or a rule); one-off rules are a
  `special` step written in the engine.
- **Engine:** `src/utils/dc/origins.ts` (`ORIGINS_RULES`, picked by `set: 'origins'` in `core.ts`'s `rulesOf`).
  Allies on the Team, attached Equipment and Stays cards all live in the player's `locations`; `team` lists the Allies,
  `holds` says who carries each Equipment ('hero' or an Ally's instance). `charge` is the bank, `chargeOn` the Charge on
  cards, `under` the Weaknesses under cards, `wkDestroyed` Black Canary's count. The state's `stacks` holds Sidekick,
  Henchman and Gadget (`kicks` is the Kick stack), `originPiles` the Origins. `normalizeDc` rebuilds all of it.
- **Abilities from the table:** `orAbilities` / `activateOrAbility` (behind `dcAbilities` in `dcLogic.ts`), keyed
  `act:<instance>:<n>`, once a turn each; Aquaman's Corrupt; `buy:<id>` for the three stacks. The first chip is a
  read-out (Charge, Team, attached) while the game has no screens of its own.
- **Scoring:** `orScores` / `orVp` / `orVpGroups` (the final count's groups, the hero's line among them).
- **Tests:** `src/utils/dc/origins.test.ts`: the set's counts and guardrails (free Power at most +2), the deal, through
  Firebase, each engine, Unknown Origin, an ability from the table, and 24 random games of 2–5 players to the end,
  checking after every move that no card is lost or copied.
- **Lab:** `/#/dc-lab?s=or-turn` (situation 62, in the base set's DC lab).

## Rulings (where the cards are silent; each can change)

1. **Whenever:** an "Ally —", "Equipped —" or Stays ability that says "whenever" goes off every time; "the first time
   each turn" once; "(up to N a turn)" N times. Abilities used from the table (a cost, then an effect) once a turn each.
2. **Joining and attaching** are asked after the card's text, as one choice: join the Team, attach to a holder (each
   named, with "full" when it is), or leave it with the cards played. A card that's either (The Batsuit, Signal) offers
   both. Wonder Woman lets any Villain join.
3. **A full holder or Team:** the new card arrives, its "when it joins" happens, then you discard one of them.
4. **Charge on an Ally that leaves** is gone (Supergirl cashes hers first, +2 for each). Charge on an Equipment that's
   discarded is gone. An Equipment holds 4 at most; Allies have no cap.
5. **Weaknesses under a card** are owned (−1 each) until destroyed, which happens when the card leaves; each counts for
   Black Canary.
6. **Red Hood** takes the Weaknesses you gain on your turn himself (his text was made definite for the engine).
7. **Unknown Origin** offers the transform only with 3 Power made; the Origin goes into your hand, the Unknown Origin
   to the destroyed pile.
8. **Aquaman's Trident:** each attached one lets one card bought or gained this turn go on top of your deck at the end.
9. **The Penguin's Umbrella, Tobias Whale and Aquaman:** the 2 off waits for the next Equipment bought from the
   Line-Up this turn, and is used up by it.
10. **Phasing:** Charged, it goes on top of your deck at the end of the turn (no question asked).
11. **Super-Villains:** defeated, one goes to the score pile as a trophy (VP), and its Reward runs once for the player
    who defeated it. Atrocitus gives back the cards under the heroes; Captain Cold turns them face up.

## The four engines, one per card type

| Engine | Type | Keyword | How it works | Limit |
| --- | --- | --- | --- | --- |
| **The Team** | Heroes | **Ally** | Play it: its text happens, then you may put it on your Team. On the Team its **Ally —** ability works every turn. | 3 slots. Joining a full Team: what joining does happens, then discard one of them. |
| **Gear** | Equipment | **Attach** | Play it: its text happens, then you may attach it to your Super Hero or an Ally. Attached, its **Equipped —** ability works. | Super Hero carries 2, each Ally 1. Leaving the Team takes its Equipment to the discard pile. |
| **Powers** | Super Powers | **Charge** | **+N Charge** goes on your Super Hero and stays between turns. "Spend N Charge: …" uses it; **Charged —** works with 3 or more. | 6 Charge; more is lost. |
| **Corruption** | Villains | **Corrupt** | **Corrupt —** you may gain a Weakness (into your discard pile) for the bonus. Villains turn Weaknesses into value. | 20 Weaknesses, shared; −1 VP each. |

Rules for all four: an ability used from the table works once a turn; a "whenever" ability every time, unless it says
"the first time" or "up to"; "at the start of your turn" abilities happen first, before you play a card. **Stays.**
cards (Locations, two Origins) stay in front of you.

## The six hybrids

No hybrid card checks card types: each hybrid is a new action where its two keywords meet.

| Hybrid | Keywords | New action |
| --- | --- | --- |
| Bat-Family | Ally + Attach | **Move** Equipment between holders; things happen when it moves |
| Tech | Attach + Charge | Equipment **holds its own Charge** (up to 4 each, outside the bank's cap) and spends it |
| Super Team | Ally + Charge | **Allies carry Charge**; returning one to your hand cashes it out |
| Monsters | Charge + Corrupt | Weaknesses become Charge; Charge pays for Corrupt |
| Redemption | Corrupt + Ally | Allies hold Weaknesses **under** them, out of your deck, destroyed when the Ally leaves; some Villains are Allies |
| Black Market | Attach + Corrupt | Weaknesses pay for gear; cursed gear carries them |

## Setting up and a turn

- **Heroes:** players + 1 of the ten drawn, picked in turn; the first to pick plays last (the DC hero draft). Each
  hero has an ability and an end-of-game scoring line (at most 5 VP).
- **Decks:** 6 Punch, 2 Vulnerability, 2 **Unknown Origin**. Played, an Unknown Origin is +1 Power, or you may pay 3
  Power to transform it: take any of the four Origins (Teen Titan, Wayne Tech Prototype, Kryptonian Birthright,
  Chemical Bath) into your hand; the Unknown Origin leaves the game. Two of each Origin per player.
- **The Line-Up:** five cards, as printed: bought cards leave gaps that refill at the end of the turn.
- **Four stacks** always for sale at 3, eight each: Sidekick (+1, Ally), Henchman (+1, Corrupt +2), Kick (+1, +1
  Charge), Gadget (+1, Attach).
- **Super-Villains:** Ra's al Ghul on top of seven of the other eleven. Defeated, one is a **trophy** beside you (its
  VP), and its Reward happens once. Its First Appearance hits what players have built: Allies returned, Equipment
  discarded, Charge lost.
- **Deck floor:** a destroy never takes your deck below 10 cards.
- **The end:** when the last Super-Villain is defeated, or the Line-Up can't be refilled. VP: printed VP (1; 2 from
  cost 6; 3 at 8), Super-Villains, your hero's line, VP cards (Green Arrow, Utility Belt, Invulnerability, Bizarro),
  −1 per Weakness. Ties to the most Super-Villains.

## The set

| Part | Cards |
| --- | --- |
| The Team, Gear, Powers, Corruption | 25 each (19 designs: 6 makers × 2, outlets, payoffs, 2 finishers, a VP card, a Location) |
| Bat-Family, Tech, Super Team, Monsters, Redemption, Black Market | 10 each (8 designs: two makers × 2, payoffs, an outlet, cards with both types, a Location) |
| For any deck (draw, thin, defend, Attacks on engines) | 20 (16 designs) |
| **Main deck** | **180** (140 designs) |
| Outside it | 10 heroes, 12 Super-Villains, 4 Origins (2 per player each), 2 Unknown Origins per player, 4 stacks of 8 |
