# What's new (the app-wide changelog)

Decision #422. Not the per-game Helper card (`docs/helper.md`): that stays inside Tend, DC and War of Light and teaches the game. This one lists every player-noticeable update to any game or the app, on Home.

## What a player sees

- **Pop-up, once.** A phone that is behind the newest release gets a sheet on Home, after the entrance, when no rejoin card, error card or You sheet is up. It shows the newest release: big number tiles, one row per game with count pills, each row opening to its details. Pinned under it: Got it, and See all updates. A phone more than one release behind sees "and N earlier updates".
- **A first-time phone gets no pop-up.** It just records the newest id.
- **The star button** left of You on Home opens the history: a row of game filters (All, then every game in any release) and every release, newest first (older ones folded). Picking a game shows only that game's items, expanded.
- **The dot** on the star lights while there is a release this phone hasn't acknowledged. Got it, See all updates and opening the history mark it read. Closing the pop-up with the X or the scrim also marks it read (the pop-up already counted as seen). The dot is Home's light colour, never Highlighter (that means "you").

## Data

`src/data/whatsNew.ts`: `RELEASES`, newest first. A release is `{id, date, title, lead?, stats?, items[]}`. An item is `{game, kind, title, text?, set?, count?}`: `game` is a game id or `'app'`; `kind` is `game | cards | buff | nerf | gone | feature | look | sound | fix`; `count` says how many an item stands for in the overview (one item "12 Black Lantern cards" is 12).

The infographic is derived: per-game count pills come from `kind` and `count`; the three big tiles are `stats` when given (for numbers that aren't a count of items, like "200 sounds"), otherwise the three biggest counts. Game names, emblems and colours come from `getGame(id)`, never written in the data. `src/data/whatsNew.test.ts` checks ids, dates, game ids, kinds and lengths (title 48, text 140, release title 32, at most three stats).

## State

localStorage only, per phone: `pg-whatsnew-seen` (newest id shown, the pop-up's key) and `pg-whatsnew-read` (newest id acknowledged, the dot's key). Every access is in try/catch: with storage blocked there is no pop-up, no dot and no write. A rolled-back deploy never writes a lower id. Phones from before `read` existed take `read = seen`.

## Code

- Pure rules in `src/utils/whatsNew.ts` (`whatsNewOnHome`, `summarize`, `headlineStats`, `forGame`, `gamesIn`, `releasesSince`) with tests beside it.
- `src/hooks/useWhatsNew.ts` reads and writes storage once per mount (a ref guards StrictMode).
- `src/components/whatsNew/`: `WhatsNewSheet.tsx` (popup and history modes, writes nothing itself) and `ReleaseCard.tsx` (tiles, game rows, details).
- `Sheet` got an optional pinned `footer`. The `spark` icon is the button's.
- Wired in `HomeView` (`HomeScreen.tsx`).
- Lab: `/#/app-lab` has a What's new section. Straight from the URL: `#/app-lab?wn=popup|behind3|long|history|historylong`, plus `&game=dc`. To see it on the real Home, set `pg-whatsnew-seen` and `pg-whatsnew-read` to the newest id minus one and reload.

## Adding an entry (at ship time, by Claude)

1. Would a player notice it? Labs, docs, tests, tooling and dev-only pages don't count.
2. If the top release has today's date, add items to it (phones that already saw it won't pop again; the items show in the history). Otherwise add a new release at the top with `id` = top + 1. Never renumber or remove a released id.
3. Write for players, in the game's own words. Titles say what you can now do or see (48 characters at most): no file names, decision numbers, "lab" or engine words. Fold bulk changes into one item with `count`; use `set` for a set or script; `game: 'app'` for app-wide changes.
4. Add up to three `stats` only for numbers worth a big tile.
5. Run `npx vitest run src/data/whatsNew.test.ts`.

The `patch-notes` skill's record turns into a release the same way: headlines become `feature` items, buffs and nerfs items with the change as `text`, added and removed cards `cards` and `gone` items with `count`.
