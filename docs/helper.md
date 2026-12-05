# The Helper (first-game tips and what's new)

Decision #382. On Tend, the DC Deck-Building Game, War of Light and Saltroad (#588). It is not Learn to play (`docs/tutorials.md`, scripted, blocks taps): the Helper runs in a real room, never blocks a tap and never writes to the room.

## What a player sees

- A fresh phone is offered help, then gets one tip at a time, over the real screen.
- A returning phone behind the content version gets a What's new card (up to twelve items, the list scrolls with OK and Show me pinned under it). "Show me" queues the linked tips.
- **"I've played":** content may set a `baseline` version (War of Light: 1). Its offer then has a third button, "I've played", which skips the tutorial and sets the phone to the baseline, so the news lists everything since. A phone with no saved state looks new, so this is how a veteran gets the news the first time.
- Priority: offer, then news, then one tip. A tip is the first unseen one whose pure `when(ctx)` holds.
- Menu rows: Tips on/off and Show tips again.
- Off in solo test mode, in the tutorial (`onSettled`) and in labs unless `&helper`.

The app-wide changelog on Home (every game, plus the app) is separate: `docs/whats-new.md`.

## State

localStorage only, per phone: `pg-helper-<game>` = `{offer, seen[], version, plays, queued?}`. No Firebase, so a new phone sees the offer again.

## Code

- `src/helper/`: `types.ts`, `anchors.ts`, `useHelper.ts`, `HelperLayer.tsx`; content in `src/helper/content/{tend,dc,wol,saltroad}.ts`.
- Pure logic in `src/utils/helper/` (`helperLogic.ts` with `helperLogic.test.ts`, `tendHelperCtx.ts`, `dcHelperCtx.ts`).
- Skins: `src/components/tend/valley/HelperSkin.ts`, `src/components/dc/HelperSkin.ts`. DC menu rows go through `src/components/dc/helperContext.ts` into `MenuView` (`Views.tsx`).
- Wired in `TendGameScreen.tsx` and `DcGameScreen.tsx`. Tend anchors: `data-tend="finish|energy|undo|board"` in `ValleyStage.tsx`.
- Labs: `/#/tend-lab?valley&helper=offer|tip`; `/#/dc-lab?shot&helper&s=<situation>` (seed localStorage `pg-helper-<game>`).

## Rule

A player-noticeable change to Tend, DC, War of Light or Saltroad bumps that game's content version in `src/helper/content/<game>.ts` and adds a news item (fits the `patch-notes` skill). War of Light is at version 14 (#561: "Solo challenges" and "Daily deal"; 13 #557: "Full log" and "Reviews in your history"; 12 #555: the win-chance bar, Why? and the game review; 11 Move grades; 7 #484: Champion hints; 6 the Champion bot; #471, #472 the Super-Villains' passives; #468 trophy or weapon) with baseline 1: nobody had played since before the whole-set rework (#310, where Dredge, Devour, Resurrect, Tithe and Evolve came in), so its news lists what came after that, newest first, cut off at 12 items (the oldest drop off). Its keyword tips fire from the keywords on cards in your hand or discard pile (`kw_<word>` flags in `dcHelperCtx`); the Black Lantern tip once any side has flipped. The DC base set is at version 5 (#561: news "Solo challenges" and "Daily deal"; version 4, #557: "Full log" and "Reviews in your history"; version 3, #555: three news items and tips, the win-chance bar, Why? and the game review; version 2, #553: Champion hints and Move grades), worded for Power and VP; they show only off War of Light (no commander), which has its own pair in `wol.ts`. A Saltroad room has its own content (#588, `src/helper/content/saltroad.ts`, game `saltroad`, version 1, no news yet), kept in its own `pg-helper-saltroad` so a War of Light player still gets it; its offer's "Learn to play first" opens DC part six. Its tips are worded for Water and Legend and fire on Saltroad flags from `dcHelperCtx` (`sr_hitch`, `sr_full`, `sr_omens`, `sr_inscribe`, `sr_reserve`, the Saltroad keywords as `kw_<word>`; a Thirst counts as `hasWeakness`), with the `vow` anchor in `DC_ANCHORS`; Inscribe's numbers come from `SR_RULES`. Tend's tips follow `docs/games/tend.md` (3 to 4 lines each).

## Known gaps

War of Light tips for Black Lanterns and Undying were dropped (no state to trigger them); no DC log tip; a tip covers part of the board (the card sits at the top unless the target is high); no Firebase storage; only three games so far. Next: the other games, a look on a real phone.
