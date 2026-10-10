# Issue 59: evil players can tell their Demon and Minion teammates apart

2026-10-10

**The red teammate mark now carries a "D" (Demon) or "M" (Minion) badge.**
Before, every evil teammate looked the same (see issue 57), so with several Minions an evil player couldn't tell
who the Demon was without remembering it from the first night.

*Root cause:* `useEvilTeammates` returned a flat list of ids and `Token.evilMate` was a boolean, so the Demon/Minion
distinction was thrown away before drawing.

*Fix:* `useEvilTeammates` now returns `Record<id, 'demon' | 'minion'>` (the Imp's successor via `impOwnerId` counts
as the Demon). `Token`'s `evilMate` takes that kind; the red ring stays, and the corner badge (replacing the plain
diamond) shows "D" or "M", and the accessible label says "the Demon" or "a Minion". Roles themselves are still not
shown, and the same Settings switch and per-phone storage apply.
