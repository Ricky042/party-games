<!-- The brief as sent to Claude Design (the user's call, 2026-11-04: no questions, design makes every call). Its attachments
     are gathered in `Claude outputs/dc-rework-for-design/` (local): this page, design-context.md, dc.md, dc-rework.md,
     cards.json, dc-jld-pack.zip (the Newsstand handoff), dc-jld-handoffs.zip (final_A/dc-jld and dc-jld-2), screenshots/
     from the Rework lab. -->

# Brief: the Rework, a new superhero deck-building game

I'm adding a new game to Party Games, the phone app described in the attached `design-context.md`: **the Rework**, the owner's own superhero deck-building game for **2–6 players**. It's a game of its own, on the **More games** shelf of Home. It's related to the app's existing DC Deck-Building Game but is not part of it: its rules, its players' needs and its look are its own.

**Don't ask me anything. Make every call yourself, the way you think is best, and design all of it in one go.** List each call you made at the end, with one line of why, so I can change any of them later.

## The look

Give the Rework **its own look**. Two ways are fine; pick the one you think is best:

- build on the DC game's comic-book look, "Newsstand" (all in the attached `dc-jld-pack.zip`; Justice League Dark's night version in `dc-jld-handoffs.zip`), reworked so the Rework is clearly its own game; or
- a different superhero theme of your own.

Either way it must read as a superhero card game, work at a glance on a phone, and carry the new mechanics clearly. It also needs **its own Home box**: a colour (lamp) and hue, an emblem and a card back. Every hue on Home's colour wheel is taken, so choose the one you think works best and say which games it sits close to. Today it borrows the DC game's box as a stand-in.

## The game

The full rules and every card's real text are in the attached `dc-rework.md` and `cards.json`. Buy cards with Power, defeat a stack of Super-Villains, most VP wins. What players need:

- **No heroes.** Each player starts with 6 Punch, 2 Vulnerability and two **Backstories**, drafted before the first turn: three dealt each, keep one, pass two to the left, keep one of the two you receive.
- **The Pack** is the market: 2 cards per player (4 to 12), face up, and it **doesn't refill**. A bought card leaves a gap until the Pack is empty, then a new Pack is dealt. At the start of your turn, with half or less left, you may clear it and deal a new one.
- **Five power sources**, like colours: Street, Science, Cosmic, Magic, Metahuman, and Colourless. Every card has one; bridge cards have two neighbours on a wheel (Street → Science → Cosmic → Magic → Metahuman → Street). A card shows **0–2 pips** of its source beside its cost. **Each card you play gives a pip of its source for the turn, and each matching pip takes 1 off a card's price.** Players need to see a card's source and pips at every size, which sources they've played this turn, and the price now.
- **Subtypes:** Hero, Villain, Equipment, Super Power, Location, in every source.
- **Transform:** two-sided cards. While one is in play you may pay its Transform cost to flip it for good (Bruce Wayne becomes Batman); the back works from the next time it's played. Some effects flip cards back.
- **Keywords** (15): Transform, Rally, Duo, Attack, Defend, plus two per source:
  - Street: Training (+1 counters, up to 3, kept all game), Mimic (copy a Pack card's text);
  - Science: Deploy (stays in play; discard a card each turn to keep it), Mod (attaches to an Equipment for good);
  - Cosmic: Rampage X (a bonus once your Power this turn reaches X), Conquer (a bonus when you defeat a Super-Villain);
  - Magic: Corrupt (take a Weakness for a bonus), Ritual (set aside, works at the start of your next turn);
  - Metahuman: Accelerate (also play the top card of your deck), Mutate (choose one of two; both with another Metahuman card played).
- **Super-Villains:** one a turn, each with a First Appearance attack on every player when it's revealed. There are 6, 8 or 10 by player count. One (Hush) can only be defeated with a transformed card in play. The game ends when the last is defeated, or when the main deck can't deal a new Pack.
- **Attacks and Defend:** an Attack hits each foe; each may discard one Defend card from their hand to ignore it.
- **The end:** VP of every card owned (the face showing for transformed cards), Weaknesses −1, ties to the most Super-Villains. Show a VP breakdown per player.

**What's built now** is in `screenshots/`. It's the DC game's screens with words standing in for the new mechanics. Use it to see the flow; replace all of it.

## Design all of this

1. The Home box: lamp, hue, emblem, card back, name treatment.
2. The lobby: up to six players, the room code to read out, host start.
3. The Backstory draft.
4. Your turn: your hand, playing cards, the Power you have, the pips you've played, your cards in play (including Deployed cards, Rituals set aside and Locations).
5. The Pack at 4–12 cards with its gaps, the Kick stack, the Super-Villain, buying and defeating; a new Pack arriving; clearing it.
6. Cards at every size (hand, Pack, table, read in full) with source, pips, price now, subtype, VP, keywords, Training counters, attached Mods, and both faces of a Transform card.
7. Transform: starting a flip, showing a card can flip, the flip, and flipping back.
8. Watching another player's turn, with 2–6 seats on the strip at 375 wide.
9. Attacks and Defend; a Super-Villain revealed and its First Appearance; every choice a card asks for (Corrupt, Mutate, Mimic, upkeep, discards).
10. Moments for Accelerate, Mimic, Rampage, Conquer, Corrupt and Mutate, where they need one.
11. Hush's "can't defeat yet" state.
12. The end: the final count and the VP breakdown.
13. Your cards (hand, deck, discard), another player's cards, the log, the menu, leaving.
14. What each player is shown as, with no hero: seat, name, and anything that stands in for the DC game's hero emotes.
15. Anything else the game needs that I haven't listed.

## Fixed

- Portrait phones at 430 × 932, 390 × 844 and 375 × 667, filling the screen, never a fixed 375 width.
- No page scrolling on play screens.
- Clear of the notch and home indicator.
- Tap targets at least 44.
- Every animation has a reduced-motion version.
- The card art is square pictures, one per card (generated; the owner is picking them).

## Deliver

A complete handoff in one go, in the same form as the DC and Justice League Dark handoffs:

- every screen and state, drawn at all three sizes;
- the motion for each moment, with timings and reduced-motion versions;
- every drawing as its own SVG (Home box, emblem, card back, marks, pips);
- a README spec giving tokens, sizes, type and behaviour, then the list of calls you made.
