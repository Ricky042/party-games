# The Helper (first-game tips and what's new)

Decision #382. On Tend, the DC Deck-Building Game and War of Light. It is not Learn to play (`docs/tutorials.md`, scripted, blocks taps): the Helper runs in a real room, never blocks a tap and never writes to the room.

## What a player sees

- A fresh phone is offered help, then gets one tip at a time, over the real screen.
- A returning phone behind the content version gets a What's new card (up to three items). "Show me" queues the linked tips.
- Priority: offer, then news, then one tip. A tip is the first unseen one whose pure `when(ctx)` holds.
- Menu rows: Tips on/off and Show tips again.
- Off in solo test mode, in the tutorial (`onSettled`) and in labs unless `&helper`.

## State

localStorage only, per phone: `pg-helper-<game>` = `{offer, seen[], version, plays, queued?}`. No Firebase, so a new phone sees the offer again.

## Code

- `src/helper/`: `types.ts`, `anchors.ts`, `useHelper.ts`, `HelperLayer.tsx`; content in `src/helper/content/{tend,dc,wol}.ts`.
- Pure logic in `src/utils/helper/` (`helperLogic.ts` with `helperLogic.test.ts`, `tendHelperCtx.ts`, `dcHelperCtx.ts`).
- Skins: `src/components/tend/valley/HelperSkin.ts`, `src/components/dc/HelperSkin.ts`. DC menu rows go through `src/components/dc/helperContext.ts` into `MenuView` (`Views.tsx`).
- Wired in `TendGameScreen.tsx` and `DcGameScreen.tsx`. Tend anchors: `data-tend="finish|energy|undo|board"` in `ValleyStage.tsx`.
- Labs: `/#/tend-lab?valley&helper=offer|tip`; `/#/dc-lab?shot&helper&s=<situation>` (seed localStorage `pg-helper-<game>`).

## Rule

A player-noticeable change to Tend, DC or War of Light bumps that game's content version in `src/helper/content/<game>.ts` and adds a news item (fits the `patch-notes` skill). War of Light is at version 2 (Cycle the Line-Up; the knock-out tax now +1).

## Known gaps

War of Light tips for Black Lanterns and Undying were dropped (no state to trigger them); no DC log tip; a tip covers part of the board (the card sits at the top unless the target is high); no Firebase storage; only three games so far. Next: the other games, a look on a real phone.
