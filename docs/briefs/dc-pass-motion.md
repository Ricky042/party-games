# DC pass: the motion for rounds A and B (brief, 2026-11-08)

The message for the Claude Design conversation that drew `DC Pass Round A` and `DC Pass Round B`. That conversation
hasn't seen how the game moves, so everything it needs is in this one file: paste everything between the lines.
Design's answer goes in `design_handoff_party_games/final_A/dc-pass/` beside the rounds.

---

Rounds A and B are final. Now the **motion for every screen in them**. You haven't seen how the game already moves,
so first the facts, then the ask.

**How the game moves today** (the full rules and event tables are at the end of this message; they are built and
stay as they are unless you say why they should change):
- Every log entry plays as a short "beat": a card played, bought, gained, destroyed, discarded, drawn, an attack, a
  shuffle, a card shown. A ghost copy flies from where a card was to where it went, words slam, the real card shows
  again when the ghost lands. A new event finishes the running beat at its end state.
- Times are written at 1× and played at 1.25× ("pace"). Easings have names: snap, out, in, drop, linear.
- Only transforms, opacity and clip-path animate; nothing animates layout. Two loops only (the rays, the gold shimmer).
- Reduced motion: arrivals and departures fade in 150 ms, decoration hides, words still show.
- Blackest Night added beats of its own (SPEC §5 at the end): Rise rising from the pile over the hand, played, then
  greying into the Crypt; Surveil's card flying into the pile; a card dropping into a Crypt; the Black Lantern flip.

**The ask.** For each event below: what moves, from where to where, when it starts, how long, which of the easings,
the order when several things happen at once, and the reduced-motion version. Reuse an existing beat wherever it
already fits and say so ("as the existing discard beat"); only draw what's new. Timelines and a sentence each, in
the same table form as the event table at the end. No code.

Round A:
1. **What happened to you**: the sheet arriving, each news line landing (in order), the DISCARDED! stamp on a single
   line, OK closing it.
2. **It didn't affect you**: NOT A SCRATCH!, the AVOIDED stamp, and the rule-let-you-off version (COST 0).
3. **The recap**: the sheet flying up from the bar, the gold line draining over 7 s, a card lifting out to read and
   going back (the clock pausing), the sheet dropping by itself and on a tap above it.
4. **The log**: the sheet opening and closing, the current turn's gold heading, LOG's red dot appearing and clearing.
5. **Cards shown to everyone**: each player's group arriving (yours first), the gold ring and ✓ strip on the cards
   that count, each group's result tag; the single top card turned over on ink rays, then its news line.
6. **A choice a card asks**: a tapped card leaving the hand (its dashed ghost staying) and landing in the discard-pile
   drop zone with ↩ BACK; BACK returning it; the 1 of 2 count ticking; the red destroy banner's RRRIP! tearing a card
   in two (and its TORN ghost); placing cards in order onto numbered places; the bar naming the cards when done.
7. **An option question**: the question arriving, an answer pressed, the screen leaving.
8. **Play All, Undo, Back to the question**: each pressed, and what the hand and table do.
9. **Playing on while an attack is answered**: END TURN waiting on others, each answer arriving, the wait releasing.

Round B:
10. **REVISED | PRINTED** switching, and the REVISED mark appearing on cards.
11. **Rise, step by step**: the existing beat, unless your frames change it; say what changes.
12. **Choosing from Crypts on a small phone**: picking a card, PLAY, the card leaving for your table and back to its Crypt.
13. **The draft's rack**: a pick, the rack updating, YOU PLAY NTH.
14. **Madness**: from the card hitting your discard pile (from your hand, or surveilled off your deck) to its effect;
    two going off in a row.
15. **Haunt**: a Haunt going off from your Crypt (at the start of your turn, or when something triggers it).
16. **Ongoing cards in the "in play" row**: a card landing in the row; its button used ("Discard a card: +1 Power",
    any number of times; a once-each-turn one becoming spent); a sacrifice ("Destroy this card") leaving the row for
    your Crypt.
