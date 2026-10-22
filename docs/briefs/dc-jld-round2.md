# Brief for Claude Design: Justice League Dark, round 2 (watching, the play screen, motion)

Justice League Dark is built from your "Ritual Circle" handoff (`final_A/dc-jld/`) and played on phones. This round
asks for three new things and a proper drawing of the pieces the build added without a design. Stages, one message
each, stopping between them: Message 1 (the brief and your questions), Message 2 (directions), Message 3 (the
screens), Message 4 (the motion), Message 5 (the spec), Message 6 (drawings, only if needed).

## Before the first message

Build the pack: `powershell -File tools/dc-jld/design-pack-round2.ps1` writes
`design_handoff_party_games/dc-jld-round2-pack.zip` (local only). Open the DC project in Claude Design, attach the
zip, then paste Message 1. The pack holds:

- `handoff/`: your round 1 handoff as you sent it (README, the three HTML pages and their files, the SVGs);
- `code/`: the screens and motion as built (`JldViews.tsx`, `Views.tsx`, `CardFace.tsx`, `LineUp.tsx`, `Hand.tsx`,
  `jldMarks.tsx`, `tokens.ts`, `DcGameScreen.tsx`, `motion/beats.tsx`, `motion/pieces.tsx`, `motion-dc.css`);
- `dc-jld.md` (the rules as built, "Screens as built" and the fixes since) and `dc.md` (the base set);
- `design-context.md`: the app around it;
- `art/`: a few of the real card pictures;
- the real card data: `jld-cards.json`, `jld-nemeses.json`, `jld-characters.json`.

---

## Message 1: the brief

Justice League Dark is now built from your "Ritual Circle" handoff and played on phones. The attached `code/` is
the code as it stands, and `dc-jld.md` ("Screens as built", then the dated paragraphs after it) says where the build
moved on from your frames. **Please design against the code, not the handoff.** Keep the night edition: its tokens,
type, marks, the Newsstand parts.

**What changed since your handoff** (each from playing it on a phone):

1. **Card faces are a solid mid shade of their type's colour** (hero blue, villain red, Super Power orange, Location
   pink, Equipment grey, Weakness green, Starter yellow; `typeTint` in `tokens.ts`), in both sets.
2. **Card text is drawn line by line**, each printed line its own paragraph, the keyword ("Attack:", "Defense:",
   "Transform:", "Reward:") set off.
3. **Hand cards are shorter, the picture about 45% of the card;** the circle is bigger (320 high, radius 138).
4. **The rack's fourth stack tile is the Power star** ("TO SPEND"). The Super-Villain and Mystic Ritual stacks grey
   out when you can't afford them.
5. **Seal mode:** a row tapped opens the card in full first, with SEAL IT (or PICK TO SEAL when several may be
   Sealed), as buying does; the SEAL strip on a row still Seals in one tap.
6. **A choice between options** (Mystic Ritual's Surge or not, a Transform) draws the asking card in full, the buttons
   under it, and no bottom bar.
7. **A choice of several cards** (Papa Midnite) fills the screen: rows up to 190 high, shrinking as cards are added,
   centred, the header centred too.
8. **Characters dealt** are stacked: two wide cards, the picture on the left, the words beside it.
9. **Look away from a choice:** a choice (and Seal mode) has "← Look at the table"; it steps aside for the usual
   screens and a gold "▶ BACK TO YOUR CALL · CARD NAME" pill above the bar returns to it.
10. **The end of your turn:** once you press END TURN, what's left of it (a Reward, the next Super-Villain's reveal and
    attack) plays over the watching screen on the player who's next, not over your hand.
11. **A Super-Villain read in full** shows its attack and Reward once each, as lines under the card (they were printed
    twice); "the same card, small" is gone (players found it out of place).

**What I want this round:**

**A. Watching another turn, redesigned.** Today it is one screen: the small circle with their played cards, a live
line, and the Line-Up as read-only rows (`WatchView` in `Views.tsx`). Two needs from play: **read the cards they play**
(today the circle's cards are too small to read and can't be tapped), and **see the rack** (the Line-Up after their
Surges, the stacks) without losing their table. One idea is two pages (their table / the rack) switched from the bar;
show me better ones.

