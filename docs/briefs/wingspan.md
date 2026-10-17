# Brief for Claude Design: Wingspan Pocket, its own world

How to use this: start a new design session with the "Party Games" design system selected. Paste
`docs/design-context.md`, then **Message 1** below. When the questions are answered, send **Message 2**. Stop there
until a direction is chosen; the later stages are at the end.

Every card named here is real (from `src/data/wingspanCards.ts`, checked against the rulebook), so nothing drawn
needs redoing when the data arrives.

---

## Message 1: the brief

I'm designing a new game for the app described above: **Wingspan Pocket** (Stonemaier Games, 2026), the small
card-only version of Wingspan. Like 7 Wonders Duel and Harmonies, it is to have **its own world**: its own materials,
colours, type and motion. The house look (the lamplit table, Bodoni, the single lamp colour) does **not** have to be
followed inside the game. Treat the design context as a description of the app this lives in, and of the rules that
still apply (listed under "What must stay"). Its Home box and Create room keep the app's look, with lamp hue **85**
(a wheat gold).

**No borrowed artwork.** Don't reproduce the published game's bird paintings, its food icons, its card frames or its
logo, or imitate its watercolour style. Birds are real animals, so they may be drawn, but in a style of your own
(a line, a silhouette, a field mark); a card must also read with no picture at all, since there are 106 of them.
The five foods need marks of your own.

**The game, so you know what the theme is.** Each player attracts birds to a row in front of them, their
**Flock**. The cards are double-sided: one side is a **bird**, the other is **food** (one food, or two of which it
pays as either). Cards you hold stay whichever way up you took them. On your turn you do one **Nest action**:

- **play a bird** from your Reserve (the cards you hold), paying its cost in food cards and eggs (any two food
  cards can stand in for one food you lack), and add it to the right-hand end of your Flock;
- **draw two cards**: face-up birds, the top card of a food deck, or one of each;
- **lay up to three eggs**, each on a different card that has room (a bird holds as many as its egg limit, the Nest
  holds three).

