# DC: Emerald Dawn, once War of Light Balanced (`wlPool: 'balanced'`)

War of Light's cards and rules with the balance suite's proven changes laid over them, and (since 2026-12-08) the keyword rework (`dc-war-of-light-rework.md`). Players see it as **Emerald Dawn** (#613): a row of its own in the DC lobby, beside War of Light. "Balanced" below means this set. The original set (`src/data/dcWolCards.ts`, `WL_RULES`, `WL_LEVERS`'s defaults) is never edited.
Balanced is where the bots train, the suite tests and the proven changes land; the user plays it on their phone to judge it.

**Constructs, build or play (#610).** A Construct with no effect on entry has an "Or play it" effect: playing it asks BUILD IT (into the Battery) or PLAY IT (once, no slot, goes to the discard pile with the played cards). A full Battery asks for any Construct. Deeds that count a built Construct fire only on BUILD IT.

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
- **Lobby rules** (`setDcBaseOptions({ balanced })`): turns War of Light on with no draft (the lobby hides the draft row); Blackest Night, Lantern Ages and Saltroad off;
  any of those, or plain War of Light, takes it out. Champion hints and Move grades are off (no Balanced net yet).
- **Bots** play the War of Light Expert/Master/Champion; their card features come from the live (patched) cards. Retraining for
  Balanced is the suite's Phase G.

Tests: `src/utils/dc/wolBalanced.test.ts` (empty overlay plays the same game; a Balanced change never shows in a War of Light room).

## The keyword rework (#604, #605)

Balanced plays the user's rework; original War of Light is untouched (`src/utils/dc/wolPatch.golden.test.ts` proves it). Rules flags are in `src/utils/dc/wolbRules.ts` (`WLB_RULES`); overlay v4.

- **Colours and keywords.** Green replaces Violet, on Violet's card ids. Yellow Madness, Blue Recall, Black Undying, Red Delve, Green Will, White Resurrect; Surveil on Yellow/Blue/Black; Entomb and Ember on Red/Green/White. Mill, Delirium, Devour, Dredge and Tithe are cut. Black Lanterns go to the Crypt with Evolve.
- **The Battery** replaces the location zone: 3 Construct slots; a 4th Construct destroys one (a full-Battery prompt). Locations sit apart and are safe. A Construct with Undying can be played from the discard pile into the Battery (`wolUndyingPlayable`, `fromPile` in `wol.ts`).
- **Turn:** no reshuffle mid-turn; only the end-of-turn draw reshuffles.
- **Commanders** are open to everyone, unlocked by a checklist of their own (#611: cards you own outside the Crypt by keyword, type or cost, cards in your Crypt, and things you have done this game), one call a game; calling clears your Punches and Vulnerabilities out of the game. Nobody is drafted or dealt a hero (#607): a seat shows the player's initial until they call a commander, then the commander's face.
- **Screen (#607):** nothing from the cut keywords shows: no Mill chip, Delirium gauge, threshold pips or Tithe; the pile rail is DISCARD (with the UNDYING badge), CRYPT and WILL. Your own Recall discards are not reported as done to you. The Recall and Return-from-Crypt prompts show one of their own cards.
- **Will and the Crypt on screen (#608):** seats in the top strip have no Crypt or Will corner chips; each seat's Will is a ten-notch bar under its disc (public). Your own is the WILL box in the pile rail (n/10, ten cells, gold when full), where the Tithe was; there is no Will chip under the Battery. A player's sheet shows HAND, DECK, DISCARD, CRYPT, WILL and their commander (or NO COMMANDER YET), with no Threshold or Delirium.
- **Card rules (user's rulings), enforced by `src/utils/dc/wolBalancedCards.test.ts`:** 9 Construct copies a colour; at least 20 copies of each colour's main keyword and of its side's shared keywords (Green's Will counts cards that spend Will; Claude's reading of "each keyword"); draw 2 or more only behind a keyword (draw 1 is fine); every Entomb +1 (new ones 3+).
- **Art:** 31 new pictures, `public/dc-art/wlb*.webp` (prompts `tools/dc-art/prompts-wlb.json`, picks `picks-wlb.txt`).
- **Look:** `src/components/dc/Battery.tsx`, the Will box (`BnViews.tsx`) and notches (`PlayerStrip.tsx`), keyword marks in `wlMarks.tsx`, the commanders unlock sheet; lab scenarios 184 to 186 at `/#/dc-lab/wol`. Shared with every DC set: the choose grid wraps names to 3 lines and lets 3 or fewer cards fill the height; an option prompt with no cards shows the asking card centred.
- **Bots:** encoder bumped (inputs for Will, Battery, keywords; shipped nets zero-padded so they play as before), bot heuristics answer the new prompts, the league takes a `pool` setting (`ml/wolml/configs/ppo7b.json`). **Not training**: the user will tweak numbers first. The tape test's cap is 240 s.
- The War of Light artifact has a Balanced tab (`tools/wol/build.mjs`).

## New commanders and Super-Villains (#606)

Balanced only; original War of Light is unchanged (the golden test still passes). Design and plan: `A:\claude-work\wolb-villains-plan.md`. Overlay v5. The user's asks: no relic or trophy question and no First Appearances, more interesting passives, villains harder to chain-kill (so their effects last) without stonewalling a big power turn, villains as Construct-like cards that go straight into your Battery without using one of the 3 slots, 2 commanders and 3 villains a colour, and a bot that simply plays.

- **18 new Super-Villains** in `src/data/wolbVillains.ts` (ids `wlbSv*`, 3 a colour, one each of tier I/II/III costing 11/14/17 and worth 4/5/7 VP). They are added to `BY_ID` in `dcWolCards.ts`; the overlay can't add cards, so they live in their own file. None of the ten old villains is dealt in Balanced. No `firstAppearance`, no `fx`.
- **The deal:** 7 a game (`svInGame: 7`), in tier order (2 Tier I, 3 Tier II, 2 Tier III, each tier shuffled). The first six are all different colours; the seventh is any colour not already in twice. The top villain is face up from the start.
- **While on top**, a villain's passive is active for whoever's turn it is (`WlInfo.top` triggers, or a hook in `wolPassives.ts`). Some help everyone, some twist the rules (Ranx: every Battery holds 2 Constructs, not 3; Sinestro: a hand of 4; Kanjar Ro: Will costs 1 more; Eclipso: nothing comes back; Lex Luthor: VP cost 2 more; Brainiac bottles swept 4+ cost cards). Each villain's roster line is in the plan.
- **Beaten:** no question. The villain goes into its beater's Battery (stored in `p.wlTrophies`), works every turn (its `on`, `use` and in-play keys), sits outside the slots, can't be destroyed, moved or stolen, and scores its printed VP. Every villain has an "Owned" ongoing. A villain's "while on top" lines are counted under their own keys, so they don't use up his Owned line on the turn he's beaten.
- **Menace, the anti-chain rule** (`WLB_RULES.wlbMenace`, `st.wlbMenace`). When a villain turns face up, its price goes up by the players still in (+N). It falls by 1 at each turn-end that doesn't reveal a villain, never below 0. So a villain beaten the turn after another costs more, but a big turn is never walled off for long.
- **Ranx's text:** "Every Battery holds 2 Constructs, not 3: play one past that and you destroy down to 2." Slots come from `wolSlots(st, pid)`.
- **Trigon:** to beat him you also destroy 2 cards from hand or discard (as many as you have), paid after he's beaten, as a destroy.
- **12 remade commanders** on the old `wlc*` ids (2 a colour; cost 4 asks two things, cost 6 three): Karu-Sil, Natromo (Yellow), Booster Gold, Bart Allen (Blue), Ra's al Ghul, Deathstorm (Black), Rankorr, Supergirl Red Lantern (Red), Jessica Cruz, Simon Baz (Green), Captain Boomerang, Isis (White).
- **Bots:** the Balanced lobby offers Easy and Medium only; any other level plays as Medium (the trained nets don't know the new cards). A bot that throws falls back to plain answers or greedy and counts as a fallback. 20 seeded Balanced games finish with no fallbacks.
- **Screens:** a "VILLAINS · no slot" row of owned-villain pills in the Battery (TAP opens their abilities); a Menace +N badge on the villain tile, a MENACE chip and a banner box; Brainiac's bottle count; Trophies wording "Owned villains: work every turn, outside the Battery's slots"; the watch screen shows Menace; 18 rulings. Lab situations 187 to 191 at `/#/dc-lab/wol` (`wlb-menace`, `wlb-owned`, `wlb-ranx`, `wlb-brainiac`, `wlb-commanders`).
- **Art:** 30 new pictures (18 villains, 12 commanders) via `tools/dc-art` (`prompts-wlb.json`, `picks-wlb.txt`).

**Claude's calls the user may overturn:** Menace as the anti-chain rule; 7 villains a game in tier order; the tier numbers (11/14/17, 4/5/7); owned villains as untouchable trophies shown in the Battery; the villain and commander rosters; passives that help everyone versus twist the rules; Trigon's blood price paid as a destroy; Balanced bots Easy and Medium only; Menace shown as badge, chip and banner.
