# Where things stand

The short, current picture. Standing rules and the map of the other docs are in `CLAUDE.md`; each game's detail (state,
open rulings, what to play-test) is in `docs/games/`; the history is in `docs/decisions.md` (search it by number).
Keep this file to one page: replace a line when it changes, remove it when it's done, and keep only the last five
"Most recent work" lines.

Last updated 2026-11-17.

## The games

All built and playable; per-game state and open items are in each `docs/games/<game>.md`. Not yet played on two phones:
Middle-earth, Blackest Night, War of Light, Wingspan Pocket, Tend. Without a solo test mode: Fake Artist, Skull. Open items:
Clocktower Prey tier 1 to 3 upgrades; What On Earth Skeleton Crew; DC Reactions; Harmonies first-game hints.

Home: the stack is Clocktower, Fake Artist, What On Earth, Harmonies, 7 Wonders Duel; beside it, Middle-earth and
the DC Deck-Building Game (#192). Spyfall, Two Rooms, Wingspan Pocket (Pokémon-themed, #342) and Tend (#363, Valley Road look #380) are on the All games screen only (it lists every game, #379).

## Most recent work

- **2026-11-17:** Heat small-phone fixes and a calmer gear shift (#398): slim Next corner card, taller map, tags over cars, spin-out last beat as a panel, SVG animations without fill-box, ambient loops pause on a tap.
- **2026-11-17:** Heat Weather is the real 6-token table, Events saved as data (#397). Still awaited from the user: Legends cards, Sponsorship cards, Track cards (Press letters), road token counts.
- **2026-11-17:** Heat animations (#396): cars drive along the road with a following camera, flip reveal (skipped cards and the speed card), corner banner and a three-beat spin out on every phone from `state.fx`; motion lab at `/#/heat-motion`; faster bot add. Check on a real phone.
- **2026-11-17:** Heat phone notes (#395): fixed non-draggable bottom sheet (Standings and Log in the Menu), fixed-height Now moving and revealed-cards boxes, one shared Stage, cheaper animations (4x throttle frame 37 ms to 24 ms). Try a real race on the phone.
- **2026-11-17:** Heat Garage Draft (#391) and Weather and Road (#392) are built and listed in Modes; the weather/road token tables are PROVISIONAL (paste the real ones into `src/data/heat/weather.ts`, `road.ts`). Tournament (#393) is in too. Not yet done: Legends, Championship. Known: at 375 notch the Heatwave chip touches the Standings label on Resolve; a Heat card in the draft market shows a bare face.
- **2026-11-17:** Heat Garage (quick start) is built and listed in the Modes sheet (#390): upgrade cards, effects, bot and screens; Draft, Legends, weather, road, tournament, champ still to do (`docs/games/heat-modules-plan.md`). Seen at 3 sizes; choice-of-speed, Direct play, Salvage and Refresh panels were not reached in the visual check, try them on a phone.
- **2026-11-17:** Heat is built and unhidden (#386, review fixes #387, no away auto-drive and lobby fixes #388): real lobby and race on the Autumn Touge design, bots on the host's phone, play lab `/#/heat-play`, tile and emblem on All games. Corner limits confirmed (USA 7,3,3,2; GB 10,6,5,4,3); positions and 2 laps unconfirmed. Next: `firebase deploy --only database`, a real two-phone race.
- **2026-11-17:** Heat's look is chosen and drawn in full (#385): design V "Autumn Touge", every screen, both tracks, with board, spec and motion page in `docs/design/heat-autumn-touge/`. Next: build the real Heat screens from it.
- **2026-11-16:** The Helper (#382): first-game tips and What's new on Tend, DC and War of Light (`docs/helper.md`); Tend's create screen lost the room-code field and its lobby got the Listed chip. Next: the other games, a look on a real phone, a DC log tip.
- **2026-11-16:** Tend plays on the Valley Road (#377, flipped live #380): a painted valley with six stops on a road (Woods, Farm, Pond, Mines, Shop, Depot), boards per stop, own icons, golden-hour motion, round phases and season scoring, the lobby (own create-or-join and waiting room) and Bricolage Grotesque for Tend. Lab `/#/tend-lab` (`?create`, `?valley`, `?scene`, `?icons`, `?ledger`). Open: a real two-phone season, the objectives and season scoring against the printed cards, the unconfirmed readings in `docs/games/tend.md`.
- **2026-11-15:** DC Expert bot (fitted generation 1 shipped; the overnight run and a better fit are still to come), a fourth level for War of Light (#362), and the War of Light lab (`npm run sim:lab`, `docs/sim.md`): league, self-play fit, balance scorecard, commander ablation, forced-buy and pair trials, patch tests. Results in `sim-out/overnight/` (`status.json`, `summary.md`); proposals are patch files in `sim-out/patches/`. Nothing in the card data changed.
- **2026-11-14:** DC overlays (#352): `ScreenFx` rise/fade, one at a time, cards shown wait for OK, the recap dismisses itself after 7 s again (#353), screen turns in every set. #353: War of Light VP badges, NOT A SCRATCH! checks your zones, Black Lantern flip is an overlay. #355: NOT A SCRATCH! once per attack with a reason, news headline per effect, every overlay full screen, Crypt picker/deal/Surveil motion fixes. #354: attack screen flashes fixed, tabs scroll, 375 fits, Tithe shown (TITHE N by the Crypt count). #356: Volthoom has news (COMMANDER COSTS MORE!), Possession's false NOT A SCRATCH! fixed, name clipping fixed. #357/#358: a small pill (not a banner) for your own turn's small effects (dredge, back in hand, cycle, bottom, unseal, shuffle in, tax, gift), news for reveal-only Attacks and for no-log moves (UNDER YOUR DECK!, SEALED CARD LOST!, SHUFFLED IN!), a blocked Joker no longer passes. #359: each hit is logged with a signature of your cards, so two Attacks in one update are each judged alone (`unmovedBy`); Polymorph lab `jld-polymorph`. #360: each Attack has an id (`atk`) and each hit a `moved` flag, so news follows what an Attack leaves behind and names the right attacker; a borrowed card played says YOUR CARD PLAYED!; take-backs say where from; remaining gaps in dc.md.
- **2026-11-15:** Wingspan Pocket handheld phase 2 (#361): pixel items, dialogue box, battle menu, seat HP bars, title lobby, motion. Open: item marks crowd names on 375 Bag cards.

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
