# Brief for Claude Design: Duel for Middle-earth, round 2 (production motion and detail)

How to use this: open the Claude Design project that made the "Nightfall ridge" handoff (the Party Games design
system selected). Attach `Claude outputs/lotr-round2/lotr-current-code.md` (the code as built) and the screenshots
in `Claude outputs/lotr-round2/shots/` whose names start `430x932-` (the real screens on an iPhone 14 Pro Max, from the
app's lab). Paste **Message 1**. Send each later message only when the one before is settled; stop between them.

What comes back goes in `design_handoff_party_games/final_A/lotr-2/` (see the end). Claude Code builds from it.

---

## Message 1: what's built, what's wanted

Duel for Middle-earth is built in the app from your Nightfall ridge handoff: every screen, and all 21 beats (M1–M21)
played from the engine's events. The attached `lotr-current-code.md` is the code as it stands (the event types are
`LotrEvent` in `src/types/lotr.ts`; the sequencer is `Beats.tsx`; the map beats are `BeatSheet.tsx`); the screenshots
are the real screens at 430 × 932. **Design against these, not your handoff:** some things moved (listed in the
"Design handoff: answers to the spec" part of the code's comments and below).

**What changed since your handoff:**

1. **Every screen now fills the phone.** We design at **390 × 844 (iPhone 14) and 430 × 932 (iPhone 14 Pro Max, the
   one we play on)**, and it must still work at 375 × 667. Your frames were 375 × 812. The screenshots show the
   result of stretching them: on the turn screen about a fifth of the height is empty under the buttons, the layout
   is small in the middle, and the end screen is half empty.
2. **Front cards:** with 5 or 6 available, one row (52 to 64 wide), not two.
3. **At 375 × 667** the chip row drops and the tab bar folds into one button.
4. **Added:** a menu (···), Skip on a movement, a close button in the lobby.

**What I want: a production-ready game.** Keep the Nightfall ridge world and keep it understandable at a glance, but
go all in on motion and detail, as if this were shipping in a store. In particular:

- **Art.** Cards, Landmarks and the map have no pictures: a card is a block of colour and one mark. I want to see
  **two routes side by side** before choosing: (a) **you draw it**, vector scenes in the Nightfall ridge style;
  (b) **generated pictures**: we run an image model locally (SDXL), as we did for the DC game, from a style line and
  one scene per picture that you write; you set where a picture sits on the card and how it's cropped. Each card's
  subject is the `art` field in `src/data/lotrCards.ts` (listed in the code). A card must still read with no picture.
- **Motion everywhere.** M1–M21 stay (update them for the bigger phones). Add what's missing, at least:
  touch (pressing a card, lifting it from the layout into its read and back, sheets opening and closing, switching
  tabs); the game's opening (the lobby to the first deal: sides drawn, beacons lit, chapter I dealt); each chapter
  opening as a moment of its own; the Quest walked step by step, with the Nazgûl's closeness felt (the gap shrinking
  to 3, 2, 1); **danger for both players**: one Race, one Region or two Quest steps from a win shown on both phones;
  a region changing hands; the opponent thinking (their turn, before they move); what you can now afford changing
  when your coins or skills change; catching up after being away (many events at once: faster, or a summary);
  a longer, richer finale for each of the five endings; and small life on the table (braziers, the Eye, the sky
  darkening across the chapters), if you think it earns its place.
- **Detail on the screens:** card faces worth looking at; a map that feels like Middle-earth; a lobby and an end
  screen that fill the big phone; anything else you'd raise to production level.

