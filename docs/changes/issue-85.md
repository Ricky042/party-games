# Issue 85: YOUR CALL on the Super-Villain reveal did nothing on a PC

2026-11-04

While a big beat plays, MotionRoot draws a transparent overlay that skips the beat on `pointerdown`. A skip removes the overlay at once, so with a mouse the press landed on the overlay and the release on the button underneath: the two targets differ, the browser fires no `click`, and YOUR CALL needed a second click. A touch tap is hit-tested after the overlay is gone, so phones were unaffected.

The overlay now, for a mouse only, listens once for the next `pointerup` and clicks the button under the pointer.
