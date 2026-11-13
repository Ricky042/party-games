# Simulations (DC sets)

Decision: #113 (plan by Fable, 2026-11-12). Status: steps 1 to 6 are built (harness, random, greedy and heuristic policies, metrics, the outlier report); `npm run sim -- --set base --players 2-4 --games 1000 --report` runs greedy and heuristic and prints only what both flag (whole 95% Wilson interval beyond the thresholds). No engine bug found. Step 7 done 2026-11-13: the 1,000-game runs (2 to 5 players) are in `docs/games/dc.md` and `docs/games/dc-war-of-light.md`, outliers only, no card changed. Next: other bot kinds (below).

**Ruled (2026-11-13):** conclusions only for the base set and War of Light, and not yet. Random play can stall War of Light (`--set wol`, 2 players, seed 113, game 3); the greedy policy (play everything, buy the Super-Villain whenever affordable, else the dearest Line-Up card) never does, so it is the policy to read rates from. Stalls still stop at the move cap and are counted.

`src/utils/dc/` is already pure and seedable. The harness goes in `src/sim/dc/`: `setups`, `rng`, `moves`, `policies/{random,greedy,heuristic}`, `runGame` (with invariants and stall detection), `metrics`, `cli`, `report`.

Run: `npm run sim -- --set dc --players 3 --games 500 --seed 1 --policy heuristic`.

- **It reports outliers only,** with Wilson intervals, and never edits cards (the no-overbuff rule: the user rules on what to change).
- **Default thresholds:** owner win rate more than 8 points off even over at least 150 games; hero or seat more than 7 points from even; flagged only when both the greedy and the heuristic policy agree. 1,000 games per set and player count.
- **DC Origins:** its doc said "no bots and no simulator"; the user's #113 overrides that for the simulator only. Bots in the app stay out.

## Build order

1. setups, rng, moves. 2. `runGame` + invariants + the random policy. 3. metrics, cli, `npm run sim`. 4. greedy. 5. heuristic. 6. report (done). 7. per-set runs written into each set's doc (done). 8. Optional: in-app DC bots, as a separate issue.

## Bot kinds to try (the user, 2026-11-13; not built)

For War of Light above all. Every kind buys the Super-Villain whenever it can. The quick build: for the first couple of
rounds take the strongest effect affordable; then fix a plan from what the deck holds and take only cards that support
it or combine with it, buying Power when nothing fits. Kinds would differ by plan (colour, keyword, attack, Power), each
another `Bot` in `src/sim/dc/policies/`.
