---
name: ask-design
description: Write the message the user sends to Claude Design when something to be built isn't in design's frames or spec. Use whenever a build needs a look, layout, state or motion that design hasn't given, instead of inventing it.
---

# Ask Claude Design

Never invent design. When a screen, state, part or motion isn't in design's frames or spec, stop building that part
and give the user a message to send. Keep building whatever doesn't depend on the answer.

1. Work out which stage this is (`docs/design-brief.md`): a brand-new game or screen starts at Stage 0 with
   `docs/design-context.md` pasted first; a gap in an existing handoff is a short follow-up question set.
2. Write the message in a fenced block the user can copy whole:
   - one line naming the game, the screen and the handoff it follows (folder under `design_handoff_party_games/`);
   - **numbered questions**, one decision each, each saying what the app does today or what the rules need, with
     the real content (card names, labels, numbers), never placeholders;
   - the sizes: 430 × 932, 390 × 844 and 375 × 667, and that every screen fills the phone;
   - "Before drawing anything, list the questions you need answered."
3. Say which attachments to add (frames, `Claude outputs/...` folders, screenshots by absolute path).
4. If a brief file is the right home (a new game or a big round), save it as `docs/briefs/<topic>.md` too.

When the answer comes back, build from it in full: every spec item built or answered, nothing simplified without
asking (see the visual-check agent for the side-by-side check).
