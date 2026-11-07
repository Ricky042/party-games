# War of Light: the set rebuilt around the Lantern Corps (the build plan, 2026-11-08)

The user's brief (2026-11-08): rebuild Blackest Night from scratch as a new expansion in the slot planned for the next
set (Task Force X), so Blackest Night keeps working as it is. Up to 200 cards. Three macro decks of two colours each,
plus general colours; each main colour has Locations, Attacks, Defenses, Ongoing cards, a main keyword, enablers,
payoffs, a spread of types and a minor VP effect. Few keywords. Small typal benefit cards. New Super-Villains and
First Appearances; Attacks that destroy Ongoing cards. Two pictures for every card. A new artifact detailing the set.
Keep going until only art approval and new screens (design) are left; commit locally, never push.

**Name:** War of Light (working name; the user can rename). Internally `wol`, ids start with `wl`.

## The set

- **Pile deck: Yellow → Black.** Yellow (fear, Sinestro Corps) discards from your hand: **Madness** (from the hand
  only, on your turn). Black (death, Black Lanterns) plays from your discard pile: **Rise**.
- **Crypt deck: Red → White.** Red (rage, Red Lanterns) destroys for value: **Fallen** (when destroyed), Black Lantern
  fronts. White (life, White Lantern) returns from the Crypt: **Reborn** (when it returns from your Crypt).
- **Memory deck: Blue → Violet.** Blue (hope, Blue Lanterns) fills the pile from the deck: **Surveil**, self-mill,
  **Tide N** (N or more cards went from your deck to your pile this turn). Violet (love, Star Sapphires) holds the pile:
  **Threshold** (more cards in your pile than in your deck), **Linger** (stays in your pile when you reshuffle).
- **General: Orange** (avarice: take, a Line-Up delve), **Indigo** (compassion: play others' cards), **Green** (will:
  small typal benefits).
- Keywords: Surveil, Madness, Rise, Fallen, Reborn, Tide, Threshold, Linger. Ongoing is a frame, not a keyword.
- Starters, Kicks and Weaknesses are the base set's. The set is played alone (not shuffled with the base set).

## Phases (log each as it's done)

1. [x] Card list: `src/data/dcWolCards.ts`: 106 designs (135 cards; 113 and 149 since #281), 8 Super-Villains, 12 heroes, 5 Black Lantern (8 since #281)
   sides; every effect as data. Balance per colour checked with `node tools/wol/count.mjs`.
2. [x] The artifact: https://claude.ai/artifact/V5siyXXurQRdNV4PjHZkJk, built by `node tools/wol/build.mjs`.
3. [~] Pictures: `tools/dc-art/prompts-wl.json` (131 prompts), two of each generated on ComfyUI; the user picks from the
   contact sheet, then `make-webp.py` and `artImages.ts` (waits on the user).
4. [x] Engine: `src/utils/dc/wol.ts`, wired through base.ts's rules, core (the flag, the Linger reshuffle, VP), the
   lookups and the abilities; `wol.test.ts` (22 rules tests and 60 random full games).
5. [x] Screens with existing parts: the lobby tile, the graveyard UI on `gs.wol`, the new keywords as ability words,
   reminders, the rack's label; lab situations 68–71.
6. [x] The design brief: `docs/briefs/wl-design.md` (waits on the user sending it).
7. [x] Docs (`docs/games/dc-war-of-light.md`, #280, HANDOFF, the changes lab) and a local commit, not pushed.

## Decisions made while building (for the user to review)

- **Name and slot:** War of Light (working name), internally `wol` with ids `wl…`, in the lobby tile kept for Task
  Force X. Played alone: it and Blackest Night take each other out; adding it turns HERO DRAFT on.
- **Keywords cut:** Haunt, Memory, Flood, Delve and Undergrowth. Counting kinds of cards in the pile is plain wording;
  Larfleeze's Hoard became a Super-Villain discount (no Line-Up delve).
- **Madness from the hand only,** on your own turn; cards surveiled or milled off the deck count for Tide instead.
- **Threshold** is "more cards in your discard pile than in your deck" (the pile rail shows n/line past ten pips until
  design draws its gauge).
- **Linger with nothing else in the pile:** they all go in at a shuffle, or there'd be nothing to draw.
- **Zamaron** gives Linger to cards costing 1 or 2, not "2 or less": with starters lingering, the deck would shed them
  for good.
- **Fallen and Reborn go off on any turn;** Power counts only on your own.
- **"Card types played"** leaves out starters and Weaknesses.
- **Attacks on an engine** pick one card among all the players hit, not one each.
- **Red Lantern Oath** is destroyed once used as a Defense (a `destroySelf` op), so its Fallen draws.
- **Gains are compulsory** (Larfleeze, Agent Orange) when a card fits.
- **Pictures:** a 1980s cosmic comic style, bold ink, each Corps in its own light; two of each on SDXL.