**B. Your turn's play screen: alternatives to the ritual circle.** Today: the circle band (320 high, played cards on an
ellipse, Power in the middle, your seal medal) over a swiped row of hand cards, and the rack on a second page. Show me
fresh directions for where played cards go and how the hand is held. It must still carry: up to about 12 played
cards, readable on tap; the Power; a hand of 5 to 10 cards you can read and play; the seal medal (your score pile);
the chip row (your character's paid ability, Ongoing cards, a borrowed Location); the way to the rack; Undo; END TURN
or TO THE RACK. The circle can stay as one of the options.

**C. Motion: fresh, exciting and detailed.** The build has a beat for most events (`beats.tsx`: play, buy, gain, seal,
surge, return, destroy, attack, defend, hit, show, tuck, defeat, reveal, turn, draw, deal, sweep, refill flip, shuffle,
freeze), but most are plain flights between two places. I want the game to feel like a spell being cast: every action
its own moment, with build-up, impact and aftermath, in the comic-book style of the base set's beats (SFX words,
stamps, rings, speed lines) plus the mystic family. Especially:
- **Seal** from each place (your hand, your play area, the Line-Up, the main deck, the top of your deck), and several
  at once;
- **Transform and Revert** (today a takeover with rays; make it a real transformation);
- **Surge** and the Line-Up growing past five, and the Line-Up refilling at the end of the turn;
- **Mystic Ritual** bought and played;
- **a Nemesis defeated** (into the score pile) and its **Reward**; the **next Nemesis revealed** with its level, and an
  **Unavoidable** First Appearance;
- **a Weakness gained, and returned** (discarding two);
- **your turn starting** (the deal), **your turn ending**, and the hand-over to the next player;
- **a character's paid ability** used;
- **the end of the game**: the final count, deck VP then score pile VP, the winner;
- ambient: the circle (or whatever replaces it) breathing as Power grows, the score medal filling.
Each beat is triggered by a log event (`DcLogEntry` in the code: `play`, `buy`, `gain`, `seal`, `surge`, `transform`,
`revert`, `return`, `defeat`, `reveal`, `attack`, `defend`, `hit`, `destroy`, `turn`, `draw`, `cleanup`, `refill`,
`shuffle`, each with who, which card, from where), and every phone sees it. Taps end a running beat at once (no
queueing). Reduced motion gets a version of each.

**D. The pieces built without a design** (items 5 to 10 above): draw them properly in the night edition.

**Fixed:** portrait phones, 375 × 812, must work at 375 × 667; no page scrolling; clear of the notch and home
indicator; tap targets 44; the night edition's tokens and the Newsstand parts. Card pictures are ours: draw cards with
the real pictures (`art/`). No DC artwork, logos or trade dress.

**Out of scope:** the base set's screens; Home; the lobby, the end screen's layout and the score pile and Zone sheets
(built from your frames, fine as they are), except where motion touches them; the separate Justice League Dark
Expansion (Circe's villain characters, Super Hero Nemeses, Cursed Weaknesses, the Team variant), which may be a later
round.

**Before drawing anything, list the questions you need answered.** Don't guess: wait for my answers.

## Message 2: directions

> Show me three rough directions for **your turn's play screen** (B) and three for **watching another turn** (A).
> Rough means layout and idea, not finish: no other screens, no states, no motion, no code, no written spec. One line
> under each saying what's different about it. Then stop.

Pick one of each. Say what to keep from the others.

## Message 3: the screens

> Take direction [N] for the play screen and [N] for watching. Draw at 375 × 812, one frame each, with the real cards:
> your turn (early, few cards played; late, a dozen played after Surges), the rack, watching (each page or state),
> and the pieces in D (Seal mode's card view; an options choice; a choice of many cards; characters dealt; Look and
> BACK TO YOUR CALL; your turn's end handed to the next player). Add a 375 × 667 frame for each screen that gets
> tight. No code and no written spec yet. Then stop.

One round of corrections as a short list.

## Message 4: the motion

> Draw every beat in C as a motion page like your `JLD Motion.html`: each at its real timing, with Replay and a
> Reduced motion toggle, on the screens from Message 3. For each: the event that starts it, what moves from where to
> where, the timings and easings, the SFX words, what's left on screen after. Then stop.

## Message 5: the spec

> Write the spec on one page for a developer who has the code attached: new tokens and parts with measurements; each
> screen's layout from the edges; each state in a sentence; the motion table (event, pieces, duration, easing,
> reduced-motion version), in the terms of `beats.tsx` (ghosts flying between anchors, kicks on anchors, stamps,
> rings); the decisions you made. No component code.

## Message 6: drawings (only if the design needs new ones)

> As SVG, each on its own, in the style of the existing `svg/` marks: [list the new marks]. SVG only.

## What comes back

The frames, the motion page, the spec and any SVG go in `design_handoff_party_games/final_A/dc-jld-2/`. Claude Code
builds from them, checks them at several phone sizes, and asks before deviating from a frame.
