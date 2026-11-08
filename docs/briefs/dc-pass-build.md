# DC pass: building rounds A, B and W (build log, 2026-11-08)

Design's handoff: `design_handoff_party_games/final_A/dc-pass/` (git-ignored; from the user's `Party Games.zip` of
2026-11-08 13:41). Read `HANDOFF_DC_PASS.md` (rounds A and B), `README_ROUND_W.md` (War of Light), `MOTION_ROUNDS_AB.md`
and `MOTION_ROUND_W.md`. Canvases: `design/DC Pass Round A.html`, `… Round B.html`, `… Round W.html`; the motion lab is
`motion-lab/index.html` (Round W group W1–W11). Card data for W: `war-of-light-cards.json`.

The user: "get to it"; the session may switch accounts when usage runs out, so **this file is the state**: tick each
step as it lands (with its commit), and note anything left or asked.

## Decisions already made

- **Corps colour: option A** (the user, 2026-11-08): the name bar is the Corps shade, the text box a 13% tint of the
  card type. Option B is not built.
- Open items from rounds A/B: the chat stays the existing one (design's lab chat was a stand-in; "the real chat will be
  its own pass", the user's answer to design); The Unburied leaves TAP (W13); Round B frames 11a–c are superseded by the
  five-step Rise in `MOTION_ROUNDS_AB.md` §11.
- Commander art and emote kits are not in this round (design: next round).

## Phases (each a commit; lab situations for what can be seen; shot at 390 × 844, 430 × 932, 375 × 667)

1. [x] **W cards** (#285): Corps option A on tile / mini / row / cover / thumb / choice card, the Corps named in the foot,
   no-Corps cards cream; keyword tags FALLEN, REBORN, TIDE N, DELIRIUM, STAYS (also Blackest Night's Ongoing cards),
   met = gold ✓; reminders on the cover; the set mark (`wolMk`) and WAR OF LIGHT set line.
2. [x] **W gauges** (#285): the Delirium gauge (seven type marks) on the pile rail with RISE N ›; the pile sheet (types line,
   WORKS FROM HERE, CAN RISE, the rest by type); the Tide chip under the Power burst.
3. [x] **B16 TAP / ON pill bars** (#286) (option E) replacing the in-play chips and ability chips; the pill note and USE tray;
   LOG on the seat strip. **W3–W4 commanders:** the commander's place at the head of the bars, its feet, WAITING,
   +2 badge, the call note and tray, crowns on foes' tokens.
4. [x] **B10 lobby** (#287): players first, THE GAME card, the setup sheet (War of Light in Task Force X's slot, greying
   Blackest Night), the REVISED | PRINTED switch.
5. [x] **Round A, screens 1–9** (#288–#294): news sheet, Not a scratch, recap, log (one sheet with chat), cards shown, choices,
   option questions, Play all / Undo / Look at the table, playing on while an attack is answered.
6. [x] **Round B, 11–15 and 17** (#296; lab situations and shots to come in their own commit, the user's ask): five-step Rise, Crypt shelves on a small phone, the draft rack's clips, Madness,
   Haunt, The Unburied from the pile sheet.
7. [x] **W5 knocked out / W8 Line-Up** (#297; lab situations later): the attacker's sheet (commander first), the victim's news line, NEXT OUT and
   NEW on the Line-Up; the Lantern Charge tile (W8).
8. [x] **Motion** (#298, #299; Reborn and Black Lantern sides keep their earlier beats): every beat in both motion specs, in `components/dc/motion/`, with a lab situation each.

## Log

- 2026-11-08: handoff unpacked; plan written; option A chosen.
- 2026-11-08: phases 1 and 2 built (#285); lab situations 74 (the tags) and 75 (the gauge and pile sheet).
- 2026-11-08: phase 3 built (#286): the bars for the base game, Blackest Night and War of Light (Justice League Dark
  and the Rework keep their rows); the commander's place, note and tray; crowns on tokens. Lab 76 (War of Light) and 77
  (Blackest Night). The pills' short words are `components/dc/pills.ts` (design's where its frames had them). The
  Unburied keeps a PILE pill until phase 6 moves it to the pile sheet (W13). An ON pill's note offers READ THE CARD in
  the tray (design drew only a TAP pill's note).
- 2026-11-08: phase 4 built (#287): `components/dc/DcLobbyPass.tsx`, the base game's lobby only (Justice League
  Dark and Origins keep theirs: design drew the base game's). The fifth seat's colour is ours (design drew four). The
  revised mark and reading a revised card (10c–10e) were already built with Blackest Night; not redone here.
- 2026-11-08: phase 5, screens 1–2 (#288): the news sheet and NOT A SCRATCH! (`NewsViews.tsx`, shared parts in
  `RoundA.tsx`). Ours: result-tag words for log kinds design didn't list (`happenedTag`); with no Defense (untouched)
  the screen shows the attack alone, since nothing names what spared you. The motion lab now carries an attack on when
  you answer last (it waited for the turn's phone, which the lab isn't).
- 2026-11-08: phase 5, screen 3 (#289): the recap sheet. The turn's Power is new engine data: `spend()` in core.ts
  (every place Power is paid) keeps `turn.spent`, and the cleanup entry logs left + spent. Lab 25d writes a full turn
  into the log (the real one stops at Darkseid's First Appearance and Poison Ivy's show panel). Ours: more than four
  cards scroll sideways; fewer than four sit left, not spread.
- 2026-11-08: phase 5, screen 4 (#290): the log. Open item 1 (the chat) settled as the real chat: LOG | CHAT tabs in
  the one sheet's head (design's lab chat was a stand-in). New engine data: `turnCount`, logged on each turn entry's
  `count` (rooms from before count from their next turn; their old turns have no number). Lab 25e writes design's
  three turns into the log. Ours: a PLAYED line with no Power gives the card's first sentence.
- 2026-11-08: phase 5, screen 5 (#291): the shown screen. Ours: several top cards at once (X-Ray Vision) side by side, smaller, a line each; the group tags for Deathstroke and The Anti-Monitor say how many count. The motion's show panels are gone. From here: batches (6–9 in one commit), one shot size.
- 2026-11-08: phase 5, screens 6–7 (#292): restyled ChoiceView in place. Not built yet: Two-Face's split coin screen (7a, needs your deck's costs), the put-in-order layout (6d), 6c's two sections (piles stay tabs). The zone has no question words, as design says.
- 2026-11-08: phase 5, screens 8–9 (#293). Ours: the answers panel shows only over a hand of four or fewer (design: the space above a short hand); 9c (everyone answered) rarely shows, since the engine carries on at the last answer.
- 2026-11-08: Round A finished (#294): 7a, 6d, 9c; every Round A screen shot at 390 and 430 (the user's sizes) and fixed to fill 430. Lab 15d is 6d. Ours: 9c's band is held 2.5 s, since the engine carries on at the last answer.
- 2026-11-08 (#295): the user's answers: cards shown go by themselves (they're news, not questions); the hand tiles keep growing with the phone (ours).
- 2026-11-08: Round B built (#296), lab situations and screenshots deferred to one later commit (the user's ask). Not seen yet: Haunts sheet, UNBURIED ›, TAKE ›, PAY FOR RISE banner, the risen note. The commander draft (W9c) is the same rack. Ours: the Haunts badge opens the list; the Crypt tab is unchanged (15d's Haunts-first is still to do).
- 2026-11-08: W5 and W8 built (#297). Ours: the knock-out sheet picks then confirms in the bar; NEW is whatever the last refill brought in.
- 2026-11-08: motion, first batch (#298): Rise (steps 3–4), Madness, Haunt, Fallen, the Line-Up moving on, knocked out, called. Not yet: the Madness card's bounce and waiting for Surveil, the Haunt pill jumping to the front of ON, Rise step 5's badge and pill print, the draft rack's lift, the pill bars' own motion (16), Tide met's tag sheen, the foe's crown crossfade (W8), Reborn and Black Lantern sides (BnFlips has its own), and a lab situation for each (the user's later commit).
- 2026-11-08: motion, second batch (#299): the list left by #298, apart from Reborn and the Black Lantern sides (BnFlips' own beats stay). Next: the lab-situations commit (the user's ask), then 15d.
- 2026-11-08: the lab commit (#300): situations 78–82 (wl-knock, wl-knocked, wl-lineup, bn-unburied, bn-haunts), one changes-lab entry for the whole pass (the user's ask: everything in one place), shots at 390 and 430 of the new ones. Fixed from them: the knock sheet's rule capitalised, the Lantern Charge line fits at 390, the gauge's words give way to UNBURIED ›. Still open: 15d.
- 2026-11-08: the last of the pass (#301): 15d; Reborn and RESTORED! to the motion spec; a card's own Fallen logged (it wasn't, so FALLEN! never played); the knocked-out news seen at 430. The pass is built.
- **To ask the user:** design's frames draw a hand tile at Blackest Night's fixed size (text 12.5, a 54 picture); ours
  grows with the phone (the user's rule), so long text is cut on a six-card hand, worst at 375 × 667. Keep ours, or
  match design's size?
