# Issue 77: DC choice grids cut off on small Android screens

2026-11-03

The choice screen (e.g. Bulletproof's "destroy a card in your discard pile") lost its top rows on short phones, and they could not be scrolled to.

Root cause: `Hand` with `fit` was a scrolling grid using `align-content: center`. When the rows (min 58px each) are taller than the space, centring overflows equally above and below, and the part above the scroll origin is unreachable.

Fix: the scroller is now a flex column and the grid inside it centres with `margin: auto 0`, so an overflowing grid starts at the top and scrolls, while a short one is still centred.
