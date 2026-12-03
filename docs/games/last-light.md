# Last Light

A co-op climb in War of Light's world for 1 to 4 players (key `lastLight`, #564). The team fights real War of Light
villains and Super-Villains, building their decks from War of Light's own cards as they go. A **prototype**: it sits on
the More games shelf only, with a PROTOTYPE chip (the `prototype` field in `src/design/games.ts`), hue 315. It has a
solo test entry (1 to 4 seats). The plan it was built from is `A:\claude-work\lastlight-plan.md`.

## The user's rulings (2026-12-02 to 12-03)

- "i want us to build a like slay the spire esque game that uses war of light like cards and characters and stuff but i
  don't really want to use like just attack and blocking and stuff like that it feels too similar."
- After turning down an original-world pitch: "build me a war of light themed game use supervillains and villains and
  stuff as what we fight just figure out a way for us to deckbuild as we climb and like how we fight". This overrides
  the earlier "not DC" ruling.
- Not Slay the Spire: no node map, no intents, no energy or block, no relics.
- Everyone plays at once each round.
- Losing is "They get away" (below).
- You buy during fights.
- The first test is a short run of 3 fights.

## Rules as built

**The run.** The Ascent is dealt at the start and shown in the strip at the top. The short run (`LL_LENGTH = 'short'`
in `src/data/llFoes.ts`) is 2 tier-1 villains, then Krona or Relic. The data also holds the full 6-fight Ascent
(Sector II adds 2 tier-2 villains, then the Anti-Monitor), not switched on yet.

**The muster.** Commanders are dealt from one shuffle with no repeats: 2 offered each for 1 to 3 players, 1 each for 4.
There are 6 commanders, each with a 2-card starter kit in place of 2 Punches; the starting deck is 6 Punch,
2 Vulnerability and the kit. Calling your commander costs its real Power price, once; it then stays for the whole run.

**A foe.** Each foe has printed **Bonds**: feats the team must do within one round, in War of Light's own terms:
WILL (Power made by the team), CHAMPION (one player's Power), LIGHT (cards of a Corps), SPECTRUM (different colours),
the keyword counts (MADNESS, UNDYING, DEVOUR, RESURRECT, MILL, DELIRIUM, TITHE), STRIKE (Attack cards played) and RAID
(the Anti-Monitor's, adding up across rounds). Each Bond is TEAM (everyone adds up) or ONE (one player alone), and its
number is set by player count. A broken Bond stays broken; break them all and the foe is beaten. Each foe has a
**clock**: the rounds it gives you.

**A round.**

1. **Play, everyone at once.** Each phone plays its own hand: cards, Undying from the discard pile, the commander,
   buys from the shared Line-Up of 5. Spare Power goes into the Battery (CHARGE: 2 Power for 1 Charge). Press
   END ROUND when done; you can take it back until everyone is done.
2. **The reveal** (the host's phone). Buy claims are settled: the earliest claim wins, then seat order; the loser's
   Power comes back to the Battery as Charge. Met Bonds break. All broken: the foe is beaten. Otherwise everyone cleans
   up and draws 5, the 2 oldest Line-Up cards are swept and it refills (no more than 2 of a colour), and the clock
   ticks.
3. **The Reaction.** Every round the foe hits back with its own printed Attack, on your new hand. Each player answers
   with a Defense from hand (its real `defend` ops), a Shield for 1 Battery Charge, or takes it. A player with no
   choice skips it.

**They get away.** A villain that outlasts its clock escapes: no spoils, and it rides with the Super-Villain, whose
fight then carries its Reaction too. Only a Super-Villain outlasting his own clock ends the run.

**Super-Villains** add their First Appearance on arrival and a passive: Krona's Shared Clock (the team plays at most
[6, 10, 14, 18] cards a round), Relic's dark colours (every colour played last round goes dark: Power and plain text
still work, keywords don't, and they don't count for Bonds), the Anti-Monitor's Raid Boss (full run only).

**The Battery** is shared. It starts at 3 plus the number of players. Charge pays for Shield (1), OVERCHARGE (+1 round
on the clock, once a fight, 4) and, at the Respite, a reroll (1) or an extra thin (2).

**At each fight's start** the Line-Up is refilled to 5 and its ages reset, and a card of each colour the foe's Bonds
name is swapped in ("the light answers"), so no Bond is impossible.

**The Respite** after a fight, everyone at once:

1. Spoils (a beaten foe only): one player may take it as a **Weapon** card in their deck; otherwise it is a
   **Trophy**, Charge equal to its VP.
2. Pick 1 of 3 stronger cards (cost 4 or more in Sector I, 5 or more in Sector II; one is the next foe's colour).
3. Thin one card into your Crypt (a Weakness leaves the game).
4. Then everyone reshuffles their whole deck for the next fight.

## Rules the review fixed (#564)

- `last` (how many the last op did) carries into `then` frames, so "+1 Power for each" counts right.
- The Line-Up is refilled, and its ages reset, at each fight.
- Relic's dark list comes from every colour played, dark ones included (no flipping every other round).
- A foe's destroys don't set off your on-destroy hooks.
- Undo of END ROUND is refused once everyone is done.

## Design

- Cards run on a small interpreter (`src/utils/lastLight/ops.ts`) over War of Light's card op data. Only cards whose
  ops it runs are in the Line-Up (`llSupported`): no Ongoing, Location, Dredge or Black Lantern side yet. War of Light's
  engine and data (`src/data/dcWolCards.ts`) are untouched; the golden hashes hold.
- A card's pending ops are stored as paths into its data (`fx/2/then`), never the ops themselves, so Firebase holds
  only strings and numbers.
- **Concurrency.** Every move changes only `players[me]`. The host's phone runs `llHostStep` (begin the run, resolve
  the round, land the Reaction, the next fight), reading state through a ref with a busy guard.
- **Away players.** A player the host's phone has seen disconnected for more than 20 s is stood in for: done at
  END ROUND, take it at the Reaction, the first commander at the muster, Ready at the Respite.
- The room lives at `games/{roomCode}` like every game: no new Firebase path, no rules deploy.

## Files

- `src/types/lastLight.ts`: state.
- `src/data/llFoes.ts`: the foes (Bonds, clocks, Reactions), the sectors, the 6 commanders and kits, the card filter.
- `src/utils/lastLight/llLogic.ts`: moves and host steps; `ops.ts`: the card interpreter; `bonds.ts`: reading Bonds;
  `foes.ts`: Reactions and First Appearances; `llBot.ts`: a greedy driver for the tests (not a strategy). Tests beside
  them.
- `src/screens/LlLobbyScreen.tsx`, `src/screens/LlGameScreen.tsx`; `src/components/lastLight/` (the climb strip, foe
  stage, Bonds, team row, Line-Up, hand, ask sheet, reveal, muster, Respite, run end; `ll.css`, `llLook.ts`).

## Balance (untuned)

Numbers are a first pass. The greedy bot over 30 seeds wins about 22/30 solo and about 13/30 with 2 or 4 players;
villains escape often.

## Known gaps

- Super-Villains have no Reaction of their own.
- The card back reuses 'nightfall'.
- No leaderboard result (a `noResult` adapter).
- A Defense discarded at the Reaction doesn't set off Madness.
- "Resurrect from a foe's Crypt" uses your own Crypt.
- If the host's phone sleeps, the run stops until it wakes.
- Not yet seen on a real phone, or on two phones together.

## Next

A phone play test; Slice 2 Super-Villains (Parallax, Nekron, the Butcher, Agent Orange); the 6-fight run; tuning.
