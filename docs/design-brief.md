# Design brief template

How to ask for design so a round costs little and nothing drawn is thrown away. Work through the stages in order,
one message each, and stop at the end of each stage until the answer comes back. Start every new session by pasting
`docs/design-context.md`, then the stage you're on.

Fill in the parts in [brackets]. Delete any line that doesn't apply.

---

## Stage 0: the brief (paste with the design context)

> I'm designing [a new game: NAME / a new screen: NAME / a change to: SCREEN] for the app described above.
>
> **What it's for:** [one or two sentences: what the player is doing and what they need to see at a glance]
>
> **The screens in scope, and only these:**
> 1. [e.g. Lobby]
> 2. [e.g. Your turn]
> 3. [e.g. Waiting for another player]
> 4. [e.g. The end]
>
> **Real content to use** (no placeholder text):
> [paste the card list, role names, the actual labels and numbers]
>
> **Fixed:** portrait phones, 375 × 812, must also work at 375 × 667; no page scrolling; clear of the notch and home
> indicator; the app's type, colours and existing parts as described above. [For a new game: its lamp hue is N.]
>
> **Out of scope:** [expansions, other screens, settings, tablet layouts]
>
> **Before drawing anything, list the questions you need answered.** Don't guess: wait for my answers.

## Stage 1: directions

> Show me three rough directions for **[the one most important screen]** only. Rough means layout and idea, not
> finish: no other screens, no states, no code, no written spec. One line under each saying what's different about
> it. Then stop.

Pick one. Say what to keep from the others, if anything.

## Stage 2: the screens

> Take direction [N]. Draw the screens listed in the brief at 375 × 812, one frame each, with the real content. Add
> a 375 × 667 frame only for a screen that gets tight. No code and no written spec yet. Then stop.

Give corrections as a short list, one round. Small things (spacing, wording, a colour) can be left for the build.

## Stage 3: the spec

> Write a spec for these screens on one page, for a developer who already has the app's design system:
> - anything new: colours, sizes, a new part and its measurements;
> - each screen's layout as measurements from the edges, top to bottom;
> - each state that changes what's shown, in a sentence;
> - motion: what moves, on what event, how long, which easing, and its reduced-motion version;
> - the decisions you made that I should know about.
>
> No component code, no patches, no test harness. The developer builds from the frames and this page.

## Stage 4: artwork (only if the design needs new drawings)

> Draw these as SVG, each on its own, on a [24]-unit grid, one colour, strokes in the style of the app's icons:
> [emblem / small emblem / card back pattern / glyphs: list them]. SVG only, no screens.

---

## What comes back to the repo

Put the frames (exported images), the spec page and any SVG in `design_handoff_party_games/final_A/<name>/`. That
is the whole handoff. Claude Code builds the components from it, checks them at several phone sizes, and asks
before deviating from a frame.

## What not to send to design

Spacing and alignment fixes, wording, safe-area and small-phone problems, "make this match that screen", and bugs.
Those go straight to Claude Code.