**What stays:** the rules (the screens show what the engine knows; nothing new to decide in play); portrait phones,
no page scrolling, clear of the notch and the home indicator, tap targets 44 px; nothing said by colour alone; CSS
motion only (transforms, opacity, clip-path; no libraries, no layout animation), played once on an event, a new event
finishing the current motion at its end state, every beat with a reduced-motion version; no borrowed artwork (not
the published game's paintings, frames, icons or logo, not the films).

**Out of scope:** sound and haptics, bots, the Allies expansion, landscape, the app's Home screen.

Before designing anything, **list the questions you need answered**, and wait for my answers.

---

## Message 2: the look, two art routes (send after the questions are settled)

Show the production look on three screens only, at 430 × 932: **your turn** (mid chapter II, as T1), **the map**
(M1), and **one end** (E1). Draw each twice:

- **Route A, drawn:** your vector scenes for the cards in view, one Landmark (Helm's Deep) and the map.
- **Route B, generated:** the same frames with a marked picture area, plus a **style line** and a **scene prompt for
  each of the six cards in view and Helm's Deep**, written for SDXL (what to show, what to leave out: no text, no
  faces from the films). We'll generate them and paste the pictures back to you.

One line under each saying what it costs the other screens. No motion, no code, no spec. **Then stop.**

(Claude Code generates Route B's pictures here, then the user sends them back with: "Route B's pictures, generated
from your prompts. Put them in the frames and show A and B side by side." The user picks; the next message names the
route.)

---

## Message 3: every screen (send after the route is chosen)

Take route [A / B]. Draw every screen with the real content at **430 × 932 and 390 × 844**, and a **375 × 667** frame
for each that gets tight: L1 · T1 · C1–C8 · O1 · M1 · P1 · R1–R3 · E1–E5, and anything new (the opening, a chapter
opening, danger, catching up). Keep your frame ids; give new ones for new frames. For route A, draw **all** the art:
every distinct card scene, the seven Landmarks, the map. For route B, the full prompt list (one per distinct `art`
subject, each Landmark, the map).

Corrections come back as one short list. No motion or code yet. **Then stop.**

---

## Message 4: the motion, drawn (send after the screens are agreed)

Design the motion on the new screens: M1–M21 updated, and every new beat from Message 1, plus anything else you'd add.
Number new beats from **M22**. For each: the event that starts it (one of the `LotrEvent` kinds, a change between two
states, or a touch), what moves, duration, delay, easing, and the reduced-motion version; and **the order beats play
in when several arrive together** (a card that gives units that fight that light a brazier that wins).

Show them in a motion page like `LOTR Motion.html`, with Play, Loop, speed and reduced-motion controls, at 430 × 932,
and check 390 × 844 and 375 × 667. **Then stop.**

---

## Message 5: the handoff (send after the motion is agreed)

Package it as one downloadable folder, **`lotr-2/`**, laid out like your last handoff:

1. `screens/LOTR Screens.html`: every frame, each openable alone at size with `?frame=ID` (for side-by-side checks).
2. `motion/LOTR Motion.html` and **`motion/motion-lotr-v2.css`**: every keyframe, copyable as is, each with its
   reduced-motion fallback. Keep the class names the code already uses working (see `lotr-table.css`).
3. `spec/LOTR Spec.html`: **every item numbered** (new colours, type and sizes; each screen's layout as measurements at
   430 and 390; each state in a sentence; the beat table with M22 on; the decisions I should know about). We answer
   each item: built as drawn, or a question back.
4. `art/`: route A, every scene as its own SVG (named by the card's `art` subject, each Landmark by its id, the map);
   route B, `prompts.json` (`style`, and one entry per subject).
5. `README.md`: what's where, the frame ids, the fonts.

No React components: the beats are sequenced by `Beats.tsx`, and Claude Code wires your CSS and tables into it.

---

## What comes back to the repo

Download the folder and put it at `design_handoff_party_games/final_A/lotr-2/` (local, like the first handoff), then
tell Claude Code "the lotr-2 handoff is in". Claude Code reads every numbered item, builds, shoots the lab
(`/#/lotr-lab`, and `&auto=1` to watch the other seat move) beside design's `?frame=` pages at 430 × 932, 390 × 844 and
375 × 667, and lists each item as built or asked. Anything to ask design goes back as a numbered message for the user
to paste.

---

## Round 2 questions (superseded: folded into `lotr-round3.md`, 2026-10-28)

> Your route A handoff is built in the app: every frame at three sizes, all the art, and M1–M46. A few things the
> frames don't settle, numbered so you can answer each:
>
> 1. **The road at the start.** In our rules the Nazgûl are carried along when Frodo and Sam walk, so the gap is
>    14 minus the Nazgûl's steps. At the start Frodo and Sam stand on your road's first space and the Nazgûl are
>    14 behind them, off the road. For now they wait on the first space, labelled "14 apart". How should the road
>    show the Nazgûl while they're further back than it reaches?
> 2. **When danger shows.** M34 raises a strip when anyone is 2 Quest steps from winning; M33 slides D2's strip in at a
>    gap of 1. Which is it? (Built: M34's, so the strip shows at 2.) We also worded the strips you didn't draw by
>    analogy: "Frodo and Sam are 2 steps from Mount Doom", and D1's form for your own Race. Right?
> 3. **The Landmarks tab.** The fourth tab has a badge but no frame. It still opens round 1's Landmarks sheet. Please
>    draw it (the three face-up Landmarks, their cost to you, who built what).
> 4. **How to play.** MN1 has Back to the game and Leave the room. We kept How to play as a third option in the same
>    style. Keep, or move it?
> 5. **Face-down cards.** Neither the front cards nor R1 say how many face-down cards taking a card turns over (round
>    1's tab did). We kept it as a row in R1. Should it be on the front card too?
> 6. **Catching up (CU1).** Turns alternate, so a player can't make 3 moves while the other is away; only extra-turn
>    chains get there. Should CU1 count something else (time away, or every event), or stay as rare as it is?
> 7. **The end screen at 430.** With six or seven braziers lit, the last one covers the count beside it, in your E3
>    and E4 frames too. Shrink the step, or move the count?
> 8. **The 375 × 667 views button.** It opens round 1's list (the map, everything played, Landmarks). Please draw it.
