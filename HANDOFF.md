# Where things stand

The short, current picture. Standing rules and the map of the other docs are in `CLAUDE.md`; each game's detail is
in `docs/games/`; the history is in `docs/decisions.md`. Keep this file under a page: when something here is done,
remove it rather than adding to it.

Last updated 2026-10-20.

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
| 7 Wonders Duel | base game complete | yes |
| DC Deck-Building Game | base set, 2–5 players, all cards automated, played on phones; the Reactions not built; Justice League Dark planned | yes |

Home: the stack is Clocktower, Fake Artist, What On Earth, Harmonies, 7 Wonders Duel; beside it, Wingspan Pocket (a coming-soon placeholder, #133) and the DC Deck-Building Game. Spyfall and Two Rooms are on More games.

## Now: Justice League Dark (the DC game's second set)

The work in hand, started 2026-10-20 and handed to a new Claude account. Read `docs/games/dc-jld.md` (the rules, what
is new against the base-set engine, the order to build in, and five questions to ask the user first) and
`docs/games/dc.md` (the base set as built). The card data is done (`docs/data/jld/`, every card checked against the
rulebook); nothing else is. The Claude Design account changed too, and the new one is set up: its "Party Games"
project has the app's design system (synced 2026-10-20). For the design round, `docs/briefs/dc-jld.md` says what to
attach (the DC look's pack, `design_handoff_party_games/dc-jld-pack.zip`, and phone screenshots) and what to send.

## Most recent work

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

- DC: the four rules TODOs (the user has seen nothing wrong in play) and the handoff's §11 questions; Reactions (§11 Q8) approve or drop.

- The `useGame` rewrite (#126) on phones: create, join from a second phone, leave and rejoin, one solo test.
- 7 Wonders Duel: four rules decisions and most card data against the rulebook (`docs/games/duel.md`, "Open"); away and reconnect on two real phones.
- Harmonies: re-measure the Hard bot since the river rule changed (#99).
- The app's self-update (#100) can't be tested locally; watch it on the next deploy.

### To build

- Wingspan Pocket (2–5 players, base game plus the advanced goals; no Automa or bots yet): card data done (`src/data/wingspanCards.ts`, from the BGG spreadsheet, kept in `docs/data/`); its Claude Design brief is `docs/briefs/wingspan.md` (not yet sent); then `docs/adding-a-game.md`. Rules: the official rulebook r14. To rule on: what `[gain_…]` means beside `[draw_…]` (3 birds), and the two "draw blind from 1 food deck" birds.
- Prey: 19 role glyphs; the tier 1 to 3 upgrades.
- Clocktower: a night-order view for the host; joining late as a traveller; the true answer in the end-of-game story.
- A game still waits on an away player's turn (only Harmonies can skip one); two phones claiming one seat at once both get it.
- A "Reconnected" toast; sound effects.

### Clean-up

- `SeatingOval`'s night pool modes (`poolAt`, `poolClassName` and their CSS) are unused. So are parts of what design supplied (see #126).
- `DayScreen.tsx` has one known `exhaustive-deps` warning, left on purpose (#70).
- `.claude/worktrees/agent-ac29905f1a453695e` is an old agent worktree with uncommitted changes to five files; delete it once the user has confirmed nothing in it is wanted. The retired branches still exist on GitHub, as do the merged `claude/issue-*` branches.
- `Claude outputs/` and `SKILLFRONTEND.md` are untracked in the repo root.
