# Where things stand

The short, current picture. Standing rules and the map of the other docs are in `CLAUDE.md`; each game's detail (state,
open rulings, what to play-test) is in `docs/games/`; the history is in `docs/decisions.md` (search it by number).
Keep this file to one page: replace a line when it changes, remove it when it's done, and keep only the last five
"Most recent work" lines.

Last updated 2026-11-21.

## The games

All built and playable; per-game state and open items are in each `docs/games/<game>.md`. Not yet played on two phones:
Middle-earth, Blackest Night, War of Light, Wingspan Pocket, Tend. Without a solo test mode: Fake Artist, Skull. Open items:
Clocktower Prey tier 1 to 3 upgrades; What On Earth Skeleton Crew; DC Reactions; Harmonies first-game hints.

Home: the stack is Clocktower, Fake Artist, What On Earth, Harmonies, 7 Wonders Duel; beside it, Middle-earth and
the DC Deck-Building Game (#192). Spyfall, Two Rooms, Wingspan Pocket (Pokémon-themed, #342) and Tend (#363, Valley Road look #380) are on the All games screen only (it lists every game, #379).

## Most recent work

- **2026-11-21:** 7 Wonders Duel Wonder poster tiles (#410): every Wonder has its own sky, tone and emblem across the pick, draft, Cities, Cards and sheets; plus five-token pair pick in two rows, Reveals badge headroom, end-screen tidy. Check on a phone.
- **2026-11-21:** 7 Wonders Duel round 4 of the notes (#409): the science pair scene is the progress-token pick (watcher sees the same scene), a win off the war or six symbols plays the last move before its ending, and Conquest / Overrun / Science victory are rich end screens (`nile/WinPanels.tsx`); the Cards tab, tree rows and Wonder art are the other packages. Try each in `/#/duel-lab` (changes lab entry 409). Not yet seen on a real phone.
- **2026-11-21:** 7 Wonders Duel round 3 of the notes (#408): the dim stays steady on a take, cinematics fade out (the Age ones in and out into the deal), you watch the opponent's science pair cinematic, fly-home shows one card, reveals left to right. Try each in `/#/changes` (entry 408); not yet seen on a real phone.
- **2026-11-21:** 7 Wonders Duel round 2 of the notes (#407): new cards flip after the take and slot into the row, the war card lands on the road before the pawn walks (and flows into the loss cinematic), no flicker before a show, curved take flights, the Age dealt from a deck, trade prices in both city sheets. Try each in `/#/changes` (entry 407); not yet seen on a real phone.
- **2026-11-21:** 7 Wonders Duel: the user's 21 motion-lab notes (#406): take show for opponent plays, full-screen card view, Wonder/war/token sequences, Age hold, full-bleed cinematics, lobby and Menu filling big phones. Try each in `/#/changes` (entry 406) and check the lobby and Menu on your phone at 430 x 932.
- **2026-11-21:** 7 Wonders Duel main table rebuilt as the Nile mockup with TABLE / WAR / SCIENCE / CITIES tabs (#403, `src/components/duel/nile/NileTable.tsx`); check on a phone. #404 fixed the visual-check defects and brought War, Science and Cities to the mockup (own backdrops, `warT` road, pediment pillars, night cities); check them on a phone. #405 finished the open items (Age I and tie cinematics, Build a Wonder, war tokens, Age III tree); check on a phone.
- **2026-11-21:** 7 Wonders Duel Nile Sunset v2 port (#399-402): corner-badge card faces and 73 arts, Nile lobby/draft/pick/end screens, 14 moment and 12 Wonder cinematics; generators in `tools/duel-nile`. Check on a phone; defaults to confirm in `docs/games/duel.md` Open.
- **2026-11-17:** Heat small-phone fixes and a calmer gear shift (#398): slim Next corner card, taller map, tags over cars, spin-out last beat as a panel, SVG animations without fill-box, ambient loops pause on a tap.

## Roadmap: make it a real app (#320; free plan, friends and the odd stranger)

- **Phase 0 (foundations):** lazy screens, error screen, join links, CI: done. Sign-in client, hardened rules,
  rules tests, crash reporting, export workflow: built, **not live**. Rollout, in order: (a) push the client (safe now);
  (b) Firebase console › Authentication › Anonymous: enable; (c) confirm uids appear; (d) `firebase deploy --only
  database` (the user runs or approves it); (e) later, a service account (`FIREBASE_SERVICE_ACCOUNT`) for `api/` and the
  export, then close `rateLimits` and add a server-side room cleanup. Then App Check. See `docs/infra.md`.
- **Phase 1 (profile, stats, history):** data layer and wiring built (`docs/phase1-plan.md`), inert until the rules
  are deployed; then remove the legacy writes and Stats fallback. UI is **blocked on design**: send ONE brief,
  `docs/briefs/profile-stats.md`; the entry point is designed, not a Home slot.
- **Phase 2 (feel):** end-of-game recap and stats for all games first, then shared haptics and sound with a mute
  setting, emotes everywhere, install prompt, onboarding.
- **Phase 3:** link an account (Google), friends, automatic host migration, push, leaderboards. No Cloud Functions
  (paid Blaze): trusted results go through `api/`; hidden-information privacy is deferred.

## Needs the user

- (a) ~~Rules deploy~~ done 2026-11-13 (anonymous sign-in on, hardened rules and `admins/<uid>` live). Still: play one real multiplayer game on phones to see the recap and the You sheet fill; set `admins/<your uid>` true in the console for the developer view.
- (b) When the history rules go live, Clocktower Stats changes from "every game anyone played" to "games I played in": confirm that is wanted.
- (f) Run `firebase deploy --only database` for watching (#328) and Wingspan (#346), then watch a started game of each kind (Harmonies, DC, Duel, Middle-earth) from a second phone: nothing is checked against the live database yet.
- (c) Later: `FIREBASE_SERVICE_ACCOUNT` secret for the weekly export and closing `rateLimits`.
- (d) The You sheet is built (decision 324). To see everyone's games, set `admins/<your uid>` to true in the Firebase console (Realtime Database). Still to design and build: the end-of-game recap, Two Rooms winner, reconnect toast (docs/briefs/profile-stats.md lists the questions).
- (e) #113: the default thresholds, and the War of Light stall (`docs/sim.md`).

## Blocked on design

Phase 1 brief (above);
Blackest Night's calmer lobby and four emote sets (#267); 7 Wonders Duel's round; Infamy's brief not
sent; the tutorial panel looks, entry point and hidden-role presentation (`docs/tutorials.md`); "What's new" in the app (#312).

## On hold: do not touch

Issues #99 Infamy (rules `docs/games/infamy.md`, brief `docs/briefs/infamy.md`); #102 Docker/Kubernetes.

## Next

- **Fable goal (user, 2026-11-13):** 50% of this week's usage on Fable before the reset expires 2026-11-17 18:59 GMT+11: send big building to Fable agents. Next Fable-sized work, in order: **Elo leaderboards** (spectating is built, #328; its per-game boards, step 6, come later) (both in `docs/spectate-leaderboards-plan.md`, with the user's rulings at the end: Elo per game, always on, watching on by default, open rooms watchable after they start; the service account key is undecided), the #96 tutorial engine, the #113 per-set runs for base and War of Light.
- **Simulations (#113):** steps 1 to 6 done (greedy, heuristic, `--report`, in-browser run in the app lab); step 7 (per-set runs into docs) waits for the user; conclusions only for base and War of Light.
- **Tutorials (#96):** plan in `docs/tutorials.md`; first step is the `TutorialHost` refactor with LOTR and DC ported.
- **Tend:** play a whole season on two phones (lobby to results); check objectives and season scoring against the cards; the unconfirmed readings (die faces, `x:` token scopes, objectives per season) in `docs/games/tend.md`.
- **Play on phones:** War of Light (Dredge's question above all), Blackest Night, Justice League Dark at 375 × 667,
  the base set's attack-played-on-through (#228), Middle-earth; the connection fixes (#232, #234), the `useGame`
  rewrite (#126), open rooms (#260) and the app's self-update (#100) are untested on real phones.
- **Rulings the user owes:** War of Light (Martian Manhunter's Adjust, White/Blue/Violet), the vague JLD cards,
  (none others open).
- **7 Wonders Duel** layout bugs and rules checks: `docs/games/duel.md`, "Open". **Harmonies:** re-measure the Hard bot (#99).
- **To build:** Prey glyphs; Clocktower host night-order view,
  traveller joins; skipping an away player's turn in every game; sound effects.
- **Engine:** break up `resolveAllNightChoicesInner` (after tests per script) and `endDayInner`; split the big DC files
  (#311); majors (Firebase 13, React 19, Vite 8, Tailwind 4, TypeScript 7, ESLint 10) each on their own branch (#243, #250).
- **Clean-up:** unused `SeatingOval` pool modes (#126); one known `exhaustive-deps` warning in `DayScreen.tsx` (#70);
  retired `claude/issue-*` branches on GitHub; `Claude outputs/` and `SKILLFRONTEND.md` are untracked in the repo root.

## Chat starters (one chat per piece; Claude says when to switch)

1. **Elo leaderboards:** "Build the Elo leaderboards from docs/spectate-leaderboards-plan.md, starting with the pure Elo and ranking functions and tests, then the host stamp results. Stop before anything that needs the Firebase service account and ask me."
2. **Simulator runs (#113):** "Run the DC simulator for the base set and War of Light (1000 games, 2 to 4 players, --report) and write what it finds into each set's doc, outliers only. Don't change cards."
3. **Tutorials (#96):** "Build the TutorialHost refactor from docs/tutorials.md with LOTR and DC ported. I do no design briefs: you design it."
4. **Phone check:** "I played a game on my phones: [what I saw: the recap, the You sheet, the connection bar]. Fix what's wrong."
