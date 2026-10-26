---
category: 7 Wonders Duel
---

The real 7 Wonders Duel screens (DuelLobbyScreen, DuelDraftScreen, DuelGameScreen, DuelEndScreen) on a local table, set to a situation played through the rules engine: `lobby`, `draft`, `ageI`, `ageII`, `ageIII`, `progress`, `endCivilian`, `endMilitary`, `endScience`; `seat` "you" (Sam) or "opponent" (Priya). Start every Duel design from these: they are the game exactly as it is. Fixed-height: hold it in a 375 × 812 box with `transform: translateZ(0)` and `--pg-app-h: 812px`.
