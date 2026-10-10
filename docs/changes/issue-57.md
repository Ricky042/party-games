# Issue 57: evil players can see their teammates marked in red

2026-10-10

**Evil teammates are marked red on an evil player's own phone, day and night; Settings can turn it off.**
Before, a Demon or Minion only saw their team once, on the first night, and then had to remember it when picking a
target or nominating, so it was easy to kill or nominate a teammate by mistake.

*Root cause:* nothing carried the evil team's identity past the first-night reveal card; the seating plan (night)
and the oval (day) drew every other player identically.

*Fix:* `src/utils/evilTeam.ts` has `useEvilTeammates(gs, myPlayerId)`, which returns the other Demon/Minion ids
(the Imp's successor via `impOwnerId` included) when you are a Demon or Minion yourself, and nothing otherwise, so
good players never see or learn anything. `Token` takes `evilMate` (an evil-red ring plus a red diamond badge, so it
isn't colour alone), passed through `SeatingPlan` (`TownPlan`, night) and `TownOval` (day). The setting is
per-phone (`localStorage` key `botc_mark_evil_team`, default on, never written to the game), toggled from
Settings, "Mark evil teammates in red". The Lunatic is not marked: they think they are the Demon.
