# DC: War of Light Balanced (`wlPool: 'balanced'`)

War of Light's cards and rules with the balance suite's proven changes laid over them, and (since 2026-12-08) the keyword rework (`dc-war-of-light-rework.md`). A lobby switch (BALANCED, a sub-row under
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

## The keyword rework (#604, #605)

Balanced plays the user's rework; original War of Light is untouched (`src/utils/dc/wolPatch.golden.test.ts` proves it). Rules flags are in `src/utils/dc/wolbRules.ts` (`WLB_RULES`); overlay v4.

- **Colours and keywords.** Green replaces Violet, on Violet's card ids. Yellow Madness, Blue Recall, Black Undying, Red Delve, Green Will, White Resurrect; Surveil on Yellow/Blue/Black; Entomb and Ember on Red/Green/White. Mill, Delirium, Devour, Dredge and Tithe are cut. Black Lanterns go to the Crypt with Evolve.
- **The Battery** replaces the location zone: 3 Construct slots; a 4th Construct destroys one (a full-Battery prompt). Locations sit apart and are safe. A Construct with Undying can be played from the discard pile into the Battery (`wolUndyingPlayable`, `fromPile` in `wol.ts`).
- **Turn:** no reshuffle mid-turn; only the end-of-turn draw reshuffles.
- **Commanders** are open to everyone, unlocked by deck contents outside the Crypt, one call a game; calling clears your Punches and Vulnerabilities out of the game.
- **Card rules (user's rulings), enforced by `src/utils/dc/wolBalancedCards.test.ts`:** 9 Construct copies a colour; at least 20 copies of each colour's main keyword and of its side's shared keywords (Green's Will counts cards that spend Will; Claude's reading of "each keyword"); draw 2 or more only behind a keyword (draw 1 is fine); every Entomb +1 (new ones 3+).
- **Art:** 31 new pictures, `public/dc-art/wlb*.webp` (prompts `tools/dc-art/prompts-wlb.json`, picks `picks-wlb.txt`).
- **Look:** `src/components/dc/Battery.tsx`, the Will chip, keyword marks in `wlMarks.tsx`, the commanders unlock sheet; lab scenarios 184 to 186 at `/#/dc-lab/wol`. Shared with every DC set: the choose grid wraps names to 3 lines and lets 3 or fewer cards fill the height; an option prompt with no cards shows the asking card centred.
- **Bots:** encoder bumped (inputs for Will, Battery, keywords; shipped nets zero-padded so they play as before), bot heuristics answer the new prompts, the league takes a `pool` setting (`ml/wolml/configs/ppo7b.json`). **Not training**: the user will tweak numbers first. The tape test's cap is 240 s.
- The War of Light artifact has a Balanced tab (`tools/wol/build.mjs`).