17. **Works from your discard pile**: The Unburied coming back from the pile to your hand, then its surveil.

Also tell me: anything in the existing tables at the end that your new screens make wrong, and where your new
parts and the existing beats meet (for instance, the recap and the existing "they bought it" flight).

**The existing motion, for reference** (built; the base game's event table, then Blackest Night's §5):

## How it works, in four sentences

Every view marks the places things go with `data-dc` (a hand tile `hand:<key>`, a Line-Up row `lineUp:2`, a seat
`seat:<pid>`, the Power burst `burst`, …). After every render `useDcMotion` measures them, compares with where they
were before the render, and reads the new log entries. For each event it hides the real card where it now sits,
flies a ghost copy in from where it was (or out to where it went), slams the words, and shows the real card again
when the ghost lands. If a new event arrives while a beat is playing, the running beat jumps to its end state first.

## Rules kept

- **Transforms, opacity and clip-path only.** Nothing animates layout. (The grey on Take it and the gold flash are
  opacity on a coloured sheet; the halftone print-in is a clip-path circle.)
- **Two loops only:** the rays (`dc-spin-loop`, 40 s a turn) and the shimmer on gold buttons you can use now
  (`dc-shimmer`, every 3.2 s × pace). Everything else plays once.
- **A new event finishes the current motion at its end state** (`finish()`: remaining steps run, running CSS
  animations jump to their end with `Element.getAnimations().finish()`; animations mounting in this same render are
  left to play).
- **Haptics unchanged** (`buzz()` on an attack, as now).
- **Pace:** all times below are at 1×. The game plays them at `PACE = 1.25` (theatrical): MotionRoot sets
  `--dc-speed: 1.25` and the sequencer stretches its clock to match. One number to change.

## The event table

Times in ms at 1× from the beat's start. `@t` = starts at t. Easing: **snap** `cubic-bezier(.2,.9,.3,1.25)` ·
**out** `cubic-bezier(.2,.8,.2,1)` · **in** `cubic-bezier(.5,0,.8,.4)` · **drop** `cubic-bezier(.55,0,.9,.5)` ·
**linear**. Reduced = what plays under `prefers-reduced-motion` (or `[data-dc-reduced]`): arrivals fade in (150 ms),
departures fade out (150 ms), decoration is hidden, words are still shown.