Then you **activate your birds' brown powers, left to right**, a marker stepping along the row; each is optional.
That is the heart of the game: an engine you build and then run every turn, which gets longer and better as the
Flock grows. **Green powers** are always on during your turn (a bird's cost goes down, a food counts as any food).
The game ends when someone has **six birds**; everyone then has had the same number of turns. Score: the birds'
printed points, one per egg, one per card tucked under a bird, and (advanced play) the goals. Calm, clever,
satisfying; you watch other players' engines run. Two to five players, about 30 minutes.

**What each player has.**

- **A Flock:** their **Nest card** at the left (holds up to 3 eggs), then up to **six birds**, left to right, in
  the order played. Each bird shows its eggs (0 up to its limit) and how many cards are tucked under it.
- **A Reserve:** the cards they hold, some food-side up and some bird-side up, face up on the table (not secret).
  No limit; often 4 to 10, sometimes more.
- **A marker** that steps along the Flock while their powers run.

**What's shared.**

- **The Supply:** four decks, food side up, each with one bird face up beside it. A face-up bird taken is replaced
  at the end of the turn from its own deck, so the row of four birds can have gaps for a moment.
- **A discard pile** (food side up) and the eggs.
- **Advanced play only: the goal display**, with two goals, each "1 point per egg on birds that ...". Real goals:
  "[invertebrate] in cost", "wingspan ≥ 66 cm", "beak pointing left", "worth 4 or more points", "at least 1 card
  tucked behind it", "worth more points than all birds to its left". We are building advanced play, so draw it.

**A bird card.** Every bird has: a **name** (some long: "Scissor-tailed Flycatcher", "Turquoise-browed Motmot");
a **cost** (one to four icons: an egg and/or foods, some "any food"); **points** (0 to 7); an **egg limit** (0 to 3);
a **wingspan** in cm (5 to 303, which hunting powers and goals read); a **beak direction**, left or right (goals
read it); a power, **brown or green**; and, on its back, its food. The five foods: **invertebrate, seed, fish,
fruit, rodent**, plus an **any food** mark. Each needs its own mark, not only a colour.

**Powers are written in icons with a few words**, so they need a small icon language: draw a card (a specific
food, any food, a bird, any card), tuck a card under this bird, discard (an egg, a food, a bird), lay an egg, hunt
(look at the top card of a food deck; if the bird on its back is under 100 cm, tuck it), an arrow ("pay this to get
that"), "or", and "all players". Real powers, all to draw with:

- **Bald Eagle** (6 points, egg limit 1, 203 cm, cost egg + fish + rodent): discard a fish → lay an egg.
- **Barn Swallow** (1 point, egg limit 2, 38 cm, cost 2 invertebrates): draw an invertebrate, tuck a bird.
- **Snowy Owl** (6 points, egg limit 2, 138 cm, cost egg + 3 rodents): hunt under 100 cm.
- **Common Starling** (2 points, egg limit 2, 38 cm): discard an egg → draw 2 cards of any kind.
- **Pileated Woodpecker** (3 points, egg limit 1, 74 cm): lay an egg, and all players lay an egg.
- **Black Kite** (green, 3 points, 137 cm): ignore 1 rodent in bird costs.
- **Atlantic Puffin** (green, 4 points, 53 cm): fish in powers count as any food.
- **Blue Jay** (4 points): copy the rightmost brown power of the player to your left.

**The screens** (all in scope eventually; only two now):

1. **Lobby:** the room code, two to five seats and who is away, the advanced-goals switch, Start, Leave.
2. **Your turn, choosing:** your Flock, your Reserve, the Supply, the goals; the three Nest actions.
3. **Paying for a bird:** pick the food cards and eggs that pay its cost, including two-for-one, with green powers
   applied and the remaining cost shown.
4. **Running your Flock:** the marker on each brown bird in turn; do it or skip it; a choice when a power asks
   (which food, which deck, which card to tuck, where to lay).
5. **Someone else's turn:** their action and their Flock running, as it happens; "all players" powers that give you
   something too.
6. **A card read in full**, and another player's Flock and Reserve, looked at.
7. **The end:** each player's points by source (birds, eggs, tucked cards, goals) and the winner.

**What must stay** (whatever the world looks like):

- Portrait phone, 375 × 812; it must also work at 375 × 667. No page scrolling. Clear of the notch (about 47 px)
  and the home indicator (about 34 px).
- The lobby shows the room code large enough to read aloud, every seat and who is away, and one obvious way to start.
- On your turn your whole Flock (Nest plus six birds) is visible at once, each bird's eggs and tucked count
  readable. Your Reserve can be ten or more cards and stays reachable without leaving the screen. The four Supply
  birds and the four food decks' top cards are visible.
- A bird's cost, points, egg limit and power can be read without opening it, at least on the card being chosen.
- You can always tell which seat is yours and whose turn it is, at a glance, by more than colour.
- Text meets ordinary contrast; nothing important is said by colour alone (brown and green powers included).
- Motion will be CSS only, played once on an event, with a reduced-motion version. (Not needed yet.)
- The working parts in the design system (room code, player token, buttons, sheets) may be used where they suit the
  world and restyled or replaced where they don't. Say which you replaced.

**Out of scope for now:** screens 3 to 7, motion, written specs, component code, tablet or landscape layouts, the
app's Home screen, the solo Automa, bots, and any other game.

**Before drawing anything, list the questions you need answered, and wait for my answers.**

---

## Message 2: directions (send after the questions are settled)

Show me **three directions** for the game as a world. For each one, two rough frames at 375 × 812:

1. the **lobby**, with three players seated, one empty seat, advanced goals on, room code K7Q M2X;
2. **your turn**, mid-game, choosing your Nest action. Your Flock: the Nest (1 egg), Barn Swallow (1 egg,
   1 tucked card), Common Ostrich (2 eggs), Bald Eagle (no eggs). Your Reserve: food cards fish, rodent,
   seed/invertebrate, fruit; bird cards Snowy Owl and House Wren. The Supply's birds: American Robin, Osprey,
   Great Tit, Roseate Spoonbill; the decks' top foods: invertebrate, seed/fruit, fish, rodent. Goals:
   "[invertebrate] in cost" and "wingspan ≥ 66 cm". The other two players have 3 and 4 birds.

Make the three genuinely different places, not three colourings of one layout. As starting points, to take or
leave: a birder's field notebook (pencil, field marks, a checklist, the Flock as a day's sightings); a natural
history drawer (specimen labels, pinned cards, a cabinet of trays); a garden feeder at first light (a window, a
feeder the Supply hangs from, the Flock as a branch). A direction of your own is welcome in place of any of these.

Rough means the idea and the layout, not finish. For each direction give: a name, two sentences on the world, its
palette and type in one line, and what it does differently on the turn screen. No other screens, no states, no
motion, no code, no written spec. **Then stop** and wait for me to choose.

---

## Later stages (don't send yet)

- **Stage 3, the screens:** the chosen direction drawn for all seven screens, real content, 375 × 812, plus a
  375 × 667 frame for any screen that gets tight. No code, no spec.
- **Stage 4, the spec:** one page for a developer: new colours, type and sizes; each screen's layout as measurements;
  each state in a sentence; the decisions made.
- **Stage 5, motion:** what moves, on what event, how long, which easing, and its reduced-motion version. At least:
  a bird played, a card drawn, an egg laid, a card tucked, the marker stepping along the Flock, the Supply refilling,
  the sixth bird landing.
- **Stage 6, artwork:** each new drawing as SVG on its own (the five food marks and any food, the power icons, egg,
  points and wingspan marks, the Home emblem and its small version, the card back). SVG only, no screens.

What comes back to the repo after each stage: exported frames, the spec page, and SVG files, in
`design_handoff_party_games/final_A/wingspan/`. Claude Code builds from those.
