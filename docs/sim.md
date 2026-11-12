# Simulations (DC sets)

Decision: #113 (plan by Fable, 2026-11-12). Status: steps 1 to 3 are built and pushed (251bcf7): `npm run sim`, tests cut to 4 games per set (`SIM_TEST_GAMES=20` for the long run), about 1 to 3 games per second per set at 3 players. No engine bug found. Steps 4 on are not started.

**Open for the user:** War of Light can stall forever under random play (`--set wol`, 2 players, seed 113, game 3): a player can put all its cards in Crypt/Ongoing while Line-Up sweeps keep refilling the main deck. A design question, not fixed.

`src/utils/dc/` is already pure and seedable. The harness goes in `src/sim/dc/`: `setups`, `rng`, `moves`, `policies/{random,greedy,heuristic}`, `runGame` (with invariants and stall detection), `metrics`, `cli`, `report`.

Run: `npm run sim -- --set dc --players 3 --games 500 --seed 1 --policy heuristic`.

- **It reports outliers only,** with Wilson intervals, and never edits cards (the no-overbuff rule: the user rules on what to change).
- **Default thresholds:** owner win rate more than 8 points off even over at least 150 games; hero or seat more than 7 points from even; flagged only when both the greedy and the heuristic policy agree. 1,000 games per set and player count.
- **DC Origins:** its doc said "no bots and no simulator"; the user's #113 overrides that for the simulator only. Bots in the app stay out.

## Build order

1. setups, rng, moves. 2. `runGame` + invariants + the random policy. 3. metrics, cli, `npm run sim`. 4. greedy (then delete `tools/dc-rework/sim.ts`). 5. heuristic. 6. report. 7. per-set runs written into each set's doc. 8. Optional: in-app DC bots, as a separate issue.
