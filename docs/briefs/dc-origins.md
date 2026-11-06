<!-- The brief for Claude Design (2026-11-06). Sent as one message, everything below the line, in the design project
     that already has the app's design context and the DC game's design system (Newsstand) and the Rework's (Direct
     Edition). Attachments, gathered in `Claude outputs/dc-origins-for-design/` (local): this page, design-context.md,
     dc-origins.md (the rules), cards.json (every card's real text). No questions round, as with the Rework and
     Blackest Night: design makes the calls and lists them.

     The user's follow-up (2026-11-06), after design's first answer gave it a new look the user didn't want: "Take the DC
     classic base set Newsstand look and adapt it to fit the needs of DC Origins. All the new screens, animations and
     everything should use the Newsstand we're using now as the base, building on top of it for anything new. It should
     still be a new game on Home. Like how we added Threshold and the rest to Newsstand for Blackest Night, do something
     similar for all of these screens. The draft, all animations, choice screens and any screen that takes us away from
     the main play cards, the rack or watching someone's turn should be super visually exciting and really emphasised."
     So "The look" below is replaced: Newsstand, with new parts drawn in its style (as Blackest Night's were), and a Home
     box of its own. -->

---

# Brief: DC Origins, a new superhero deck-building game

I'm adding a new game to Party Games: **DC Origins**, for **2–5 players**, on the **More games** shelf of Home. It runs
on the same engine as the DC Deck-Building Game and the Rework, and plays a lot like them: buy cards with Power, defeat
a stack of Super-Villains, and the most VP wins. What's new is that **a deck is an engine you build on the table over
the game**. A Team of heroes stays in front of you, Equipment is attached to them, Charge builds up on your Super
Hero, and Weaknesses become fuel. The screens have to show that engine at a glance, on your phone and on everyone
else's.

**Don't ask me anything. Make every call yourself, the way you think is best, and design all of it in one go.** List
each call you made at the end, with one line of why, so I can change any of them later.

## The look

Give DC Origins **its own look**, clearly apart from the DC game's Newsstand and the Rework's Direct Edition. It can
build on either of them, or be a superhero theme of your own. It needs **its own Home box**: a lamp hue (the free ones
are around 170, 240 and 310; say which games yours sits near), an emblem and a card back. There's no art yet: the
card pictures come later, square, one per card, so leave a square picture area on every card face and show it empty
or as a placeholder.

## The game (the rules in full: `dc-origins.md`; every card's text: `cards.json`)

- **Four engines, one per card type.** Each card type has a keyword and a colour of its own.
  - **Heroes · Ally.** When you play an Ally, its text happens, then you may put it **on your Team**. The Team has 3
    slots (cards can add a fourth or fifth). An Ally on the Team stays there from turn to turn, and its **Ally —**
    ability works every turn. Joining a full Team means discarding one. Cards can **return an Ally to your hand** so
    you can play it again.
  - **Equipment · Attach.** When you play it, its text happens, then you may attach it to your **Super Hero (carries 2)**
    or to **an Ally (carries 1)**. Attached, its **Equipped —** ability works. When an Ally leaves the Team, its
    Equipment goes with it.
  - **Super Powers · Charge.** **+N Charge** goes on your Super Hero and **stays between turns**, up to 6. Cards
    **spend** it ("Spend 2 Charge: …"), and **Charged —** lines work while you have 3 or more.
  - **Villains · Corrupt.** **Corrupt —** you may gain a Weakness (a −1 VP card into your discard pile) for a bonus.
    Other Villains turn Weaknesses into value (destroy one to draw two, Power for each one).
- **Six hybrids**, where two engines meet, each with a new action the screens must show:
  - **Bat-Family:** Equipment **moves** between holders.
  - **Tech:** Equipment holds **its own Charge**, up to 4 on each.
  - **Super Team:** **Allies carry Charge**.
  - **Monsters:** Weaknesses turn into Charge.
  - **Redemption:** Weaknesses go **under** an Ally, out of the deck; some Villains can be Allies.
  - **Black Market:** Weaknesses pay for Equipment.

  A few cards have **two types** (Power Ring is an Equipment and a Super Power).
- **Once per turn:** abilities on the table (Allies, Equipped, Locations) can be used once each turn, so the player
  needs to see what's ready and what's used.
- **The start of your turn:** "at the start of your turn" abilities pay out first, before you play a card. This is
  the moment the engine you built works for you; it deserves a beat.
- **Stays.** Locations (and two Origins) stay in front of you for the game.
- **Unknown Origin:** everyone starts with **two** in a 10-card deck (6 Punch, 2 Vulnerability). When you play one you
  get +1 Power, or you **pay 3 Power to transform it**: you choose any of the **four Origins** (Teen Titan, Wayne Tech
  Prototype, Kryptonian Birthright, Chemical Bath), and it goes into your hand. Choosing the same one twice goes all in
  on one engine; two different ones start a hybrid. This choice is the start of every player's plan.
- **Heroes:** ten, one per archetype, drafted before the first turn (players + 1 drawn, pick in turn, the first to pick
  plays last). Each has an ability and an **end-of-game scoring line** (up to 5 VP).
- **The Line-Up:** five cards, as in the DC game. Beside it are **four stacks always for sale at 3**: Sidekick (Hero),
  Henchman (Villain), Kick (Super Power), Gadget (Equipment). Then the **Super-Villain** stack: one Super-Villain at a
  time, a **trophy** when defeated (it goes beside you; its **Reward** happens once). Its **First Appearance** hits
  everyone's engine: return an Ally, discard an attached Equipment, lose Charge, gain a Weakness.
- **Attacks and Defense** as in the DC game. Several Attacks hit engines (return an Ally, discard an Equipment, lose 2
  Charge).
- **The end:** the final count per player. It's made of printed VP, trophies, the hero's scoring line, VP cards (Green
  Arrow, Utility Belt, Invulnerability, Bizarro) and −1 per Weakness. Show the breakdown.

## Design all of this

1. The Home box: lamp, hue, emblem, card back, name treatment.
2. The lobby: 2–5 players, the room code to read out, host start.
3. The hero draft (ten heroes, ability and scoring line readable, the pick order).
4. **Your turn**: your hand, the Power you have, your **Charge**, your **Super Hero with its two Equipment slots**, your
   **Team (3–5 slots)**, each Ally with its Equipment, Charge and Weaknesses under it, and your Locations. It has to
   fit at 375 × 667 with a full engine (five Allies, seven Equipment, Charge on several cards).
5. Playing an Ally: join the Team or not; a full Team (make room).
6. Attaching: choose the holder; a full holder.
7. Charge: the bank, gaining it, spending it (how much), the Charged state shown on cards in hand and on the table.
8. Corrupt: the choice to take a Weakness, and the Weakness arriving.
9. Unknown Origin: playing it, paying 3 to transform, choosing one of the four Origins.
10. Using an ability on the table (once per turn): ready, used, and the costs (discard a card, spend Charge, return an
    Ally).
11. The start-of-turn payout.
12. The hybrid actions: an Equipment moving, Charge on an Equipment or an Ally, a Weakness going under an Ally.
13. The Line-Up, the four stacks, the Super-Villain, buying and defeating; a trophy and its Reward.
14. Cards at every size (hand, Line-Up, table, read in full) with type (two for a dual card), cost, VP, keywords, the
    **Ally —** and **Equipped —** sections, and Charge or Weaknesses on them.
15. Watching another player's turn, with 2–5 seats on the strip at 375 wide, and **looking at another player's engine**
    (their Team, Equipment, Charge) at any time.
16. Attacks and First Appearances that hit engines (an Ally knocked back to the hand, an Equipment discarded, Charge
    lost), and Defense.
17. The end: the final count and the VP breakdown.
18. Your cards (hand, deck, discard), the log, the menu, leaving.
19. Anything else the game needs that I haven't listed.

## Fixed

- Portrait phones at 430 × 932, 390 × 844 and 375 × 667, filling the screen, never a fixed 375 width.
- No page scrolling on play screens.
- Clear of the notch and home indicator.
- Tap targets at least 44.
- Every animation has a reduced-motion version.

## Deliver

A complete handoff in one go, in the same form as the DC, Justice League Dark and Rework handoffs:

- every screen and state, drawn at all three sizes;
- the motion for each moment, with timings and reduced-motion versions;
- every drawing as its own SVG (Home box, emblem, card back, the keyword and type marks, Charge, a Weakness under a card);
- a README spec giving tokens, sizes, type and behaviour, then the list of calls you made.
