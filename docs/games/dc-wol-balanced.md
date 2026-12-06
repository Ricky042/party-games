# DC: War of Light Balanced (`wlPool: 'balanced'`)

War of Light's own cards and rules with the balance suite's proven changes laid over them. A lobby switch (BALANCED, a sub-row under
WAR OF LIGHT, beside Lantern Ages). The original set (`src/data/dcWolCards.ts`, `WL_RULES`, `WL_LEVERS`'s defaults) is never edited.
Balanced is where the bots train, the suite tests and the proven changes land; the user plays it on their phone to judge it.

## How it works

- **One overlay, same card ids.** `src/data/wolBalanced.json` holds a `WlPatch` (`src/utils/dc/wolPatch.ts`): card cost/copies/vp/name/text,
  `wl` keys replaced whole, `set` paths, `rules` (WL_RULES, WL_LEVERS, `vpCost`, `vpCopies`). Ids stay (the nets, the learned values and
  the bots' tables are keyed by id): a **cut** is `copies: 0`; a **new card** takes a cut card's id with a full makeover.
- **The room picks the pool.** `syncWlPool(st)` runs in `normalizeDc` (every Firebase snapshot), `run()`, `wolSetup`, the bot worker and
  Last Light's normalize. It flips the live card objects between War of Light as printed and Balanced, and clears the bots' and nets'
  card caches (each module registers with `onWlPatchChange`). Nothing changes when the pool is unchanged.
- **The simulator's patches lie on top.** `src/sim/dc/patch.ts` is a wrapper: `applyPatch` = `setWlSimExtra`, so a candidate is tested
  against Balanced as it stands. `--pool balanced` on any lab command (or `WOL_POOL=balanced`) deals the `wol` set as Balanced; the set
  key stays `wol`, so every metric keyed on it is unchanged.
- **Lobby rules** (`setDcBaseOptions({ balanced })`): turns War of Light and the draft on; Blackest Night, Lantern Ages and Saltroad off;
  any of those, or plain War of Light, takes it out. Champion hints and Move grades are off (no Balanced net yet).
- **Bots** play the War of Light Expert/Master/Champion; their card features come from the live (patched) cards. Retraining for
  Balanced is the suite's Phase G.

Tests: `src/utils/dc/wolBalanced.test.ts` (empty overlay plays the same game; a Balanced change never shows in a War of Light room).
