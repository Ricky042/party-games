# Brief for Claude Design: DC Deck-Building Game, motion round 2

How to use this: open the DC project in Claude Design (the one that made the "Newsstand" handoff). Attach
`Claude outputs/dc-current-code.md` (the code as built) and the two sample pictures in `Claude outputs/`
(`lobo-1024.webp`, `batman.webp`), then paste **Message 1**. When the questions are answered, send **Message 2**,
then **Message 3**. Stop between them.

---

## Message 1: what changed, and what's wanted

The DC Deck-Building Game is now built in the app from your "Newsstand" handoff. The attached
`dc-current-code.md` is the code as it stands: the components from your `code/` folder (some changed, listed below),
the screens that use them, `motion-dc.css`, and the room's state. **Please design against this code, not the
handoff,** because it has moved on.

**What changed since your handoff:**

1. **Real pictures instead of drawn silhouettes.** Every card and hero has a generated comic-panel picture (1960s
   four-colour, halftone, no text), square, at `public/dc-art/<id>.webp` (512 px) and `<id>-1024.webp` (1024 px, used
   for anything shown large). `CardArt` shows the picture cropped to its panel and falls back to your drawing. Two
   samples attached. The rays and type marks behind the art are gone wherever a picture shows.
2. **The full cover scales with the phone.** A card read in full, a reveal and the hero card are as wide as the screen
   allows (300 to 460 px, `coverWidth()` in `Views.tsx`); the art panel is a square at the card's width, giving up
   height on a short phone.
3. **The hand fills the screen.** At least three rows of tiles, each an equal share of the space (bigger phones get
   bigger tiles); the rack's Line-Up rows also take their share with no 80 px cap. Text and art inside scale with the
   tile's height (container query units, never below your sizes).
4. **Tap a card on the rack to read it** in full, with BUY FOR N (DEFEAT FOR N for a Super-Villain). Only the gold BUY
   strip buys in one tap. Your design bought on any tap of an affordable row.
5. **Rays turn continuously** (one full turn per 40 s, `dc-spin-loop`) for as long as a rays screen is up: the attack
   takeover, the reveal, Heroes dealt, a full cover, the winner panel. Yours turned once.
6. **Played cards are tossed onto the table at angles** (each card turned −9° to +9° and dropped a few px, by its
   place), not in a straight line.
7. **The Power burst holds only the number;** POWER / TO SPEND sits on a small ink tag across the burst's lower
   points (the star's middle was too small for both).
8. **Your hero can be read at any time:** tap your hero in the strip on your turn, or "YOU · hero" in the bar while
   watching (`HeroView`, the Heroes-dealt cover; dimmed and FROZEN under Captain Cold).
9. **Other additions:** a Riddler button on the rack ("pay 3 Power for the top card of the main deck"), Leave and the
   room code on your piles sheet (tap YOU), the host's "Skip [name] now" for an away player, no "Say it out loud" in
   the lobby.

**What's wrong with the motion now.** Only some of your motion table was built, and simply: classes put on an
element when it mounts. There's no sequencing, so nothing travels from one place to another (a card doesn't fly from
the hand to the table, or from the rack to Bought); numbers jump instead of rolling; most events have no motion at
all. Not built: the BOUGHT! stamp, the Line-Up refilling with flips, Blocked (CLANG, the takeover shrinking), Take it
draining, Shuffle, Weakness gained (UGH), Destroyed (RRRIP), the number roll, the deal at your turn's start.

**What I want: a lot more animation, built so it can be copied straight in.** The game should feel like a comic
coming to life: every action gets a beat. Each motion is triggered by an event in the room's log (`DcLogEntry` in
`src/types/dc.ts`: `turn`, `play`, `buy`, `gain`, `defeat`, `reveal`, `attack`, `defend`, `hit`, `destroy`, `end`, each
with who, which card and a running number `n`), or by a change between two states (a card leaving a hand, a count
going up). Every phone sees the same motion for the same event, whoever caused it.

