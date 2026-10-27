# Party Games: design context

Paste this at the top of a design session. It is everything a designer needs to know about the app as it stands,
so nothing here has to be re-derived or redrawn.

## What it is

A phone app that runs party and board games at a real table: every player holds their own phone, and the phones
show hidden information, run clocks and keep score. People are looking at each other, not at the screen, so a screen
must be readable in a glance and say whose turn it is.

- **Phones only, portrait.** Design at **390 × 844 (iPhone 14) and 430 × 932 (iPhone 14 Pro Max)**: every screen must grow
  to fill the larger phone, not sit at a fixed width with empty space. It must also work at 375 × 667 (the smallest).
- **No page scrolling on a play screen.** Long lists scroll inside their own frame.
- **Keep clear of the notch and the home indicator** (about 47 px top, 34 px bottom on an iPhone).
- **Tap targets are at least 44 px.**

## The idea: one table, different lamps ("Direction A")

Every game is played on the same dark table under its own coloured lamp. A game's whole palette comes from one hue:

| Part | Made from the hue as | Used for |
| --- | --- | --- |
| accent | oklch(.80 .12 h) | emblem, card-back ink, active tab |
| table | oklch(.30 .045 h) | the screen background |
| raised | oklch(.35 .05 h) | sheets, inputs, list rows |
| deep / wood | oklch(.42 .10 h) | card-back ground, the lower edge of tokens |
| pool | oklch(.345 .05 h) | the lamp pool |
| night | oklch(.19 .03 h) | the table with the lights down |

Hues in use: Clocktower 295, Fake Artist 255, What On Earth 335, Spyfall 150, Two Rooms 60, Prey 190, Harmonies 118,
Skull 15, 7 Wonders Duel 222. A new game takes a hue clearly apart from all of these.

Colours that never change: Chalk `#F3F0E7` (text and icons), Smoke `#B0AAA0` (secondary text, on the table only),
Bone `#EAE0CB` (the face of a card, with Ink `#1F1A15` text), good `#85BCF5`, evil and danger `#FF7062`.

## Rules that make it look like this app

- **Yellow is you.** Highlighter `#F6DC2E` appears in exactly four places: the ring round your own token, the word
  "You", the one primary button on the screen, and the tray's top edge while the game waits on you. Nothing else is
  yellow. (Clocktower uses gold `#EACC7A` for the same four.)
- **The lamp pool.** One flat ellipse of lit table per screen, under the one thing that needs attention.
- **Material.** Players are round wooden tokens with a 2 px lower edge. Cards are Bone with a 2 px edge and a hard
  shadow, never a soft glow. Face-down cards show the game's printed card back.
- **One primary button per screen**, in a tray at the bottom.
- **Sentence case everywhere.** No capitals for emphasis, no letter-spacing on labels, no emoji: drawn icons on a
  24-unit grid.
- **Colour is never the only signal.** Good and evil, teams and states also have a shape or a word.

## Type

- **Bodoni Moda** for display: moment 56/60, title 36/40, heading 24/28, italic caption 24/30.
- **Recursive** for everything else: lead 18/24, body 16/24, label 14/20, small 13/18, seat names 12/14. Its mono
  cut for codes and clocks (room code 44/48, clock 36/40).
- **Cinzel** replaces Bodoni in Clocktower only, and never under 16 px.

## Shape and space

Radius: card 14, button and input 10, sheet 24, chip fully round. Spacing steps: 4, 8, 12, 16, 24, 32, 48. Side
gutter 16.

## Motion

- **Every animation plays once, on an event.** Nothing loops while a player is deciding (lobbies may idle gently).
- **CSS only**: no animation libraries.
- **Every animation has a reduced-motion version** (a 120 ms fade).
- Timings in use: a press 90 ms, a card lifting 180 to 260 ms, a deal or a card turning face up 420 ms, the lights
  going down or up 1200 ms. Easing: `cubic-bezier(.2,.8,.2,1)` for things settling, `cubic-bezier(.65,0,.35,1)` for
  slides and drawn lines.

## Parts that already exist (use them, don't redraw them)

Screen frame, top strip (title, clock, room code), action tray, bottom HUD bar, slide-up sheet, player token,
seating circle and seating plan, secret card (hold to see), printed card back, role medallion, lamp pool, room-code
entry, lobby frame with a settings strip, tally, toast.

## Exceptions

- **7 Wonders Duel** has its own look (Forum and Figtree type, a dawn-to-dusk sky, its own components). Only its box
  on Home uses the lamp.
- **Clocktower** has a violet sky that changes with the phase, stars at night, gold "you" and Cinzel titles.
- **Home** is a tabletop scene: a hanging lamp over a stack of five game boxes, two more lying beside it.
