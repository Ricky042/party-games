# Where things stand

The short, current picture. Standing rules and the map of the other docs are in `CLAUDE.md`; each game's detail (state,
open rulings, what to play-test) is in `docs/games/`; the history is in `docs/decisions.md` (search it by number).
Keep this file to one page: replace a line when it changes, remove it when it's done, and keep only the last five
"Most recent work" lines.

Last updated 2026-12-05.

## The games

All built and playable; per-game state and open items are in each `docs/games/<game>.md`. Not yet played on two phones:
Middle-earth, Blackest Night, War of Light, Wingspan Pocket, Tend, Last Light. Without a solo test mode: Fake Artist, Skull. Open items:
Clocktower Prey tier 1 to 3 upgrades; What On Earth Skeleton Crew; DC Reactions; Harmonies first-game hints.

Home: the stack is Clocktower, Fake Artist, What On Earth, Harmonies, 7 Wonders Duel; beside it, Middle-earth and
the DC Deck-Building Game (#192). Spyfall, Two Rooms, Wingspan Pocket (Pokémon-themed, #342), Tend (#363, Valley Road look #380), the Last Light prototype (#564) and the Lantern Ages prototype (#576) are on the All games screen only (it lists every game, #379).

## Most recent work

- **2026-12-05:** Saltroad P4 round 2 and P5 (#586): Inscribe 3 / 5 / 7, printed Legend only at cost 6+, a Caravan trigger limit, the Vows resized, 14 cards retuned, a refit Expert, and an empty Road now ends the game (one stall in 1,150). Margin 3.6, spread 7.3, leader at 30% 36%, no stalls; Vows, the engine and the Houses still miss. The salt look and the art are in (lab 172 to 177; the art picks are provisional). Claude's rulings are in the doc.
- **2026-12-05:** Saltroad P4 round 1 (#585): 6 Calamities a game, tolls 1, Low Sun on at 2, Inscribe 3 / 4 / 6, and a fitted Saltroad Expert (the "Expert" had been Hard). 400 Expert games: 19-20 rounds, margin 4.5, spread 7.8, no stalls; Vows, the engine and the Houses still miss. Claude's rulings are in the doc for the user to overturn.
- **2026-12-04:** Saltroad P1 (#577 design, #578 build, `docs/games/dc-saltroad.md`): our own desert-caravan world on the War of Light engine, playable against Easy to Expert bots behind SALTROAD · PROTOTYPE in the DC setup sheet. 64 designs, 10 Masters, 4 Calamities; the Road cut to 108 as a stopgap. Claude's rulings are listed in the doc for the user to overturn. Lab 170, 171; not played on a phone.
- **2026-12-04:** Lantern Ages, War of Light drafted 7 Wonders Duel style for 2 to 5 (#576, `docs/games/wol-ages.md`): a DC mode and a More games prototype with a solo entry; three Ages of card structures, 2 takes a turn, Salvage for +2 Power. Sim: margin and spread a third of War of Light's, 14 turns each, no stalls. Lab 166 to 169; not played on a phone.
- **2026-12-04:** DC (#574): bots go by their hero's name in every set; the win-chance bar is one fixed width under every seat; the review grades every move like a chess review (ACCURACY, EVERY MOVE with the better move), MOVE GRADES on or off. Lab 139, 140, 145, 146; not tried on a real phone.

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
- (g) Champion hints, move grades, the win-chance bar and the review (#484, #543, #553, #555; War of Light and the base set): try them in a real room (speed, warmth).
- (h) Play a DC daily deal on a phone after the deploy (#561): check it lands in You → Leaderboards → DC; and rule on the three cards left out of the lookup (Mera's gain, Light of Life, Restless Spirit, #560).

## Blocked on design

Phase 1 brief (above);
Blackest Night's calmer lobby and four emote sets (#267); 7 Wonders Duel's round; Infamy's brief not
sent; the tutorial panel looks, entry point and hidden-role presentation (`docs/tutorials.md`); "What's new" in the app (#312).

## On hold: do not touch

Issues #99 Infamy (rules `docs/games/infamy.md`, brief `docs/briefs/infamy.md`); #102 Docker/Kubernetes.

## Next

- **Saltroad P4 round 3 (`docs/games/dc-saltroad.md`, "Build phases"):** length, margin, spread and the leader are met (#586); next, the Expert's Trail sequencing (Sefa), Unearth reach (the Vizier, Ledgers), the engine online earlier, the House split (Ledgers low, Embers high) and the printed-Legend share; check with `src/sim/dc/srBalance.ts`. P5's art is in on Claude's provisional picks (`tools/dc-art/picks-sr.txt`; the user may swap, Hitching Post and Smuggler's Map first); the audio set hook. P6's tutorial is built (DC part six, #587; re-check its numbers after round 3); left in P6: Saltroad's own Helper tips (a Saltroad room shows War of Light's), a Master league and a Champion net. Funeral Procession's send-away-as-Offer rule is still unbuilt. Publishing the artifact's Saltroad tab waits on the user (the server can't find artifact 3sARj9cqDHgmgw53kNXPvG).
- **Last Light (#564, `docs/games/last-light.md`):** play it on a phone, then on two phones; Slice 2 Super-Villains (Parallax, Nekron, the Butcher, Agent Orange); switch on the 6-fight run; tune the numbers (villains escape often).
- **War of Light training, "az" (`docs/az.md`, #531):** S0 to S10 done, gate G1 passed narrowly. The logon task is on. Trial 1 was stopped after 4 h (the value head memorised games, #539); trial 2 runs with the fix from 2026-12-02 (S11); the long run only if it wins. The PC trains only while the user is away; the logon task comes only once idle-only running exists (S9).
- **DC base set Champion (#550):** the app plays B11 (`bppo1`'s `c011`, +366 over base Master, +32 head to head over B10, #573). `bppo1` plateaued and was stopped at i6175 (#581); `bppo2` is running from B11 with hero practice and no exploiter (#583, `docs/ml.md`). Card tiers for both sets are on the War of Light artifact's Card tiers tab (#570), rerun after each new Champion; a stronger B champion ships by copying its `weights.bin` over `src/data/ml/baseChampion.bin` and updating the json (`docs/ml.md`, "The base set's net"). The user is to play it on a phone. War of Light training stays stopped (`STOP` files in its `ppo` runs).
- **War of Light bot in the app (`docs/ml.md`):** it plays E0 (`ppo4`'s `c000`); a newer champion only with the user's yes. `ppo5` is paused (old Super-Villains; how it stands is in `sim-out/ml/NOW.md`). Still waiting on the user: the `wolTapes` rules deploy (`A:\claude-work\wol-plan\start.md`, part 7), and playing the "Champion" bot (speed on a real phone untried).
- **Audio and the rest, in order (user, 2026-11-22; `docs/audio.md`):** per-game sound packs (DC done, #414, awaiting a listen; Heat done, #434, awaiting a listen; then Wingspan (Tend done, #432; Harmonies done, #542; Wingspan done, #552, no Sound sheet yet; all awaiting a listen), Middle-earth done, #548, awaiting a listen (Duel done, #412, #413, awaiting a listen), then the social games), ambience, generalised talk (needs `firebase deploy --only database`), per-game emotes and chat, then the What's new sheet, the tutorial engine, then bots (only where a bot can really play). Infamy stays on hold until after all of these.
- **Fable goal (user, 2026-11-13):** 50% of this week's usage on Fable before the reset expires 2026-11-17 18:59 GMT+11: send big building to Fable agents. Next Fable-sized work, in order: **Elo leaderboards** (built and verified, #433, awaiting the first live two-phone game through `api/board`; spectating is built, #328; its per-game boards, step 6, come later) (both in `docs/spectate-leaderboards-plan.md`, with the user's rulings at the end: Elo per game, always on, watching on by default, open rooms watchable after they start; the service account key is undecided), the #96 tutorial engine, the #113 per-set runs for base and War of Light.
- **Simulations (#113):** steps 1 to 6 done (greedy, heuristic, `--report`, in-browser run in the app lab); step 7 (per-set runs into docs) waits for the user; conclusions only for base and War of Light.
- **Tutorials (#96):** built for every game but Wingspan Pocket (#567, `docs/tutorials.md`), replayed by tests and walked on screen; next Wingspan, then try them on a real phone (hold gestures and the Fake Artist drag).
- **Heat:** listen to the sound on a phone (#434) and say whether guests should get the crowd by default; a "Heat Sound Room" artifact for ratings comes next.
- **Tend:** listen to the sound on a phone (#432) and answer the Aria/Mumi licence question; play a whole season on two phones (lobby to results); check objectives and season scoring against the cards; the unconfirmed readings (die faces, `x:` token scopes, objectives per season) in `docs/games/tend.md`.
- **War of Light passive look (#487, live #497):** the banner, moment band and intro card replace the tile's chips. Open: whether to drop the news lines that repeat a moment ("Colours go dark", "CLOCK STRUCK").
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
3. **Tutorials (#96):** "Build Wingspan's tutorial from docs/tutorials.md on TutorialHost, then check every tutorial on screen. I do no design briefs: you design it."
4. **Phone check:** "I played a game on my phones: [what I saw: the recap, the You sheet, the connection bar]. Fix what's wrong."
