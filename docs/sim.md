# Simulations (DC sets)

Decision: #113 (plan by Fable, 2026-11-12). Status: steps 1 to 6 are built (harness, random, greedy and heuristic policies, metrics, the outlier report); `npm run sim -- --set base --players 2-4 --games 1000 --report` runs greedy and heuristic and prints only what both flag (whole 95% Wilson interval beyond the thresholds). No engine bug found. Not done: step 7, the per-set runs written into each set's doc, because the user wants no conclusions yet (and, later, only for the base set and War of Light).

**Ruled (2026-11-13):** conclusions only for the base set and War of Light, and not yet. Random play can stall War of Light (`--set wol`, 2 players, seed 113, game 3); the greedy policy (play everything, buy the Super-Villain whenever affordable, else the dearest Line-Up card) never does, so it is the policy to read rates from. Stalls still stop at the move cap and are counted.

`src/utils/dc/` is already pure and seedable. The harness goes in `src/sim/dc/`: `setups`, `rng`, `moves`, `policies/{random,greedy,heuristic}`, `runGame` (with invariants and stall detection), `metrics`, `cli`, `report`.

Run: `npm run sim -- --set dc --players 3 --games 500 --seed 1 --policy heuristic`.

- **It reports outliers only,** with Wilson intervals, and never edits cards (the no-overbuff rule: the user rules on what to change).
- **Default thresholds:** owner win rate more than 8 points off even over at least 150 games; hero or seat more than 7 points from even; flagged only when both the greedy and the heuristic policy agree. 1,000 games per set and player count.
- **DC Origins:** its doc said "no bots and no simulator"; the user's #113 overrides that for the simulator only. Bots in the app stay out.

## Build order

1. setups, rng, moves. 2. `runGame` + invariants + the random policy. 3. metrics, cli, `npm run sim`. 4. greedy. 5. heuristic. 6. report (done). 7. per-set runs written into each set's doc (waiting on the user). 8. Optional: in-app DC bots, as a separate issue.