| event | what moves | timing · easing | reduced |
|---|---|---|---|
| **play** (you) | card: arc from the hand tile (or the open cover) to its place on the table, lifted 60, turning 3× its toss angle down to it | 440 out · speed lines 260 @60 · card squashes 160 snap @440 · +N POWER tag floats 900 @440 · burst pops 220 snap @560, number rolls @480 (70 a step) | card fades in at its place; tag fades in; number set |
| **play** (watching) | the same, from the player's token | same | same |
| **play** a Location | arc to its Location chip, chip squashes | 440 out · 160 snap | chip fades in |
| your hand closing up | each tile that moved slides from its old place | 220 out @80 | none (tiles just move) |
| **buy** (you) | the row stays; BOUGHT! stamp slams on it; a sheen crosses it; it lifts and shrinks into its name in the Bought tray; the name pops; the gap prints in | stamp 200 snap @80 · glint 420 @160 · arc-out 320 in @320 · name slam 180 snap @640 · gap print-in 260 @400 | stamp fades in; row fades out; gap fades in |
| **buy** (watching) | the same, into JUST BOUGHT (or their token) | same | same |
| **gain** a Weakness (you) | card drops from above to the middle, squashes; UGH slams; three grey puffs; −1 VP floats; then it arcs into your discard, which pops | drop 420 out · squash 160 snap @420 · puffs 560 @420+60i · UGH 220 snap @460 · −1 VP 900 @520 · arc-out 400 in @1100 · discard pop 220 @1520 | card fades in, then out; UGH and −1 VP fade in |
| **gain** (watching), other gains | card arcs into the token / discard; a Weakness knocks the token and floats −1 VP | 480 in · knock 360 @460 | fade |
| **destroy** | card tears in two along a ragged line; the halves jolt then fall turning; RRRIP! slams; ink splat | halves 600 drop @160 · RRRIP! 220 snap @120 · splat 420 @160 · remaining tiles close up 220 @80 | card fades out; RRRIP! fades in |
| **discard** / **topdeck** | card arcs from the tile into the discard pile / deck | 420 in | fade out |
| **draw**, the deal | each new tile flies from your deck turning 24° to flat, lifted 70, one after another, then a sheen | 320 out @70i · glint 420 after each | tiles fade in |
| **shuffle** (you) | six backs arc from discard to deck, lifted 110, alternate tilt; SHUFFLE! slams; deck pops | 380 out @60i · SHUFFLE! @100 · pop 200 @760 | backs hidden; word fades in |
| **cleanup** | every played card and Bought name arcs into your discard (or token), 50 apart; the pile pops | 360 in @50i · pop 200 | fade out |
| **refill** | per gap k: a back flies from the main deck to the slot, turns away, the new card turns in, a sheen | fly 200 out @140k · flip-a 140 in · flip-b 160 out · glint 420 | card fades in |
| **turn** (yours) | YOUR TURN! slams and sinks (as now); your token pulses twice; your hand deals in | banner 240 snap / sink 200 @1100 · beacon 600 ×2 @200 · deal @300 | banner fades; no pulse; tiles fade in |
| **turn** (theirs) | their token pulses twice | 600 ×2 | none (the ▶ pill already says it) |
| hand ↔ rack | the new screen turns in like a page from the side you're going to | 320 out | fade in |
| a card opened | the cover grows out of the tile you tapped, on a slight arc | 300 out | fade in |
| **attack** (you) — big | the takeover: red wipes in from the corner, INCOMING! slams, the screen shakes, the caption, card and Defense rows rise (as now). Taps blocked 900, a tap skips | as now | fade in, no shake |
| **attack** (watching) — big | POW! over the attack card; a red line draws from attacker to each target token, 120 apart; each target is knocked | POW! 220 snap · zip 280 out @120k · knock 360 @280+120k | line fades in; no knock |
| **defend** (you): blocked | your Defense row lifts; BLOCKED! stamp; CLANG! slams and wobbles; the takeover shrinks into the middle | lift 160 out · stamp 200 snap @120 · CLANG! 220 snap @160, wobble 320 @380 · unwipe 320 in @700 | words fade in, takeover fades out |
| **defend** (watching) | BLOCKED! under their token, CLANG! over it | 200 snap · 220 snap @120 | words fade in |
| **hit** (you): Take it | the takeover greys, OOF slams, it drains down out of the screen | grey 240 · OOF 220 snap · drain 520 in @240 | grey kept; OOF fades in; takeover fades out |
| **hit** (watching) | their token is knocked, OOF floats | knock 360 · float 900 | OOF fades in |
| **defeat** (you) — big | DEFEATED! stamp on the Super-Villain; a white crack draws across it; a gold ring bursts; KA-BOOM slams; it lifts into Bought; the next one prints in face down. Taps blocked 1200 | stamp 200 snap · crack 260 @140 · ring 480 @140 · KA-BOOM 220 snap @200, out @900 · arc-out 360 in @900 · next print-in 300 @1100 | words fade in; card fades out |
| **defeat** (watching) — big | the banner (as now); KA-BOOM under their token; their token pulses; the next one prints in | banner 240 · KA-BOOM 220 · beacon 600 · print-in 300 @300 | banner fades in |
| **reveal** — big | the reveal (as now: the card flips, rays fade up and turn, the title slams, the First Appearance band unrolls, the chips pop) plus a gold ring @700 and BOOM @720. Taps blocked 1400 | as now · ring 600 out · BOOM 220 snap | fade in |
| **freeze** | the frost strip prints in; FROZEN! slams under your token; every token shivers, 60 apart | 500 · 220 @200 · shiver 400 linear @300+60i | strip fades in; word fades in |
| **thaw** | a sheen crosses every token | 420 @80i | none |
| **end** | as now: THE END slams, rows rise lowest first and count up, the winner slams @1500, confetti falls once | as now | rows fade in; confetti hidden |
| any count changes | the number rolls one step at a time (up to 8, then straight to the end); deck and discard flash gold | 60 a step · flash 400 | set at once |
| gold buttons you can use | a sheen crosses them every 3.2 s | loop | none |

