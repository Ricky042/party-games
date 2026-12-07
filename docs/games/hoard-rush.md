# Hoard Rush

A light party game for 2–8 players in two teams, about 25 minutes. Everyone drafts rooms and gear; each team builds
a hidden dungeon from its rooms on a blocky grid and kits out its hero; then the two heroes run each other's
dungeons **turn by turn, one room per turn**, each team steering its own hero together. You score for every point of
damage your dungeon deals the enemy hero and for every treasure your own hero grabs. The best moment: watching the
other team walk into your spike pit.

## Where it comes from

The user and a friend talked it through (2026-12-07, screenshots in the chat). What they settled, in their words
where it matters:

- A party game, 2–8 players, **two teams**. "Each team builds a little hidden dungeon with traps, treasure,
  monsters", and "you take turns running the others' dungeon".
- **An MTG-style draft**: "a pack of 10 cards or whatever and you take one and pass to the next player". **Every
  player drafts.** Cards are **rooms** ("rooms are better" than loose traps), plus gear for your hero.
- **Prebuilt rooms, your own shape**: "a minecraft dungeon ... got the prebuilt rooms but not the shape", on "a
  blocky grid".
- **The run is played, not automated**: "the whole team controls one dude and you take 1 turn to move 1 step".
- **Gear counters**, kept simple: a sword, a shield, a key, a mirror. Matching gear to a monster is "more of a bonus
  interaction", not a hard lock, so a team without the right item takes the damage and moves on.
