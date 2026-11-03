# Issue 72: DC turns skipped at random

2026-11-03

The turn passes to the next player in the `_turn`/`next` step (`step()` in `src/utils/dc/core.ts`), which begins the turn of whoever sits left of `cont.by`. Every phone settles an answered prompt (`settleDc`), so the same `next` continuation can run against a state whose turn has already moved on, and then it advanced a second time and skipped a player. The exact race could not be reproduced from the report, so this is the most likely cause rather than a proven one.

Fix: `next` does nothing when `st.turn` belongs to someone other than `cont.by` (the turn it was meant to end has already ended), so a repeated or stale settle can no longer skip anyone. Rule left: a turn-advance step must be idempotent.
