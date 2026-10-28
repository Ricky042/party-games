# Message for Claude Design: Duel for Middle-earth, round 3 (after the first playtest)

How to use this: in the Claude Design project that made the route A handoff, paste the message below. It needs no
attachments: it describes the app as it is now in words, against design's own v2 frames. It replaces the round 2 questions in `lotr-round2.md`: the ones still open are its item 12, and the others are folded
into items 1 and 2 or settled by the user.

What comes back goes in `design_handoff_party_games/final_A/lotr/v3/` (local), like v2: frames openable at size, beats
numbered from M47, every item numbered. Then tell Claude Code "the lotr v3 handoff is in".

---

> Your route A handoff is built in the app exactly as your v2 frames draw it, and the user has played it. Some things
> the user changed directly. Those are built and listed first, so please treat your v2 frames with these changes as
> the current app and design against that. Then there are twelve numbered items for you. There are no screenshots:
> where it matters, the item says what is on screen now.
>
> **Already changed (the user's calls, built):**
>
> - a. **The road is the whole track:** 29 spaces. The Nazgûl start on the first, Frodo and Sam halfway (space 14),
>   Mount Doom at 28. Frodo and Sam carry the Nazgûl along, so the Nazgûl stand "n apart" behind them. Each
>   character's four bonus spaces (3, 6, 9 and 12 of its own steps) are diamonds. This settles my round 2 question
>   about the Nazgûl being off the road.
> - b. **Card faces:**
>   - The picture runs to the card's edges, with no cream frame.
>   - A red card's two regions sit in its red plate beside the units ("1 ⚑ | ⛵ ♛"). The cream foot holds the cost
>     only, laid out so the price badge never covers it.
>   - In R1 the cost marks grow to 40 px, the plate to 72 px and the chain circle to 54 px. A card with no cost has no
>     foot: its picture runs down to the plate.
> - c. **The price badge also shows on the other player's turn,** over a veil on the card.
> - d. **A taken slot leaves nothing in the layout** (no dashed outline).
> - e. **Reading a front card lifts it out of the row,** and the others close up (M46). On close, the others make room
>   and the card flies back, its face crossfading from R1's layout to the table's.
> - f. **Any face-up card in the layout opens R1,** read only while something still covers it.
> - g. **Map fixes:**
>   - A bug had hidden every unit count on the map labels and drawn stray red triangles. It's fixed.
>   - In M6, units land on the label's count, which rolls as each one lands.
>   - A Landmark's fortress now pops into the label, with no separate flying fortress.
> - h. **Danger:**
>   - With the Eagle token, the strip names every Race still missing ("One Race from winning: Ents or Dwarves").
>   - Frodo and Sam's strip reads "2 steps from Mount Doom", so it fits at 375.
> - i. **When the front cards change rows,** the sky, road and structure glide with them (360 ms settle at 200 ms)
>   instead of jumping.
> - j. **Colours follow the side, not the viewer.** Your frames had yours amber and theirs ember. Now the Fellowship's
>   braziers burn blue fire (a white core, pale blue #8EC3F4, a deep blue edge), its Regions on the map are blue dots
>   (#1F2A3E with #4A6488), and its label rings, fortresses and counts are its token's blue (#B6CFEA). Sauron's flames,
>   hatching, rings and counts stay ember. This holds on both phones, in the table, the map, the end screen, OP1 and the
>   lobby once sides are set. The chapter openings' beacons are unchanged. Every flame is now one size (Sauron's was
>   smaller), and the lobby's two seats stand level (the right one was 4 px higher). Please carry this through, and check the
>   blue fire.
> - k. **The sword chain mark** (`chains/sword`) was open at the blade's tip and looked like it was coming apart. I
>   redrew it in your strokes: blade, guard and grip. Please check it or redraw it.
>
> **Please design these (answer each by number):**
>
> 1. **The Landmarks view** (the fourth tab, and the views list at 375 × 667). You drew no frame for either, so both
>    still open round 1's sheet. It is a list of three grey rows: a tower mark, the Landmark's name, its Region and units,
>    and a price chip. A line under the list says who built what. Tapping a row opens R2. The user wants the full
>    Landmark cards with their art instead. Show the three face-up Landmarks, what each costs you, what each
>    does, and who built which. This replaces my round 2 questions about the Landmarks tab and the 375 views list.
> 2. **The cards a take turns over.** Like 7 Wonders Duel, show a small bar on or under each front card saying how many
>    face-down cards taking it turns over. Where should it go, and how should it look? R1 keeps its row. This replaces
>    my round 2 question.
> 3. **A new discard beat.** M4 (the card turns face down and drops) feels slow and clunky to the user, who wants
>    something else. The discarder's coins still arrive (M12).
> 4. **The layout at a glance.** Tapping any face-up mini now opens its read. The user would also like to see what
>    each face-up card is without opening it: its effect, its Race, what it gives. How should the minis show that? They
>    are about 35 × 48 at 430 and 31 × 44 at 390.
> 5. **Corner circles.** The chain circle (top right, what the card gives) reads well. The user wants to try two more:
>    the coin cost in a circle top left, and the chain symbol that makes the card free (the one it asks for) in a
>    circle top right. Show variants on a front card and on R1, and how the foot changes with each.
> 6. **The Alliance choice (C4)**, built as your frame (cream seals with a Race mark on a dark sheet, the token's text
>    under each), feels static. Add art, such as each Race's token drawn or a scene behind it. The
>    kept token still flies to the bar (M13).
> 7. **The map at a glance.** It must be obvious:
>    - who holds each Region;
>    - who has units there, and how many;
>    - who owns each fortress.
>
>    Today a label is a pill (side token, Region mark, name) with a row under it: each side's unit mark and count, and
>    a fortress mark. The Region's fill is your dotted gold or their hatched red. The movement arrow (C2, M8) is a solid
>    4 px amber curve with an arrowhead, and the user wants something cleaner. A Region changing hands (M36) should feel
>    smoother. Redesign the labels and markers, and M8 and M36, as you see fit.
> 8. **Choosing between two Regions (C1).** Make the allowed Regions unmistakable. Show what each would do (units
>    arrive, join yours, or fight n of theirs) on the map itself, not only in the note.
> 9. **The Quest walk.** One hop per step looks odd, worst with several steps at once. Make the walk cooler on the
>    29-space road, perhaps a several-step move as one motion. The counts change as the token lands.
> 10. **The bonus spaces.** Players can't tell what the diamonds give. For each character, counted from its own start,
>     step 3 gives a coin, 6 a unit anywhere, 9 another turn, and 12 removes an enemy fortress. Show it on the road,
>     in a read when the road is tapped, or both.
> 11. **R1 for a card with no cost** now fills with its picture down to the plate (see b). Is that the look you want,
>     or is there a better layout for cost-free cards?
> 12. **Still open from round 2:**
>     - a. When the danger strip shows: I built M34's rule (two Quest steps), not M33's (a gap of 1). Right?
>     - b. How to play is a third option in MN1. Keep it, or move it?
>     - c. CU1 rarely shows, since turns alternate. Keep it as it is, or count something else?
>     - d. On the end screen at 430, the sixth or seventh lit brazier covers the count beside it.
>
> Send the handoff back like v2: every frame openable at size with `?frame=ID` at 430 × 932, 390 × 844 and 375 × 667,
> new beats numbered from M47 with their timings and reduced-motion versions, and every item above answered by number.