- **Damage you deal is your score** (the friend's "hp taken is stored as" points).
- "I don't want it to be too heavy." "You build your little dungeon and it's hype with your boys", "hype when a
  brother falls into your spike pit".

Left out to stay light: the friend's second currency ("blood gold", 5 HP to 1 gold, to buy cards). Drafting does that
job. It could come back as a variant.

Two earlier drafts the same day (a Magical Athlete-style race, then a real-time crew raid) were dropped.

**State (2026-12-07):** the rules are not settled: the user is thinking the full game through ("these were just thoughts", keep
it simple; a cut-down version is in the chat). What is built is a **dungeon builder prototype** (below). Every number
in the design is Claude's first call.

## The dungeon builder prototype (/#/dungeon-lab)

The user asked for "a prototype dungeon builder ... very visual and very detailed and beautiful, feeling more like a
mobile game ... no rules, just build", as a stepping stone to the game. Reached from Development tools › Motion labs.

- **The board:** a 7 × 7 isometric diorama on a floating earth slab. Every cell is rock or dug out; a dug cell holds
  one prop. Rock standing in front of a room is cut down (a dollhouse cutaway) so rooms stay in view; the walls
  button raises them all. Walls facing a room are brick and some carry a torch; floors are flagstones with shading
  under walls; lights (torches, braziers, crystals, the hoard, portals…) glow over the board.
- **Tools** (the tray): Shape (Dig, Rock, Clear), Traps (Spike Floor, Pit, Flame Vent), Beasts (Goblin, Skeleton,
  Slime, Ogre, Spider), Loot (Chest, Mimic, The Hoard, Crystals), Magic (Entrance, Portal, Fountain, Altar),
  Decor (Brazier, Barrels, Bones, Pillar, Banner, Mushrooms). Drag to paint; placing on rock digs it too. Each
  placement drops in with a bounce and a ring; digging throws rubble.
- **Five looks:** Torchlit Keep, Crystal Caverns, Overgrown Ruins, Molten Forge, Frozen Crypt: stone, light, top
  dressing (crystals, moss and vines, lava seams, snow) and the air (embers, motes, fireflies, ash, snow).
- **Buttons:** turn the view (four quarter turns), walls up/cut, undo (per stroke), Surprise me (a random connected
  dungeon, cascading in), Start over (the hand-laid starter dungeon).
- Saved on the phone only (localStorage `dungeon-lab-v1`). Code: `src/components/dungeon/` (model with tests,
  looks, props, Board) and `src/screens/DungeonLab.tsx`.

## A game: 3 rounds

Each round: **Draft → Build → Run → Score.** Your dungeon **stays and grows**: after round 1 you keep it, add the new
rooms and may rearrange anything, which matters because the other team has now seen part of it.

### Teams

Two teams, any split: 1 v 1, 2 v 1, 4 v 4. Uneven is fine because each team drafts the same number of cards and
builds with the same caps; a bigger team is just more voices.

### 1. Draft (MTG style, every player)

- Packs are dealt and passed around **the whole table, both teams mixed**, so you can take the card that would wreck
  you. Each pick goes into your team's pool.
- **Each team takes 8 cards a round.** Each player picks 8 ÷ team size (rounded up); with a smaller team, its
  players pick more often. A pack is 8 cards; when a player's picks are done, packs skip them.
- Cards are **Rooms** (traps, monsters, treasure, tricks) and **Gear** (for your hero). Each card shows its door
  shape, its effect and a tiny picture.

### 2. Build (2 minutes, the whole team on its phones at once)

- **The grid:** 5 × 5 in round 1, 6 × 6 in round 2, 7 × 7 in round 3. The **Entrance** is fixed on one edge. Place the
  **Vault** (the Hoard) anywhere.
- **Rooms** are square tiles with doors on some sides (dead end, corridor, corner, T, cross). Tap a room, tap a
  square, tap again to rotate. Doors only connect where both sides have one.
- **Plain corridors are free and unlimited**, so any drafted room can be fitted in.
- **Up to 6 rooms** in round 1, 9 in round 2, 12 in round 3 (unused room cards are kept for later rounds).
- **One rule:** the Vault must be reachable from the Entrance. The phone lights the route and won't lock a dungeon
  without one.
- **Kit your hero:** choose your **hero** (round 1: one of 2 dealt) and carry **up to 3 gear**. Spare gear is kept.

### 3. Run (turn by turn, both runs at once)

- The two heroes enter the enemy dungeons. Turns **alternate**: Team A's hero moves one room, then Team B's, and so on.
  Everyone watches both runs.
- **On your turn,** you see the room you're in and its doors. Choose one: walk through into the next room. It flips,
  and what's there happens. Rooms you've seen stay on your map.
- **Steering together:** every teammate can tap a door to suggest it (arrows show who wants what). The **Torchbearer**,
  who changes every turn, makes the final tap. 20-second clock; if it runs out, the most-voted door is taken.
- **Using gear** is a tap before or as you enter a room ("use the Torch to peek", "raise the Shield").
- **The run ends** when the hero reaches the Vault (grab the Hoard), dies (0 HP), or after 12 moves.

### 4. Score

| Your team scores | Points |
| --- | --- |
| Each point of damage **your dungeon** deals the enemy hero | 1 |
| The enemy hero dies in your dungeon | +5 |
| Each treasure **your hero** carries (from rooms, kills and bonuses) | as shown |
| Your hero reaches the Vault | +10 |

Heroes have **20 HP** and heal fully each round. Most points after 3 rounds wins.

## Heroes (6)

Each team picks one of 2 dealt in round 1 and keeps it.

| Hero | Perk |
| --- | --- |
| Knight | Starts each round with a free Shield. |
| Rogue | Sees what kind of room (trap, monster, treasure, trick) is behind each door before choosing. |
| Barbarian | 28 HP instead of 20. |
| Wizard | One Fireball a round: kill any monster before entering its room. |
| Cleric | Heals 2 HP every time she enters an empty corridor. |
| Treasure Hunter | +1 to every treasure she picks up. |

## Gear (9)

Gear counters are bonuses: without the right item you take the hit and move on.

| Gear | What it does |
| --- | --- |
| Sword | Kill a monster you meet: you still take its hit, but take its bounty. 3 uses a round. |
| Shield | Block the next hit completely. 2 uses a round. |
| Torch | Peek into the room behind a door before choosing. 3 uses. |
| Key | Opens Locked Doors and Treasure Chests; makes a Mimic harmless (and you keep its loot). |
| Mirror | Medusa can't hurt you, and you take her gaze: your next monster is turned to stone (killed). |
| Rope | Pits and falling floors do no damage. |
| Potion | Heal 6. One use. |
| Boots | Once a round, move two rooms in one turn. |
| Lucky Charm | The first trap each round misses you. |

## Rooms (24)

**Traps** (damage scores for the owner):

| Room | Effect | Countered by |
| --- | --- | --- |
| Spike Pit | 5 damage. | Rope: none. |
| Arrow Hall | 3 damage. | Shield. |
| Rolling Boulder | 4 damage, and you're pushed back to the last room. | Shield. |
| Flame Jets | 4 damage. Shields don't work. | — |
| Poison Gas | 2 damage now and 1 at the start of each of your next 3 turns. | Potion ends it. |
| Collapsing Floor | **The owner chooses live:** 3 damage, or drop back to the Entrance. | Rope: none. |
| Blade Corridor | 2 damage each time you walk through it (it stays dangerous). | Shield. |

**Monsters** (a hit when you enter; a Sword kills it for its bounty):

| Room | Hit | Bounty | Bonus |
| --- | --- | --- | --- |
| Goblin | 2 | 2 | — |
| Skeleton | 3 | 3 | — |
| Ogre | 6 | 5 | — |
| Mimic | 3, and steals 2 of your treasure | 4 | Key: no hit, and you take its loot. |
| Medusa | 5 | 5 | Mirror (above). |
| Slime | 2, and 1 more in the next room you enter | 2 | — |
| Dragon (max 1 per dungeon) | 8 | 10 | Sword kills it only if you also blocked with a Shield. |
| Vampire | 4, and the owner scores double for it | 4 | — |

**Treasure:**

| Room | Effect |
| --- | --- |
| Gold Chest | 3 treasure (needs a Key, or 2 damage to bash it open). |
| Gem Pile | 2 treasure. |
| Fountain | Heal 5. |
| Armoury | Draw a random gear for this run. |

**Tricks:**

| Room | Effect |
| --- | --- |
| Locked Door | Can't pass without a Key, or take 3 damage to break it. |
| Portal | Takes you to a random room of the dungeon you haven't seen. |
| Dark Room | Its doors don't show; you pick a side blind. |
| Gamble Room | **The owner secretly picks** one of two chests: one holds 4 treasure, the other 4 damage. You choose. |
| Mirror Maze | You come out a random door. |

Packs are dealt from all 24 rooms (two copies of each, one Dragon) and the 9 gear (two copies each), shuffled.

## The fun bits to get right on the phone

- **Reveals:** each room flip is a moment: a quick blocky animation, the damage number in big type, the owner team's
  phones cheering ("Spike Pit got them for 5!").
- **Owner choices live** (Collapsing Floor, Gamble Room): the defending team gets a 10-second pick, which keeps them
  playing while they watch.
- **The dungeon map** is the whole screen, blocky and chunky (a voxel/tile look), with your hero as a big figure.
  Defenders see their whole dungeon with the enemy hero walking through; runners see only what they've revealed.
- **End of round:** both dungeons shown fully lit, with each hero's path traced and the biggest hit flagged.
- Its own world and look: torchlit, chunky, a bit silly; not Home's.

## Building it

1. **Rules engine** (`src/utils/hoardRush/`): draft (pack passing at uneven team sizes), the grid and door matching,
   the path check, the run (moves, rooms, gear, heroes, owner choices), scoring. Pure functions, tests per card.
2. **Screens:** lobby (teams), draft, build, run, round end, game end. Visual-check at 430/390/375.
3. **Bots:** a drafter (by card rating), a builder (Vault far, traps on choke points, a treasure as bait), a runner
   (peeks, prefers the unseen side, uses gear on matching cards).
4. **Tuning:** room counts, HP, damage and bounties so a good run reaches the Vault about half the time.
5. Tutorial and Helper tips later.

## Open (Claude's calls, the user may overturn)

- The name **Hoard Rush** and the fantasy world.
- 3 rounds with the dungeon growing (vs one long round).
- Both runs at once, alternating turns (vs one team running while the other watches).
- 8 cards a team a round; room caps 6/9/12; 20 HP; the Torchbearer rotating with a 20-second vote.
- The friend's "blood gold" shop, left out to keep it light; a possible variant.
