# DC: the design pass for the base game and Blackest Night (brief, 2026-11-07)

The message to send Claude Design for stage 0 of `docs/design-brief.md`. Paste `docs/design-context.md` first, then
everything between the lines below, and attach the screenshots in `Claude outputs/design-request-dc/` (numbered as
the screens are). Afterwards, the handoff goes in `design_handoff_party_games/final_A/dc-pass/`.

---

I'm designing **a change to the DC Deck-Building Game's screens**: the base set and our own expansion, Blackest Night,
for the app described above. The game was built from your "Newsstand" handoff (`final_A/dc/`), Blackest Night from
`design_handoff_blackest_night`, and the chat and emotes from `final_A/dc-chat`. Since then we've built a lot of
screens and parts **without a design round**, as stand-ins, and Blackest Night has grown three new rules. I want
every stand-in replaced with a proper design that fits Newsstand, and the new rules given a look.

**What it's for:** each player plays their deck on their own phone at a real table. Most of a turn is playing cards,
answering what a card asks, and seeing what other players did to you. Those three moments are where the stand-ins
are.

**The screens in scope, and only these** (each has a screenshot of what's there now, with the same number):

The base game's stand-ins:
1. **What happened to you** (`01`): after someone else's card hit your cards, a panel with each line ("Sam's Bane: Kick
   was discarded from your hand"), until you tap OK.
2. **It didn't affect you** (`02`): after an attack that hit you did nothing.
3. **The recap** (`03`): what the last player bought, gained, defeated, over the top of the screen for 7 seconds.
4. **The log** (`04`): LOG beside the seats opens every turn's lines, newest first.
5. **Cards shown to everyone** (`05`, `06`): hands revealed (Sinestro, Parallax, Brainiac), a deck's top card turned
   over (Power Ring, Two-Face), with what came of each card.
6. **A choice a card asks** (`07`, `08`): pick cards (discard two, destroy one, put in order), from your hand, pile
   or Line-Up, with READ on each card.
7. **An option question** (`09`): two or three big answers (Two-Face's even or odd, Nth Metal's leave / discard / destroy, X-Ray
   Vision's play it or leave it).
8. **Play All, Undo, Look at the table, Back to the question**: the pills and buttons we added (`10`).
9. **Playing on while an attack is answered** (`11`): END TURN waiting on others.

Blackest Night's stand-ins:
10. **The lobby's REVISED | PRINTED switch** (`12`) and **the REVISED mark** on revised base cards (`13`).
11. **Rise, step by step** (`14`): the card rising from the pile, played, then into the Crypt.
12. **The Crypt picker on a small phone** (`15`): four Crypts on one screen; tight, each heading on one line.
13. **The draft's rack bar** (`18`), and the three new heroes' emotes (below).

Blackest Night's new rules, which have no look yet (built 2026-11-07):
14. **Madness —** effect: when the card is discarded from your hand or the top of your deck on your turn, the effect
    happens. Now a white tag with the old When-discarded mark (`16`); on a narrow card it cuts to "MADN…". When it goes
    off, a gold tag over the pile.
15. **Haunt —** effect: while the card is in your Crypt, you have the effect. Now an ink tag; **nothing shows which
    Haunts you have**, or when one goes off (`17`).
16. **Ongoing cards of every type**: Heroes, Villains, Super Powers and Equipment that stay in front of you like
    Locations, many with an ability ("Discard a card: +1 Power", "Once each turn: …", "Destroy this card: …"). Now
    they sit in the Locations chip row, and their abilities are the Rework's chips beside it (`16`).
17. **A card that works from your discard pile**: The Unburied ("Discard a card: put this into your hand, then surveil
    2"); now a chip in the same row.

Pictures: the card art for 28 new cards and three new heroes, in the style of the rest (we can generate them with our
image tool if you'd rather only set the look), and the new heroes' emote kits.

**Real content to use** (no placeholder text):
- Madness cards: Black Mask (+1 Power / Madness — +3 Power), Spectral Chill (+1 Power / Madness — Draw two cards), Mad
  Hatter (+1 Power, +1 more after another Villain / Madness — Play the top card of your deck), Harley Quinn (… / Madness —
  Gain a Villain costing 4 or less from the Line-Up).
- Haunt cards: Gentleman Ghost (+2 Power. Rise. / Haunt — The first time you play a card from your discard pile each
  turn, +1 Power), Black Lantern Ring (… / Haunt — At the start of your turn, put the top card of your deck into your
  discard pile), Vandal Savage (… / Haunt — The first Villain you play each turn, +1 Power).
- Ongoing: Victor Zsasz (Villain 3: Discard a card: +1 Power, any number of times on your turn), Eclipso (Villain 4:
  Destroy a card in your hand: +2 Power, once each turn), The Rising Dead (Super Power 6: Destroy this card: this turn,
  your cards rise without a discard), Tomar-Re (Hero 4: cards you surveil into your pile count as discarded from your
  hand), Utility Belt (Equipment 5: once each turn, play an Equipment from your discard pile).
- New heroes: The Creeper (+1 Power for each card you discard from your hand during your turn; the first each turn
  draws a card), Psycho-Pirate (each time a card's Madness goes off during your turn, +1 Power), Nightshade (the first
  card you play from your discard pile each turn +2 Power; the first card of yours destroyed each turn +1 Power).
- News lines, as they read now: "Your own Punch came back to you in the swap.", "You were dealt Sam's Kick in the
  swap.", "Sam's Bane: Kick was discarded from your hand.", "Poison Ivy didn't affect you."
- The full card list with every card's text and picture: https://claude.ai/artifact/8bkpwpWdZXYVxhRterauNw (Every
  card).

**Fixed:** portrait phones at 390 × 844 and 430 × 932, every screen filling the larger one; must work at 375 × 667;
no page scrolling; clear of the notch and home indicator; Newsstand's type, colours and parts, and Blackest Night's
lantern violet, as in your two handoffs. Play screens are read at a glance across a table.

**Out of scope:** Justice League Dark, the Rework and DC Origins; the parts of your handoffs that are built as drawn
(hand, rack, attack, Super-Villain reveal, heroes dealt, end, the pile rail, Surveil, the Black Lantern flip, the
chat); rules; the dev pages (labs, set list).

**What I need you to decide** (these are the open questions on our side):
1. Madness: keep the When-discarded mark and white tag with the new word, or a mark of its own? How does it fit on
   the narrowest card in a choice?
2. Haunt: how does a player see which Haunts they have (in the Crypt, on the pile rail, on the seat?) and when one goes
   off?
3. Ongoing cards: on the table, are they Locations (the chip row), or a row of their own? Where is an ability's
   button: on the card, in the row, or opened from the card? How do "any number of times", "once each turn" and a
   sacrifice ("Destroy this card") read?
4. The Unburied and any other "works from your discard pile" card: where is its button?
5. The news, recap and log: one family of parts, or three? Should the log show cards?
6. The choice and option screens: one layout for all the ways a card asks (pick, order, an option), or variants?

**Before drawing anything, list the questions you need answered.** Don't guess: wait for my answers. If this is too
much for one round, tell me how you'd split it.

---

## After the answer

Stages 1–3 as `docs/design-brief.md` says, one message each. Build from the frames and spec, checking against them at
the three phone sizes; ask before leaving any difference.
