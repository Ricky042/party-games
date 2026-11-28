# Where things stand

The short, current picture. Standing rules and the map of the other docs are in `CLAUDE.md`; each game's detail (state,
open rulings, what to play-test) is in `docs/games/`; the history is in `docs/decisions.md` (search it by number).
Keep this file to one page: replace a line when it changes, remove it when it's done, and keep only the last five
"Most recent work" lines.

Last updated 2026-11-28.

## The games

All built and playable; per-game state and open items are in each `docs/games/<game>.md`. Not yet played on two phones:
Middle-earth, Blackest Night, War of Light, Wingspan Pocket, Tend. Without a solo test mode: Fake Artist, Skull. Open items:
Clocktower Prey tier 1 to 3 upgrades; What On Earth Skeleton Crew; DC Reactions; Harmonies first-game hints.

Home: the stack is Clocktower, Fake Artist, What On Earth, Harmonies, 7 Wonders Duel; beside it, Middle-earth and
the DC Deck-Building Game (#192). Spyfall, Two Rooms, Wingspan Pocket (Pokémon-themed, #342) and Tend (#363, Valley Road look #380) are on the All games screen only (it lists every game, #379).

## Most recent work

- **2026-11-28:** DC top inset guard and the commander in full view (#485): not yet checked on the user's phone.
- **2026-11-28:** War of Light Champion hints (#484): a host's lobby switch shows each player the Champion's win chance and top 3 moves for their own seat. Not tried on a real phone or in a real room.
- **2026-11-28:** War of Light ML bot (#480, #482, #483): the second self-play run's champion `c004` is in the live app as the "Champion" bot level above Master, thinking about its play order. Not played on a phone yet.
- **2026-11-27:** War of Light: all ten Super-Villain passives are in (#470 to #473, `docs/games/dc-war-of-light.md`, lab situations 108 to 112 show the last five), as are trophy or weapon and the leader paying more (#468, 102 to 107). Numbers are the user's, not sim tuned; the bots barely use the passives. Not played on a phone.
- **2026-11-23:** Heat sound (#434, `docs/audio.md`): race-day pack of 71 cues on a recorded bank (drums, brass, guitar, crowd) with synthesized engines and tyres, a trackside song (a guitar-and-drums racing instrumental that follows the race, #437; cheers are voices, #436), a Sound sheet in the race Menu. Not heard on a phone; the crowd plays on the host and solo test, guests opt in (the default is open to the user).

## Roadmap: make it a real app (#320; free plan, friends and the odd stranger)

- **Phase 0 (foundations):** lazy screens, error screen, join links, CI: done. Sign-in client, hardened rules,
  rules tests, crash reporting, export workflow: built, **not live**. Rollout, in order: (a) push the client (safe now);
  (b) Firebase console › Authentication › Anonymous: enable; (c) confirm uids appear; (d) `firebase deploy --only
  database` (the user runs or approves it); (e) later, a service account (`FIREBASE_SERVICE_ACCOUNT`) for `api/` and the
  export, then close `rateLimits` and add a server-side room cleanup. Then App Check. See `docs/infra.md`.
- **Phase 1 (profile, stats, history):** data layer and wiring built (`docs/phase1-plan.md`), inert until the rules
  are deployed; then remove the legacy writes and Stats fallback. UI is **blocked on design**: send ONE brief,
  `docs/briefs/profile-stats.md`; the entry point is designed, not a Home slot.
- **Phase 2 (feel):** end-of-game recap and stats for all games first, then (shared sound and haptics built, #411) emotes everywhere, install prompt, onboarding.
- **Phase 3:** link an account (Google), friends, automatic host migration, push, leaderboards. No Cloud Functions
  (paid Blaze): trusted results go through `api/`; hidden-information privacy is deferred.

## Needs the user

- (a) ~~Rules deploy~~ done 2026-11-13 (anonymous sign-in on, hardened rules and `admins/<uid>` live). Still: play one real multiplayer game on phones to see the recap and the You sheet fill; set `admins/<your uid>` true in the console for the developer view.
- (b) When the history rules go live, Clocktower Stats changes from "every game anyone played" to "games I played in": confirm that is wanted.
- (f) Run `firebase deploy --only database` for watching (#328) and Wingspan (#346), then watch a started game of each kind (Harmonies, DC, Duel, Middle-earth) from a second phone: nothing is checked against the live database yet.
- (c) Later: `FIREBASE_SERVICE_ACCOUNT` secret for the weekly export and closing `rateLimits`.
- (d) The You sheet is built (decision 324). To see everyone's games, set `admins/<your uid>` to true in the Firebase console (Realtime Database). Still to design and build: the end-of-game recap, Two Rooms winner, reconnect toast (docs/briefs/profile-stats.md lists the questions).
- (e) #113: the default thresholds, and the War of Light stall (`docs/sim.md`).
- (g) Champion hints (#484): try them in a real room (speed, warmth).

## Blocked on design

Phase 1 brief (above);
Blackest Night's calmer lobby and four emote sets (#267); 7 Wonders Duel's round; Infamy's brief not
sent; the tutorial panel looks, entry point and hidden-role presentation (`docs/tutorials.md`); "What's new" in the app (#312).

## On hold: do not touch

Issues #99 Infamy (rules `docs/games/infamy.md`, brief `docs/briefs/infamy.md`); #102 Docker/Kubernetes.

## Next

- **War of Light ML bot (`docs/ml.md`, #474 to #483):** training is paused (the user, 2026-11-28) with run `ppo2` at champion `c006`, trained before #489 (`sim-out/ml/ppo2`; resume from `ml/`: `python -m wolml.league --run ppo2`, after removing its `STOP` file). Next: the user plays the "Champion" bot in the app (`c004`; speed on a real phone untried); the dev server (port 5173) plays the newest, and a newer one ships only with a new yes. The rest of thinking ahead and a bigger network are left for now. Rules for the passives it handles badly (#488, sim only) made no measurable difference over 8,000 games and stay out of the app; the passives are likely to change (#489).
- **Audio and the rest, in order (user, 2026-11-22; `docs/audio.md`):** per-game sound packs (DC done, #414, awaiting a listen; Heat done, #434, awaiting a listen; then Harmonies/Wingspan (Tend done, #432, awaiting a listen), then Middle-earth (Duel done, #412, #413, awaiting a listen), then the social games), ambience, generalised talk (needs `firebase deploy --only database`), per-game emotes and chat, then the What's new sheet, the tutorial engine, then bots (only where a bot can really play). Infamy stays on hold until after all of these.
- **Fable goal (user, 2026-11-13):** 50% of this week's usage on Fable before the reset expires 2026-11-17 18:59 GMT+11: send big building to Fable agents. Next Fable-sized work, in order: **Elo leaderboards** (built and verified, #433, awaiting the first live two-phone game through `api/board`; spectating is built, #328; its per-game boards, step 6, come later) (both in `docs/spectate-leaderboards-plan.md`, with the user's rulings at the end: Elo per game, always on, watching on by default, open rooms watchable after they start; the service account key is undecided), the #96 tutorial engine, the #113 per-set runs for base and War of Light.
- **Simulations (#113):** steps 1 to 6 done (greedy, heuristic, `--report`, in-browser run in the app lab); step 7 (per-set runs into docs) waits for the user; conclusions only for base and War of Light.
- **Tutorials (#96):** plan in `docs/tutorials.md`; first step is the `TutorialHost` refactor with LOTR and DC ported.
- **Heat:** listen to the sound on a phone (#434) and say whether guests should get the crowd by default; a "Heat Sound Room" artifact for ratings comes next.
- **Tend:** listen to the sound on a phone (#432) and answer the Aria/Mumi licence question; play a whole season on two phones (lobby to results); check objectives and season scoring against the cards; the unconfirmed readings (die faces, `x:` token scopes, objectives per season) in `docs/games/tend.md`.
- **War of Light passive draft (#487):** a new banner, moment band and intro card are in the DC lab only (`/#/dc-lab?s=wl-pvd-krona`); waiting for the user's verdict on going live, and on dropping the news lines that repeat the moments.
- **War of Light:** the user checks the passives on their phone; Oaths are still to discuss; the card artifact
  (`tools/wol`) is not rebuilt with the passives; the bots are to be rebuilt.
- **Play on phones:** War of Light (Dredge's question above all), Blackest Night, Justice League Dark at 375 × 667,
  the base set's attack-played-on-through (#228), Middle-earth; the connection fixes (#232, #234), the `useGame`
  rewrite (#126), open rooms (#260) and the app's self-update (#100) are untested on real phones.
- **Rulings the user owes:** War of Light (Martian Manhunter's Adjust, White/Blue/Violet), the vague JLD cards,
  (none others open).
- **7 Wonders Duel** layout bugs and rules checks: `docs/games/duel.md`, "Open". **Harmonies:** re-measure the Hard bot (#99).
- **To build:** Prey glyphs; Clocktower host night-order view,
  traveller joins; skipping an away player's turn in every game.
- **Engine:** break up `resolveAllNightChoicesInner` (after tests per script) and `endDayInner`; split the big DC files
  (#311); majors (Firebase 13, React 19, Vite 8, Tailwind 4, TypeScript 7, ESLint 10) each on their own branch (#243, #250).
- **Clean-up:** unused `SeatingOval` pool modes (#126); one known `exhaustive-deps` warning in `DayScreen.tsx` (#70);
  retired `claude/issue-*` branches on GitHub; `Claude outputs/` and `SKILLFRONTEND.md` are untracked in the repo root.

## Chat starters (one chat per piece; Claude says when to switch)

1. **Elo leaderboards (built, #433):** "I played a two-phone game: here is what the You sheet and the boards show: [output]. Check it against docs/spectate-leaderboards-plan.md."
2. **Simulator runs (#113):** "Run the DC simulator for the base set and War of Light (1000 games, 2 to 4 players, --report) and write what it finds into each set's doc, outliers only. Don't change cards."
3. **Tutorials (#96):** "Build the TutorialHost refactor from docs/tutorials.md with LOTR and DC ported. I do no design briefs: you design it."
4. **Phone check:** "I played a game on my phones: [what I saw: the recap, the You sheet, the connection bar]. Fix what's wrong."
