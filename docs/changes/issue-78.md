# Issue 78: deck, discard and hand counts stuck after a reshuffle

2026-11-03

DC: after a reshuffle (discard pile into the deck) the Deck / Discard / Hand numbers could stay on their old values until
something re-drew them (a tap that opened and closed a sheet). The data was right: the reshuffle is written, normalised
and counted correctly (`topOfDeck`, `topCards`, `normalizeDc`).

Root cause (most likely, not reproduced in a browser): `RollingNumber` shows a value only through its own timers. A
reshuffle moves all three counts by more than a few at once, and the timers are cleared by a skip or by the next
change, with nothing afterwards checking that the shown number had reached its value. The fix adds that check: a
`rolling` flag, and an effect after every render that sets the number to `value` if no roll is pending and it differs.
Rule: a displayed number must always settle on its value.