## When several events arrive at once

They arrive in one batch when the engine resolves a lot in one write (end of turn; an attack and its hits; a defeat
and the next reveal).

1. Sorted by `n` (the order they happened).
2. **Small beats overlap:** each starts 120–240 after the one before (play, buy, gain, destroy, draw, shuffle,
   cleanup, refill, turn, defend, hit, freeze).
3. **Big beats queue:** `attack`, `defeat`, `reveal` wait for everything before them to finish, and everything after
   them waits for them. Taps are blocked while one plays on your screen (a tap skips to its end).
4. Then whatever changed without an entry (cards drawn, gaps refilled, played cards gone, tiles moved) plays on top,
   so an engine that doesn't write `draw` / `refill` / `cleanup` yet still gets most of the motion.
5. **A new batch finishes the running one at its end state** first.

So the end of your turn plays: played cards sweep into your discard → the Line-Up refills slot by slot → the next
player's token pulses (and if that's you, YOUR TURN! and the deal). A defeat then a reveal: KA-BOOM and the card into
Bought, then the next Super-Villain's reveal takes over every phone.

## Reduced motion

`prefers-reduced-motion: reduce`, or `data-dc-reduced` on any ancestor (pass `reduced` to `<MotionRoot>` for an
in-game setting). Arrivals fade in, departures fade out, decoration (rings, beacons, sheens, speed lines, shakes,
knocks, the shimmer, confetti, ray turning) is hidden or still, words (BOUGHT!, BLOCKED!, UGH, OOF…) are still shown,
numbers are set at once. The ghosts still go from place to place, so it's always clear what went where; they just
fade.


## Blackest Night's motion (its SPEC §5)


Base easings: Snap cubic-bezier(.2,.9,.3,1.25), Out (.2,.8,.2,1), In (.5,0,.8,.4), Linear. Reduced motion: arrivals fade in 150, exits fade out 150, no travel, scale, rotation or glow; words still appear; one 60 ms haptic pulse.

