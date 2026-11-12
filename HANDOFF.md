# Where things stand

The short, current picture. Standing rules and the map of the other docs are in `CLAUDE.md`; each game's detail is
in `docs/games/`; the history is in `docs/decisions.md` (search it by number). Keep this file to one page: replace a
line when it changes, remove it when it's done, and keep only the last five "Most recent work" lines.

Last updated 2026-11-12.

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
| Harmonies | complete with bots and Nature's Spirits; 1–6 players (#127); first-game hints not built | yes |
| 7 Wonders Duel | base game complete; motion lab `/#/duel-lab` (#202) | yes |
| Lord of the Rings: Duel for Middle-earth | design's rounds 2 and 3 built (#190–#201), motion lab `/#/lotr-lab`; six Landmark costs estimated; not yet played on two phones | yes |
| DC Deck-Building Game | base set complete, Reactions not built; Justice League Dark complete; Blackest Night (our graveyard expansion, #265–#279) and War of Light (our Lantern Corps set, #280–#310) built; not yet played on two phones | yes (base set) |
| DC Origins (More games) | engine, all 180 cards, tests, lab situation 62 (#274); on the DC screens until design's handoff | yes |
| The Rework (set aside, #275) | every rule and card built and tested in its own look (#241–#256); hidden until the user picks it up | — |

Home: the stack is Clocktower, Fake Artist, What On Earth, Harmonies, 7 Wonders Duel; beside it, Middle-earth and
the DC Deck-Building Game (#192). Spyfall, Two Rooms, DC Origins and the Wingspan Pocket placeholder are on More games.

## Most recent work

- **2026-11-12:** Foundations (#320): lazy screens (bundle 2.86 MB to 1.45 MB), error boundary, name stays BotC, `?join=CODE` links, CI lockfile fixed.
- **2026-11-11:** Patch notes (#312): `patch-notes` skill, card-data diff, slides; the first for War of Light. Plan mode on Fable.
- **2026-11-11:** War of Light: the whole-set rework built (#310): Devour, Resurrect, Dredge, Tithe, eighteen Black Lantern cards with Evolve, commanders retuned; lab situations 71, 74, 88, 89.
- **2026-11-10:** War of Light, second playtest (#305–#308): Line-Up cycle, gentler Attacks, Undying, general cards cut, Victory Points for 3 Power, two of a colour at most. Set artifact: <https://claude.ai/artifact/3sARj9cqDHgmgw53kNXPvG>.
- **2026-11-08:** Playtest fixes, batches 1 and 2 (#302, #303); the DC pass finished (#285–#301).

## Next

### Make it a real app (#320; free plan, friends and the odd stranger)

- **Phase 0 left:** silent anonymous Firebase Auth; harden `database.rules.json` (open writes on games, issues,
  rateLimits, openRooms; world-readable stats) and test it on the emulator, then `firebase deploy --only database`
  (asks the user); crash reporting on a free tier; a scheduled database export.
- **Phase 1:** `profiles/$uid`, a game record at the end of every game, move `pg_device_id` stats to the uid; ONE
  brief to design (`ask-design`) for profile, stats, history, recap, error and loading states. The entry point is
  designed, not a Home stack slot.
- **Phase 2 (feel):** end-of-game recap and stats for all games first, then shared haptics and sound with a mute
  setting, emotes everywhere, install prompt, onboarding.
- **Phase 3:** link an account (Google), friends, automatic host migration, push, leaderboards. No Cloud Functions
  (paid Blaze): trusted results go through the Vercel functions in `api/`; hidden-information privacy is deferred.

### DC (the user's current focus)

- **War of Light:** play it on phones (Dredge's question at the end of a turn and how often it asks, above all); the
  user rules on Martian Manhunter's Adjust and reviews White, Blue and Violet; then design's round for the #310 screens.
- **Blackest Night on phones:** Threshold at 7, no deck floor, Black Lantern Max Lord's Rise (#265); the screens'
  motion (#266); the revised base set's balance and REVISED mark (#270); Nightwing, Black Canary, The Flash and Green
  Lantern's numbers (#272, #273). Waiting on design: a calmer lobby, back to hand and what you bought on the rack's
  bar, emotes for the four new heroes (#267), Nightwing's and Black Canary's own pictures.
- **Justice League Dark:** keep playing it on phones, check 375 × 667, confirm the vague-card rulings in `dc-jld.md`;
  solo test mode with it is untried. Maybe later: the separate JLD Expansion (Circe, Nemeses, Cursed Weaknesses, 2-v-2).
- **DC Origins:** send `docs/briefs/dc-origins.md` (with `Claude outputs/dc-origins-for-design/`) to Claude Design,
  then build its screens, Home box, lamp, emblem and card back; meanwhile play it on the DC screens and confirm the
  rulings in `dc-origins.md`.
- **Base set:** play #228 on real phones (an attack played on through, above all); the four rules TODOs and the
  handoff's §11 questions; Reactions (§11 Q8) approve or drop. The connection fixes (#232, #234) are untested on phones.
- **The Rework**, when picked up: the unfinished card-pool rewrite is in `Claude outputs/rework-wip-2026-11-06/`; play
  it at 2 and 5–6 players on the 375-wide phone; confirm the 16 open rulings in `dc-rework.md`.

### Other games

- **7 Wonders Duel:** the front row isn't in the pile's left-to-right order (`Play.tsx` lists open cards in structure
  order); "reveals N" sometimes missing; the end screen's two-line title covered by the panel under it; the
  "reveals 1" tab covers the card's colour label; a long Wonder cost runs under its price badge. Then a design round
  (the tree, the science token taken, Wonders being built, what you can afford) and its motion in full. Four rules
  decisions and most card data against the rulebook (`duel.md`, "Open"); away and reconnect on two phones.
- **Lord of the Rings Duel:** play it on two phones; replace the six estimated Landmark costs if a copy turns up.
- **Harmonies:** re-measure the Hard bot since the river rule changed (#99).
- **Tutorials:** try all four parts on a phone; then Clocktower's shared flow with Trouble Brewing (`docs/tutorials.md`).
- **Open rooms (#260):** try with two real phones, then the backend and logins.

### To build

- Infamy (the user's pirate game, 2–5 players): rules in `docs/games/infamy.md` (eleven calls under Open); brief
  `docs/briefs/infamy.md` not yet sent (attachments in `Claude outputs/infamy-for-design/`). Meanwhile: data, map
  generator and rules engine with tests (#200).
- Wingspan Pocket: card data done (`src/data/wingspanCards.ts`); brief `docs/briefs/wingspan.md` not yet sent; then
  `docs/adding-a-game.md`. To rule on: `[gain_…]` beside `[draw_…]` (3 birds), the two "draw blind from 1 food deck" birds.
- Prey: 19 role glyphs; the tier 1 to 3 upgrades. Clocktower: a host night-order view; joining late as a traveller;
  the true answer in the end-of-game story.
- Skipping an away player's turn in every game (only Harmonies and DC can); two phones claiming one seat; a
  "Reconnected" toast; sound effects.

### Engine and infra

- **Patch notes in the app** (#312): a "What's new" from the records in `docs/patch-notes/` waits on a design round.
- `src/utils/botc/resolveNight.ts`: `resolveAllNightChoicesInner` is one 1,280-line function; break it up only after
  tests for each script's night (Bad Moon Rising's are thin, Prey's absent). `endDayInner` in `day.ts` (290 lines,
  ~10 returns) caused #25 and #37.
- The `useGame` rewrite (#126) on phones: create, join from a second phone, leave and rejoin, one solo test.
- The app's self-update (#100): watch it on the next deploy. The first real in-app issue approval (#242) is still to
  be seen working. Majors (Firebase 13, React 19, Vite 8, Tailwind 4, TypeScript 7, ESLint 10) each need their own
  branch (#243, #250).
- The biggest files Claude re-reads most (`DcGameScreen.tsx` 2,221 lines, `dc/Views.tsx`, `dc/core.ts`) would be cheaper
  to work on split by set or panel, next time we're in them (#311).

### Clean-up

- `SeatingOval`'s night pool modes (`poolAt`, `poolClassName` and their CSS) are unused, as are parts of what design
  supplied (#126). `DayScreen.tsx` has one known `exhaustive-deps` warning, left on purpose (#70).
- Retired branches and merged `claude/issue-*` branches remain on GitHub. (The old June agent worktree is deleted; its
  diff is kept at `A:\claude-work\old-worktree-agent-ac29905f-2026-06.patch`.)
- `Claude outputs/` and `SKILLFRONTEND.md` are untracked in the repo root.
