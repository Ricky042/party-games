---
paths:
  - "src/screens/**"
  - "src/components/**"
  - "src/design/**"
  - "src/**/*.css"
---

# Building screens

- Every screen fills the phone: layouts grow and shrink with the viewport, never fixed at 375 wide. Check 430 × 932
  (the user's phone), 390 × 844 and 375 × 667. Hand the look check to the `visual-check` agent.
- Safe areas: `var(--pg-safe-top, env(safe-area-inset-top, 0px))` (and `bottom`), never bare `env(...)`.
- Window size in code: `viewW()` / `viewH()` from `src/design/simulate.ts`; screen height in CSS is
  `var(--pg-app-h)`, never `100vh`.
- Colours come from the game's lamp (`useGameTheme()`); never hard-code a game colour. Inline styles for colour and
  type, Tailwind for layout.
- Screens never write to Firebase directly: they call the actions on the `game` object from `useGame`.
- Anything not in the existing frames or spec: design it yourself in the existing style and check it with `visual-check`.
  Build existing handoffs in full; ask before leaving out any difference. (No more handoffs to Claude Design.)