| Event (log) | What moves | ms · easing | Reduced |
|---|---|---|---|
| **Black Lantern flip** (`flip`, owner) | The card pops where it was (120 Snap); lifts to the centre as a cover, FLIP from its box (360 Out, at 120); rays open from it as a circle (clip-path, 380 Out, at 160); cover turns: front to 90° (200 In, at 560), Black Lantern side from −90° (220 Out, at 760); glow flares (400 Linear, at 740); BLACK LANTERN! 2.2 → 1 (220 Snap, at 980); caption, tags, bar rise (200 Out, 60 apart, at 1100). Holds to 3400 or tap; then the card shrinks into its hand slot (360 In), rays close on it (260 In), tile lands (160 Snap). Haptic 60-40-60. | ≈ 3900 | Takeover fades in already turned, holds, fades out; tile swaps with a fade |
| **Flip, others** | Band drops −30 → 0 (240 Out, at 300); its mini turns rotateY 90 → 0 (280 Out, at 420); holds 2.4 s; slides up (200 In) | ≈ 3100 | Band fades in and out |
| **Rise** (`rise`: paid card, then `play` from discard) | Paid card pops (120 Snap) and drops into the gauge to 18%, −8° (360 In); a When-discarded tag floats to the burst (320 Out) and it pops (200 Snap); the Rise card grows out of the gauge from 35% to its table slot with a lantern glow (480 Out, at 700); RISE! slams (200 Snap); lands with a squash (140 Snap); RISE badge counts down (160 Snap) | ≈ 1300 | Paid card fades out; Rise card fades in on the table; numbers flash gold 150 |
| **To the Crypt** (`destroy` of an owned card) | Turns grey (200 Linear), drops into the Crypt count, 30%, −10° (380 In); the count pops 1.15 (160 Snap) and rolls. Replaces the base RRRIP! tear for owned cards; unowned cards keep the tear | ≈ 600 | Fades out; count flashes gold 150 |
| **Threshold on** (discard count crosses the line) | The 7th pip fills and pops 1.35 (160 Snap); gold floods the gauge left to right (clip-path, 280 Out); THRESHOLD ON slams (180 Snap); each Threshold tag in your hand turns gold, 60 apart (160 Snap) | ≈ 900 | Gauge and tags crossfade 150 |
| **Threshold off** (shuffle empties the pile) | After the base SHUFFLE! beat: pips empty right to left, 40 apart; gold drains right to left (240 In); tags fade back to ink (150). No pop | ≈ 520 | Crossfade 150 |
| **Draft: deal** (draft starts) | Rack cards fly in from the right face down and turn up (320 Out, 90 apart); the picking panel pops (200 Snap) | ≈ 900 | Rack fades in |
| **Draft: pick** (`pick`) | Tapped card lifts (160 Snap) and grows into the cover from its box (320 Out). On PICK: PICKED! slams (200 Snap), the cover shrinks into the panel (360 In), the rack card greys and is stamped, the next panel lifts (200 Snap). Others see only the panel change and the rack stamp | ≈ 1000 | Crossfades, stamp appears |
| **Surveil: open** | The top N cards come off the deck to their places, turning face up (360 Out, 110 apart); order discs pop (160 Snap, 60 apart) | ≈ 700 | Fade in |
| **Surveil: move** (tap) | Card lifts (100), arcs into the tray landing at −6° (420 ease-in-out); lands with a squash (140 Snap); a pip fills (160 Snap); the payoff burst pops and rolls (200 Snap). Back to the top: the same arc reversed | 560 | Fades out and in |
| **Surveil: reorder** (◀ ▶) | The two cards arc over each other (380 Out); their numbers pop (160 Snap) | 540 | Swap with a fade |
| **Surveil: done** | Top cards slide into the deck (300 In, 80 apart); tray cards drop into the pile (300 In); then the gauge plays Threshold on if it crossed | ≈ 500 | Fade out |
| **Crypt picker: open** | Headstones rise 70 → 0 (320 Out, 90 apart); each Crypt fans in, scale .6 → 1 (160 Snap, 40 apart) | ≈ 800 | Fade in |
| **Crypt picker: choose** | Card lifts out of its stone (240 Snap); beam grows from the ground (scaleY, 300 Out); the rest dims to 60% (150) | 300 | Ring and beam appear |
| **Crypt picker: play / return** | The card leaves upward to your table (420 In); after it resolves it drops back into its stone (520 Out, with a squash) | 420 + 520 | Fades out, fades back |
| **When discarded** fires | Gold tag (+2 / draw 1 / each foe discards) from the tile to the burst or the strip (320 Out); burst pops (200 Snap) | 520 | Tag fades in at the burst |

Order when they chain: Rise → (the card resolves, Power rolls) → To the Crypt. A Black Lantern flip waits for any takeover in front of it (attack, reveal) to close.


---

## After the answer

Build from the frames, the spec notes on them and this motion, beat by beat in `components/dc/motion/`, with a motion lab situation for each new event so it can be replayed on a phone and compared with these timelines. Ask before leaving any difference.
