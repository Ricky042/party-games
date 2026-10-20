# Brief for Claude Design: Justice League Dark, the DC game's second set

The rules and the plan are in `docs/games/dc-jld.md`; this page is only what design needs. Justice League Dark plays
inside the existing DC game, in its existing look ("Newsstand"), so this is **an addition to a finished design**, not
a new world: no directions round. Stages: Message 1 (questions), Message 2 (screens), Message 3 (spec), Message 4
(drawings).

## Before the first message: setting up a new Claude Design account

The Claude Design account changed in October 2026. As far as we know a design system or project can't be moved
between accounts, so the new one is rebuilt from the repo, which holds everything:

1. **The app's design system** (the lamplit table: tokens, Screen, Sheet, Token, buttons). It was pushed into the old
   account from code with `/design-sync` (the user starts it in Claude Code, signed in to the account that should
   receive it). Run it again from the new account. The last export it made is in `claude_design/Party Games/`
   (README, `guidelines/design-context.md`, the component bundle), kept locally as a fallback to upload by hand.
2. **The DC game's own look is not in that design system**, as the game has its own world. Upload it as reference
   files instead: the pack `design_handoff_party_games/dc-jld-pack.zip` (local only, as `design_handoff_party_games/`
   isn't in git; rebuild it with `powershell -File tools/dc-jld/design-pack.ps1`). It holds:
   - `HANDOFF_DC.md`: the Newsstand handoff (tokens, every part, layout, motion, the decisions);
   - `canvases/`: every screen and state as drawn (open a `Stage*.dc.html` over http);
   - `svg/`: every drawing (card back, type marks, VP mark, hero discs, Home box);
   - `code/tokens.ts`, `code/motion-dc.css`: the live tokens and motion, as the app has them now;
   - `dc.md`: what the build changed from the handoff since (read "Changed from the handoff");
   - `design-context.md`: the app around it;
   - `jld-cards.json`, `jld-nemeses.json`, `jld-characters.json`: the real card text.
3. **Screenshots from a phone** of the DC game as it is now (lobby, heroes dealt, your hand, the rack, watching, an
   attack, a card read in full, a Super-Villain revealed, the end), taken by the user. Drawing next to the real thing
   matters more than the canvases, since the build moved on from them.

Start the session with the pack and screenshots attached, then paste Message 1.

---

## Message 1: the brief

I'm adding a second set to the **DC Deck-Building Game** in Party Games, the phone app described in the attached
`design-context.md`. The game is built and played already; its look is the attached Newsstand handoff
(`HANDOFF_DC.md`, canvases, SVGs, tokens) with the changes listed in `dc.md`, and the screenshots show it as it is now.
**Keep that look.** Use its parts, type, colours, marks and motion; draw only what the new set needs.

**The new set: Justice League Dark** (Cryptozoic, 2024). The same game (buy cards from a Line-Up with Power, fight a
stack of Super-Villains, most VP wins), darker and magical, with these new things:

- **Sealing and the score pile.** Each player has a **score pile**. To **Seal** a card is to put it there: it leaves
  the deck for good but its VP counts at the end. Many cards Seal: your own cards, cards from the Line-Up, the top of
  the main deck. Defeated Super-Villains go there too. Players care about how many cards, and of which types, they've
  Sealed ("+1 Power for each different card type among your Sealed cards").
- **Transform.** About a fifth of the cards have a stronger version kept apart in a shared **Transformation Zone**
  (not for sale). Play the card having met its condition ("if you have 5 or more Sealed Heroes"), and it is Sealed and
  its stronger version goes into your hand: Billy Batson becomes Shazam!, Mary Bromfield becomes Mary Marvel. Some
  Transformed cards **Revert** when a condition fails, going back the other way. A Transformed card needs to look
  Transformed at a glance (in print it has a black text box with a magical flourish).
- **Surge.** Add the top card of the main deck to the Line-Up, which can grow past five (to about eight).
- **Mystic Ritual** replaces the Kick: the same idea (cost 3, +2 Power, "You may Surge"), but only 12, so it runs out.
- **Weaknesses** are −2 VP and can be got rid of: on your turn, discard two other cards to send a Weakness back.
- **Ongoing cards** besides Locations stay in front of you (Magical Shield); some cards **borrow** another player's
  Location until the end of the turn.
- **Super-Villains have levels** (1 to 4), the stack built from easy to hard; each has a **Reward** when defeated and
  most a First Appearance attack; some attacks are **unavoidable**.
- **Characters:** each player is dealt two and picks one (the base set deals one). Some have an ability you pay for,
  any number of times a turn ("Discard a non-Weakness card: Surge").
- **The lobby** chooses the set (Base set or Justice League Dark), and maybe whether the Kickstarter cards are in.

The real cards are attached as JSON: names, types, costs, VP and full text. Use them, not placeholders.

**Screens in scope, only these:**

1. **Lobby:** the set choice (and the Kickstarter switch).
2. **Characters dealt:** two characters, pick one.
3. **Your hand and the rack**, with: your score pile (count, and something to tap); the Mystic Ritual stack in place
   of the Kick; a Line-Up of six to eight after Surges; the Super-Villain's level; Ongoing cards in your row; a
   borrowed Location; a Weakness you can return; your character's paid ability.
4. **Watching another turn**, with the same additions.
5. **A card Transforming, and Reverting** (the moment, on the hand screen): one card becoming another.
6. **A card being Sealed** (from your play area, your hand, the Line-Up).
7. **Your score pile** read in full (a tab in Your cards), and the **Transformation Zone** read in full (any player can
   look; not buyable).
8. **A Transformed card**, small and read in full; and a card with a trigger that works on being Sealed ("After you
   Seal this card…", printed as a blue banner).
9. **A Super-Villain revealed** with its level, its Reward, and an unavoidable attack.
10. **The end:** VP from deck and score pile, Super-Villains defeated, Weaknesses at −2.

**Fixed:** portrait phones, 375 × 812, must work at 375 × 667; no page scrolling; clear of the notch and the home
indicator; tap targets 44; the Newsstand parts as they are. No DC artwork, logos or trade dress: names as text only.
Card pictures are ours (generated), so draw cards with the picture slot as it is.

**Out of scope:** Home (the DC box stays as it is), the base set's screens except where the new parts sit in them,
the separate Justice League Dark Expansion (Circe's villains, Nemesis heroes, Cursed Weaknesses), mixing sets.

**Before drawing anything, list the questions you need answered.** Don't guess: wait for my answers.

## Message 2: the screens

> Draw the screens in the brief at 375 × 812, one frame each, with the real cards. Use the Newsstand parts unchanged
> where they fit; mark what is new. Add a 375 × 667 frame only for a screen that gets tight (the rack with eight in
> the Line-Up). No code and no written spec yet. Then stop.

One round of corrections as a short list.

## Message 3: the spec

> Write a spec for these screens on one page, for a developer who already has the Newsstand components: the new
> colours, sizes and parts with their measurements; each screen's layout from the edges; each state in a sentence;
> motion for Seal, Transform, Revert, Surge and returning a Weakness (event, duration, easing, the reduced-motion
> version), in the style of the existing beats; the decisions you made. No component code.

## Message 4: drawings

> As SVG, each on its own, in the style of the existing `svg/` marks: the Seal mark, the score pile, the Transformed
> treatment of a card's text box, the level badge (1–4), the Mystic Ritual card back if it differs, the unavoidable
> mark. SVG only.

## What comes back

The frames, the spec page and the SVGs go in `design_handoff_party_games/final_A/dc-jld/`. Claude Code builds from
them (step 6 of the plan in `docs/games/dc-jld.md`).