Before designing anything, **list the questions you need answered**, and wait for my answers.

---

## Message 2: the motions, drawn (send after the questions are settled)

Design the motion for the new screens, on the real code and pictures. Keep every motion you had (update it for the
changes above) and add many more. At least:

- **Your turn:** YOUR TURN! slam; five cards dealt from the deck into the hand grid one by one; the deck count ticking
  down.
- **Playing a card:** from the zoom (or the hand tile) to its tossed place on the table, landing at its angle with a
  squash; the hand closing the gap; "+N" flying to the burst; the burst number rolling up; a bonus from the hero or a
  Location shown as its own little chip ("+1 Batman", "The Watchtower: draw 1").
- **Drawing cards** mid-turn (Kid Flash, a Location): cards dealt in from the deck; a **shuffle** when the deck is empty.
- **Buying:** BOUGHT! stamp, the card shrinking into the Bought tray, the dashed gap, Power rolling down, rows you can
  no longer afford dimming. **Gaining** for free (Cheetah, Dark Knight) the same with a different word.
- **Discarding, destroying (RRRIP), putting a card on top of the deck, into your hand from the discard pile**: each its
  own small move.
- **Attacks:** the takeover wiping in, the shake, INCOMING!; **Blocked** (CLANG!, the takeover shrinking away, the drawn
  card dealt in); **Take it** (rays draining into the consequence: a Weakness dropping in with UGH, cards leaving the
  hand).
- **Watching another player:** their plays and buys arriving live on the table and the rack, with a smaller version of
  the same beats, and a banner when they attack, defeat a Super-Villain, or end their turn.
- **End of turn:** the table swept into the discard pile; the Line-Up refilling one gap at a time with a flip; the turn
  marker moving to the next seat.
- **Super-Villains:** the reveal on every phone (lift, flip, BOOM, the First Appearance band unrolling, the status chips
  ticking over as people answer); **defeated** (DEFEATED! stamp, halftone ring, KA-BOOM) for the buyer and a banner
  for everyone else.
- **Captain Cold** freezing the heroes (discs flipping to the back) and thawing.
- **The end:** rows counting up lowest first, the winner panel slamming, confetti.
- **Small life:** idle shimmer on the gold buttons you can afford, the burst pulsing when your Power changes, the
  turn pill breathing, tiles pressing when tapped.

Draw them on the screens at 375 × 812 (and check 430 × 932 and 375 × 667). Show each with Play / Loop / speed /
reduced-motion controls as you did before. **Then stop.**

---

## Message 3: the code to copy (send after the motions are agreed)

Package the motion as **code Claude Code can copy in**, not a description to rebuild:

1. **`motion-dc.css`, version 2:** every keyframe, each with its `prefers-reduced-motion` fallback (arrivals fade in,
   departures fade out, decoration hidden, words still shown). Keep the class names already used in the code
   (`dc-anim`, `dc-fly`, `dc-slam`, `dc-spin-loop`, …) working.
2. **React + TypeScript motion pieces** that take plain props and run on events, no game rules and no Firebase, built
   on the attached components. For example: a `useLogEvents(log)` hook that returns the events this phone hasn't shown
   yet; a sequencer that plays a list of steps with delays and lets a tap skip to the end; `FlyingCard` (from one
   measured element to another); `RollingNumber`; `Stamp`; `DealIn`; `SweepToDiscard`; `RefillFlip`. Name the files and
   where each one is used.
3. **The changed screens**: for each view in `Views.tsx` (and the game screen) that changes, the new version, or a
   precise patch against the attached code.
4. **A short `HANDOFF_DC_MOTION.md`:** the event table (event → what moves → duration, delay, easing → reduced
   version), the order things play in when several events arrive at once, and what to check on a phone.

Rules: CSS transforms, opacity and clip-path only (no layout animation); nothing loops except the rays and the small
idle shimmer; a new event finishes the current motion at its end state; haptics stay as they are. No libraries beyond
React. Put it all in one downloadable folder, `dc-motion/`.
