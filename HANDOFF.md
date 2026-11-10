# Where things stand

The short, current picture. Standing rules and the map of the other docs are in `CLAUDE.md`; each game's detail is
in `docs/games/`; the history is in `docs/decisions.md`. Keep this file under a page: when something here is done,
remove it rather than adding to it.

Last updated 2026-11-11.

## The games

| Game | State | Solo test |
| --- | --- | --- |
| Clocktower: Trouble Brewing | all roles automated | yes |
| Clocktower: Bad Moon Rising | all 25 roles automated (the Soothsayer stands in for the Cannibal) | yes |
| Clocktower: Prey | economy and all base role mechanics; tier 1 to 3 upgrades not built | yes |
| A Fake Artist Goes to New York | complete | no |
| Skull | complete (More games only) | no |
| What On Earth | free-for-all and teams; Skeleton Crew co-op not built | yes |
| Spyfall | complete, preset or player-made locations | yes |
| Two Rooms and a Boom | basic game: deals roles and rooms, runs the clock | yes |
| Harmonies | complete with bots and Nature's Spirits; 1–6 players (5–6 is our own variant, #127); first-game hints not built | yes |
| 7 Wonders Duel | base game complete; a motion lab at `/#/duel-lab` (#202) | yes |
| Lord of the Rings: Duel for Middle-earth | round 2 built: every screen at three sizes, drawn art, motion M1–M46 (#190); the first playtest's fixes and calls built (#191); design's round 3 built (#195, #196); every Alliance token has its own picture (#199); the popup for every move, a table that stands still, a motion lab (#201); six Landmark costs estimated; not yet played on two phones | yes |
| DC Deck-Building Game | base set, 2–5 players, all cards automated, played on phones; the Reactions not built. Justice League Dark: rules, every card, the night edition and all its art built. Blackest Night, our own graveyard expansion (Rise, Surveil, Threshold, the Crypt, Black Lantern backs, four draft heroes): engine, tests, all 59 pictures, and design's screens and motion built (#265, #266). Both: attacks you play on through, Play All, the news and log, the long final count (#228), not yet played on two phones. | yes (base set) |
| DC Origins (the DC game rebuilt around engines, More games) | engine, all 180 cards, tests and a lab situation (62) built on the DC engine; plays on the DC screens until Claude Design's handoff (#274) | yes |
| The Rework (the user's own DC redesign, More games) | every rule and card built and tested, on the DC engine, in its own look (Direct Edition, Claude Design's handoff), its motion in full, its art picked (#241, #252, #253, #254) | yes |

Home: the stack is Clocktower, Fake Artist, What On Earth, Harmonies, 7 Wonders Duel; beside it, Middle-earth and the DC Deck-Building Game (#192). Spyfall, Two Rooms, DC Origins and the Wingspan Pocket placeholder are on More games; the Rework is set aside (#275).

## Now: design and code in step, then 7 Wonders Duel and Lord of the Rings Duel

Started 2026-10-26. The order the user set:

1. **Give Claude Design the whole app (#182, #183).** One project, a group per game, every game's real screens in
   situations played through its rules: all 138 parts synced (#185). Done.
2. **7 Wonders Duel's kinks.** Bugs: the front row isn't in the pile's left-to-right order (`Play.tsx` lists open
   cards in structure order); "reveals N" is sometimes missing when cards will turn over. Seen in the design
   previews (2026-10-26): the end screen's two-line title ("You take their capital") is covered by the panel under
   it; the "reveals 1" tab covers the card's colour label; a long Wonder cost runs under its price badge. Then a design round:
   the tree, which science token was taken, Wonders being built, what you can afford; and the motion built in full.
3. **The pipeline:** handoffs in the repo, a side-by-side check of design's frames against the app, no silent
   simplification (each spec item built or answered).
4. **Lord of the Rings: Duel for Middle-earth**: round 2 built from design's route A handoff (#190), beside Home's stack;
   the user's first playtest list built where it was a fix or the user's call (#191). Design's round 3 answer
   (`final_A/lotr/v3/`, local) is built (#195, #196). Next: play it on two phones; replace the six estimated Landmark
   costs if a copy turns up.

## Justice League Dark (the DC game's second set)

Started 2026-10-20. Read `docs/games/dc-jld.md` (the rules, the rulings, what's built, what isn't) and `docs/games/dc.md`.
Done (2026-10-21): the card data, the design round (`design_handoff_party_games/final_A/dc-jld/`, local only), the
engine split for two sets (`src/utils/dc/`), Justice League Dark's rules and every card (`jld.ts`, `jldCards.ts`),
and the screens, in the existing Newsstand layouts with a night edition. Next:

- **Design round 3 is built** (2026-10-22, #177): the rack's grid, watching's ribbon and sheet, the Your-cards spread,
  the mystic motion. Handoff in `design_handoff_party_games/final_A/dc-jld-2/` (local); what was simplified is listed
  in `dc-jld.md`.
- **Keep playing it on phones** and check 375 × 667. The rulings where the cards are vague are listed in `dc-jld.md`:
  confirm or change. Solo test mode with the new set is untried.
- **Maybe later:** the separate Justice League Dark Expansion (Circe and the villain characters, Super Hero Nemeses,
  Cursed Weaknesses, the 2-v-2 Team variant); not started.

## DC Origins (the DC game rebuilt around engines)

Built 2026-11-06 (#274); read `docs/games/dc-origins.md`. Next:

- **Claude Design's handoff:** the brief is `docs/briefs/dc-origins.md` (sent with `Claude outputs/dc-origins-for-design/`). Then build its screens, its Home box and its own lamp, emblem and card back.
- **Play it on phones** on the DC screens meanwhile (solo test mode works), and confirm the rulings in `dc-origins.md`.

## The Rework (the user's own DC redesign): set aside

Hidden from Home, More games and solo test mode (#275) until the user picks it up again. An unfinished rewrite of its card pool is kept in `Claude outputs/rework-wip-2026-11-06/`. When it's picked up:


Built 2026-11-04 from the user's build spec (`docs/data/rework/build-spec.pdf`); read `docs/games/dc-rework.md`. Next:

- **Play it on phones** in its new look (Direct Edition, #252): 2 players and 5–6, the 375-wide phone above all.
- **Confirm the rulings** the spec left open (`dc-rework.md`, "Rulings added", 16 of them) and play it on phones, 5–6 players above all.

## Most recent work

- **2026-11-11:** War of Light: the whole-set rework is built (#310): Devour, Resurrect, Dredge, Tithe, eighteen Black Lantern cards with Evolve, the commanders retuned, the review's verdicts applied; the new tags and Dredge's question are our own, no design round; lab situations 71, 74, 88, 89; the artifact's Rework tab is retired (its "This patch" lists every change). Next: play it on phones (Dredge's question at the end of a turn, and how often it asks, above all); the user rules on Martian Manhunter's Adjust and reviews White, Blue and Violet; then design's round for the #310 screens.
- **2026-11-10:** War of Light, second playtest (#305): Cycle the Line-Up (1 Power, once a turn), no random-discard or engine-breaking Attacks, 16 Defenses, Mongul and Glomulus nerfed, TOP CARD! steady; the set artifact is now https://claude.ai/artifact/3sARj9cqDHgmgw53kNXPvG. Then (#306) Undying in Rise's place (the Rework tab's Black, live) and Madness off the deck too, on your own turn. Then (#307) the general cards cut: 177 cards, six colours. Then (#308) Victory Points for 3 Power in the Kicks' place, two Line-Up cards out a turn, two of a colour at most; and the whole set reworked in the artifact's Rework tab (Red Devour, White Resurrect, Dredge on Black, Red and White, two Black Lantern cards a colour with Evolve, Fallen and Reborn cut, keywords 11–13 copies each, commanders retuned). Built in #310.
- **2026-11-08:** Playtest fixes, batch 2 (#303): the strip, vote kick, aimed Attacks, In play tab, the news sheet's top, Zox, Corps colours.
- **2026-11-08:** Playtest fixes, batch 1 (#302): the Line-Up moves every turn, tax +1, "may" destroys, Play all, Delirium on the player sheet, Krona's First Appearance readable, chat, log, draft names.
- **2026-11-08:** The DC pass is finished (#301): 15d, Reborn and RESTORED!, Fallen logged. Next: play it on phones.
- **2026-11-08:** The DC pass in one changes-lab entry (#300), with lab situations for the knock-out sheet, NEXT OUT, The Unburied and the Haunts. Next: 15d; play it on phones.
- **2026-11-08:** DC pass motion, second batch (#299): lit Haunts first in ON, pops on pills, crowns, badge and Tide tags, Madness's bounce. Next: the lab-situations commit.
- **2026-11-08:** DC pass motion, first batch (#298): Rise, Madness, Haunt, Fallen, Line-Up moving on, knocked out, called.
- **2026-11-08:** DC pass War of Light W5, W8 (#297): the knock-out sheet and news, NEXT OUT and NEW, the Lantern Charge line.
- **2026-11-08:** DC pass Round B built (#296): Rise, Crypt shelves, the draft rack, Madness, Haunts, The Unburied. Lab situations and shots in a later commit.
- **2026-11-08:** Cards shown go by themselves (#295); hand tiles keep growing.
- **2026-11-08:** DC pass Round A finished (#294): Two-Face's coins, put in order, everyone answered; every screen checked at 390 and 430.
- **2026-11-08:** DC pass phase 5, Round A 8–9 (#293): Play all / Undo / back to the question, and your Attack's answers. Round A done but 7a, 6d, 9c.
- **2026-11-08:** DC pass phase 5, Round A 6–7 (#292): choices are the drop zone, options are answer rows.
- **2026-11-08:** DC pass phase 5, Round A 5 (#291): HANDS SHOWN! and TOP CARD! screens until OK.
- **2026-11-08:** DC pass phase 5, Round A 4 (#290): the log is design's sheet, turns numbered; the chat keeps its tabs in it.
- **2026-11-08:** DC pass phase 5, Round A 3 (#289): the recap is a sheet from the bar, with the turn's Power.
- **2026-11-08:** DC pass phase 5, Round A 1–2 (#288): the news sheet and NOT A SCRATCH!.
- **2026-11-08:** DC pass phase 4 (#287): the base game's lobby, players first, with THE GAME card and the setup sheet.
- **2026-11-08:** DC pass phase 3 (#286): the TAP and ON pill bars (base, Blackest Night, War of Light), War of Light's commander place, call note and crowns.
- **2026-11-08:** DC pass, round W, phases 1–2 (#285): the Corps on War of Light's cards, the new tags, the Delirium gauge, the pile sheet, Tide's chip; the pass's plan in `docs/briefs/dc-pass-build.md`.
- **2026-11-08:** DC: War of Light's pictures, 179 picked and in the game; 24 redrawn to pick again (#284).
- **2026-11-08:** DC: War of Light rebuilt (#283): commanders, Tide counting discards, Violet's Delirium (Linger and Threshold cut), 200 cards, ten Super-Villains, the Lantern Charge; lab 73 calls a commander; the design brief rewritten (13 questions). Next: the user plays it to tune commander costs; pick the new pictures; send the brief.
- **2026-11-08:** DC: War of Light: unique cards instead of copies, a Black Lantern front in every colour, 121 designs and 150 cards (#282). Next: pick the new cards' pictures with the rest.
- **2026-11-08:** DC: War of Light's line-up moves on when nothing left it; Madness on 10 cards, Fallen on 9, eight Black Lanterns, 149 cards (#281); lab situation 72; the artifact's new Saturation table. Next: pick the new cards' pictures with the rest.
- **2026-11-08:** DC: War of Light, a set of its own in the lobby's next expansion slot (#280): the Lantern Corps, three macro decks, eight keywords, 135 cards, 8 Super-Villains, 12 heroes; engine and 60 random games tested; lab situations 68–71; the set at https://claude.ai/artifact/V5siyXXurQRdNV4PjHZkJk. Next: pick its pictures (two of each in ComfyUI's output, `tools/dc-art/sheet.jpg`), send `docs/briefs/wl-design.md` to Claude Design, play it on phones.
- **2026-11-06:** The Rework set aside: off Home and solo test mode (#275).
- **2026-11-06:** DC Origins, a new game on the DC engine: the Team, Attach, Charge and Corrupt, ten archetypes, Unknown Origins, four stacks, trophies, 180 cards, tested in 24 random games; on the DC screens until design's handoff, lab situation 62 (#274).
- **2026-11-06:** DC: The Flash and Green Lantern revised for Blackest Night games (+1 for each card that draws; +1 for each name past the third), Kid Flash and Super Speed as their speed lane; lab situations 59–61 and the patch's card list at `/#/bn-set?patch=273` (#273).
- **2026-11-06:** DC: two heroes for Blackest Night with the base set revised: Nightwing (+1 for each Hero) and Black Canary (+2 for each Attack, the first draws), lab situations 57–58 (#272).
- **2026-11-06:** DC: Blackest Night's full set list at `/#/bn-set` (from the changes lab): every card revised, new or as printed (#271).
- **2026-11-07:** DC: Blackest Night built around its decks (#279): Madness, Haunt, Ongoing cards of every type with buttons, 28 new cards, three heroes, every base card in a lane; balance checked in the workbook. Next: send docs/briefs/dc-design-pass.md to Claude Design (the design pass for every stand-in screen and the new rules); play it on phones; pictures for the new cards and heroes.
- **2026-11-07:** DC: keyword tags centred on their line, the emote hold no longer shuts the picker as you let go, the Super-Villain reveal's OK works on a PC (#278).
- **2026-11-07:** DC: Brainiac's swap says whose card came back or went where; the Crypt picker fits one screen with no sideways scrolling (#277). The full card list with the graveyard counted is a public artifact (https://claude.ai/artifact/Ya7gibRev5uRwXPsT5TBj4).
- **2026-11-07:** DC: Blackest Night patch #276: Rise to the Crypt or the bottom of the deck (your pick), Gentleman Ghost, Resurrection, Hawkman and The Black Racer buffed, Cyborg nerfed when revised. Next: play it on phones.
- **2026-11-06:** DC: Blackest Night games revise half the base set (26 cards, three First Appearances) so a card that fits your hero's lane beats the biggest card; J'onn nerfed, Doomsday Rises, Locations +2 on the third; every discard an attack forces is random; our own REVISED mark; the lobby picks REVISED or PRINTED base cards (#270). Next: play it on phones and tune.
- **2026-11-06:** DC: Blackest Night: Rise shown step by step (pile, hand, table, Crypt), Surveil's flight into the pile redone, Book of the Black's Crypt cards bigger on short phones (#269).
- **2026-11-06:** DC: Blackest Night after the user tried it: eleven names that repeated the base set or JLD replaced (new pictures), READ, Look at the table and ↶ Undo on Surveil, the Crypt picker and choices, bigger Crypt cards, the flip waits for its button (#267). Waiting on design: a calmer lobby, back to hand and what you bought on the rack's bar, emotes for the four new heroes.
- **2026-11-06:** DC: Blackest Night's screens and motion from design's handoff, all 12 steps: lobby (base game or JLD, expansions shelf, HERO DRAFT and OPEN ROOM switches), the players + 1 draft, the pile rail, Rise, Surveil, the Crypt picker, the Black Lantern flip, the Crypt tab, the end (#266). Next: play it on phones.
- **2026-11-05:** Development tools shows everyone the tutorials and Report an issue, at the top; the rest only on a phone with the approval password, which Owner's tools at the foot of the page checks (#263).
- **2026-11-05:** Open rooms built from Claude Design's round: the pill on Home's place card, the list as tickets (live, a left room says why), Join filled from a ticket, and the List switch and Listed chip in all eleven lobbies (#260, replacing #251). Next: try it with two real phones, then the backend and logins.
- **2026-11-05:** DC: Blackest Night redone as a graveyard set, the first of four one-archetype expansions (Task Force X, Legion of Doom, Apokolips to follow): engine, tests, lab situations 41–43 and its 59 pictures; the brief for its screens is with Claude Design (#265). Next: build design's frames, then play it on phones.
- **2026-11-05:** DC: Blackest Night, our own expansion for the base set (the first version, replaced by #265): 46 cards, 3 Super-Villains, Firestorm and Hawkman, Madness, Cycling, Flashback and Morbid, and the hero draft (the first to pick plays last), in the lobby as two rows; our own layout, no design round (#264). Next: play it on phones; pictures for 21 cards and Firestorm.
- **2026-11-05:** Full tutorials: Middle-earth and DC each have a part two that plays to the end (Middle-earth's chapters II and III; DC's later game in both sets, the final count included) (#262). Before that, the DC tutorial's part one (#261). Next: try all four parts on a phone.
- **2026-11-05:** Tutorials: Development tools › Tutorials lists every game; Duel for Middle-earth's is built (21 steps on the real screens, a scripted Priya, four guided moves, then play on), its guide drawn without design at the user's ask (#257). Next: try it on a phone, then Clocktower's shared flow with Trouble Brewing (`docs/tutorials.md`).
- **2026-11-04:** The Rework, second round: Batman's destroy fixed (the 10-card floor missed the cards played), the Pack as JLD's picture tiles, ↻ SEE steady, no Training toast on your own turn (#256).
- **2026-11-04:** The Rework after playing it: Super-Villains as trophies with a reward, Transform chosen as you play the card (into your hand), no clearing the Pack, Accelerate unlimited; the base game's type colours, a bigger zoomed card, ↻ SEE, JLD's transform takeover, undo on the Pack (#255).
- **2026-11-04:** The Rework's motion in full (every row of design's timing tables) and its art: the user's picks for all 158 cards (#253, #254).
- **2026-11-04:** The Rework in its own look, Direct Edition, built in full from Claude Design's handoff: card faces with sources, pips and the price now, the wheel, the draft, the Pack at 4–12, Transform from the table, the card call, the beats, the end, a masked rookie per seat (#252). Every card at `/#/rework-cards`.
- **2026-11-04:** The Rework, a game of its own on More games (the user's DC redesign): the Backstory draft, the Pack, pips, all 15 keywords, Transform, 158 cards, 14 Super-Villains, six seats, a motion lab at `/#/dc-lab/rework` (#241).

- **2026-11-03:** DC: Play All one card at a time again (hand stays, drawn cards dealt first); a watched buy flies as an upright card; a hit that did nothing says "didn’t affect you"; an attack you closed never comes up again; away players are always waited for; a watching phone with a dead connection reconnects; the ribbon's newest card stays inside it; revealed hands are shown (Sinestro and the rest); the recap and news panel come at once (#234). The connection and double-attack fixes are untested on real phones.
- **2026-11-03:** DC: the host's Skip appears only after 30 s away and is logged, for players skipped at random; the lobby's room code fits small phones; you can look away from an attack to the table and back (#235). Next: in-game chat and emotes, waiting on Claude Design.
- **2026-11-03:** DC: hero emotes and in-game chat from design's handoff (`final_A/dc-chat`): Batman drawn, every other hero on the stand-in; the Play All count lands with its tag; a gained card flies upright (#236). Next: try table talk on phones.
- **2026-11-04:** DC: 16 taunts and memes per hero, 24 in all, in the picker's REACT | TAUNT | MEME tabs (#240).
- **2026-11-03:** DC: the emote picker greys nothing, emotes are smaller, your own come from your hero's disc (#239).
- **2026-11-03:** DC: all 18 heroes' emotes drawn (#238); a chime when you're needed; Play All plays drawn cards as they turn face up; your hand shows while a First Appearance asks at the end of your turn (#237).
- **2026-11-03:** DC: long names on the top bar condensed to fit, and LOG no longer pushed off it; a tap anywhere on the recap closes it; the final count holds its gold chips long enough to read (#233).
- **2026-11-03:** DC: Play All in rounds with Locations first and a question kept for last; the final count names what Bizarro and the +5 cards earned; the recap closes on a tap; an answer that didn't reach the room is sent again; a room write stuck on a dead connection reconnects (#232). The last two are untested on real phones.
- **2026-11-02:** DC: an away player's turn passes only when the host presses Skip, never on the 30 s timer; an answer of nothing (Bulletproof's Skip, TAKE IT) now reaches the room from another phone (#231).
- **2026-11-02:** DC, both sets: attacks reach everyone at once and you can play on meanwhile, Play All, a panel for what was done to you, what the last player bought, LOG on every screen, the ribbon in the base set, a long final count, S23 sizes (#228). Next on the user's list: game balance.
- **2026-11-02:** Lord of the Rings: look around before making a choice (#227).
- **2026-11-02:** Lord of the Rings: the printed Landmark costs, and a card tapped straight after another no longer vanishes (#226).
- **2026-11-01:** Harmonies: a motion lab with every major moment of a game (`/#/harmonies-lab`, #225).
- **2026-11-01:** Justice League Dark, the third motion list: END TURN straight to watching, Back turns the card over, a Seal's draw shown, a watched Seal mid-screen (#221).
- **2026-11-01:** Justice League Dark, the second motion list: Back turns into the hand's card, the next card under a swipe, no banners on your own turn, Transform's counts on time (#220).
- **2026-11-01:** Justice League Dark's fixes tried step by step in the changes lab; its motion lab has no debugging panel (`?dcmotion` brings it back, #219).
- **2026-11-01:** Justice League Dark: ten motion fixes from the phone: screens turn instead of cutting, Back shrinks a card onto its tile, Seals fly the small tile, a bolt for Surge (#218).
- **2026-11-01:** 7 Wonders Duel: every Wonder chosen and flying to its slot, both sets before Age I; all tokens in one panel; the opponent's skyline in colour; cities scroll during a move; long names condensed (#214). A notch for each step of the front line (#215).
- **2026-10-31:** Lord of the Rings Duel: a covered card slots back behind the tree, the enemy bar outlined, long names give way to resources; a clearer changes lab; one button for the motion labs (#205). To confirm on a phone: the art shift after changing tabs (not reproducible off a phone).

- **2026-10-31:** Lord of the Rings Duel: the second polish list: every chapter deals, the first too, face down with no flash first, cards fly down from the tree into the row, tabs slide with their cards, a covered card's read lands behind the cards over it, the shared dot in the other side's colour, a danger strip that stays up (#204).

- **2026-10-31:** The changes lab: pick a commit, try what it changed (`/#/changes`, #203).

- **2026-10-31:** Lord of the Rings Duel: every move of the other player told in the popup, its card flying on from the window; the table stands still (fixed frame, one larger row or two, no 2 × 2 → 3 × 1 → 2 × 2); rings drawn one by one; Regions on the layout's red strip (#201). Motion labs for it and 7 Wonders Duel (#202).

- **2026-10-29:** Lord of the Rings Duel: each Alliance token's own picture in C4, from design's art-v4 (#199).

- **2026-10-28:** Lord of the Rings Duel: design's round 3 built (the shrinking road and its bonus marks, the map with flags and pieces, the Landmarks view, the Alliance panels; #195, #196).

- **2026-10-28:** Lord of the Rings Duel, round 2: design's route A built in full: every screen at 430, 390 and 375 wide, the drawn art generated from design's scripts, and the motion M1–M46 (#190). Then the first playtest list: the 29-space road, edge-to-edge card art, reads lifting cards out of the row, and the beat flickers fixed; the rest asked of design (#191).

- **2026-10-26:** Claude Design's design system holds every game, grouped, with each game's real screens in set situations (#182, #183). The previews found a Bad Moon Rising bug: the Soothsayer could never guess (fixed, #184), and layout faults in Duel and Two Rooms (in their docs' Open lists).

- **2026-10-21:** DC: Justice League Dark built through step 6 of its plan: card data in code, the engine split for two sets, the set's rules and every card, the screens in a night edition (#161–164).

- **2026-10-17:** the DC Deck-Building Game built from its handoff: card data, rules engine, every screen, Home box (#135).
- **2026-10-17:** Home reshuffled for the next two games, Wingspan Pocket and the DC Deck-Building Game, as placeholders beside the stack (#133).
- **2026-10-17:** 7 Wonders Duel: Wonders readable in full in the draft and the game, skyline Wonders on the ground, guild glyphs wrap, the board view fits without scrolling (#132).
- **2026-10-14:** docs split out of this file; `gameLogic.ts` broken into `src/utils/botc/` (#125); `useGame.ts` rebuilt around `gameDefs.ts`, dead code removed, `docs/adding-a-game.md` and `/ship` added (#126). No behaviour change intended; the `useGame` change touches creating, joining and leaving in every game and has only been checked by tests and the build, not on phones.
- **2026-10-13:** solo test mode's floating switcher (#122); Simulate iPhone 14 size (#121); the phone-size preview at `/#/devices` (#120); three rounds of 7 Wonders Duel layout fixes (#117–119).
- **2026-10-12:** 7 Wonders Duel built, steps 1 to 11 (#106–116).

## Next

### Clocktower's engine

- `src/utils/botc/resolveNight.ts` is still one 1,280-line function (`resolveAllNightChoicesInner`), with all three scripts' roles (Prey's alone is a 180-line block) sharing its local variables. Breaking it up is a real refactor, not a move, and wants tests for each script's night first (today's tests cover little of Bad Moon Rising's night and none of Prey's).
- `endDayInner` in `day.ts` is 290 lines with about ten return points, the source of #25 and #37.

### To check or confirm

- DC: Blackest Night on phones: Threshold at 7, no deck floor, Black Lantern Max Lord's Rise (#265); the screens' motion (#266); the revised base set's balance and the REVISED mark (#270); Nightwing's and Black Canary's numbers, and their own pictures from design (#272); The Flash's and Green Lantern's new numbers (#273).
- DC: play #228 on real phones, above all an attack played on through; Claude Design could review what was built without it.
- DC: the four rules TODOs (the user has seen nothing wrong in play) and the handoff's §11 questions; Reactions (§11 Q8) approve or drop.

- The `useGame` rewrite (#126) on phones: create, join from a second phone, leave and rejoin, one solo test.
- 7 Wonders Duel: four rules decisions and most card data against the rulebook (`docs/games/duel.md`, "Open"); away and reconnect on two real phones.
- Harmonies: re-measure the Hard bot since the river rule changed (#99).
- The app's self-update (#100) can't be tested locally; watch it on the next deploy.
- Issues no longer fix themselves: approve one in the app (Development tools › Issues › Approve fix; `ISSUE_APPROVE_PASSWORD` is set on Vercel), with the `approved` label or with a `/fix` comment (#242). The first real in-app approval is still to be seen working. Dependabot no longer proposes majors (#250); Firebase 13, React 19, Vite 8, Tailwind 4, TypeScript 7, ESLint 10 and react-router 7 each need their own branch and testing (#243).

### To build

- Infamy (the user's own pirate game, 2–5 players): source transcribed, rules in `docs/games/infamy.md` (eleven calls to confirm under Open), Claude Design brief `docs/briefs/infamy.md` (not yet sent; attachments in `Claude outputs/infamy-for-design/`). While design works: the data, the map generator and the rules engine with tests (#200).
- Wingspan Pocket (2–5 players, base game plus the advanced goals; no Automa or bots yet): card data done (`src/data/wingspanCards.ts`, from the BGG spreadsheet, kept in `docs/data/`); its Claude Design brief is `docs/briefs/wingspan.md` (not yet sent); then `docs/adding-a-game.md`. Rules: the official rulebook r14. To rule on: what `[gain_…]` means beside `[draw_…]` (3 birds), and the two "draw blind from 1 food deck" birds.
- Prey: 19 role glyphs; the tier 1 to 3 upgrades.
- Clocktower: a night-order view for the host; joining late as a traveller; the true answer in the end-of-game story.
- A game still waits on an away player's turn (only Harmonies and the DC game, by the host's Skip, can skip one); two phones claiming one seat at once both get it.
- A "Reconnected" toast; sound effects.

### Clean-up

- `SeatingOval`'s night pool modes (`poolAt`, `poolClassName` and their CSS) are unused. So are parts of what design supplied (see #126).
- `DayScreen.tsx` has one known `exhaustive-deps` warning, left on purpose (#70).
- `.claude/worktrees/agent-ac29905f1a453695e` is an old agent worktree with uncommitted changes to five files; delete it once the user has confirmed nothing in it is wanted. The retired branches still exist on GitHub, as do the merged `claude/issue-*` branches.
- `Claude outputs/` and `SKILLFRONTEND.md` are untracked in the repo root.
- The main bundle is 2.1 MB because every game is in it; the offline-cache limit was raised to 3 MiB (#228). Loading each game on demand (`lazy`) would shrink it.
