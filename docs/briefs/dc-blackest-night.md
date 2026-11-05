# Brief: DC Blackest Night (our own expansion) and the expansion shelf

Sent to Claude Design as one message (everything below the line), in its project that already has the design context
and the DC design system: no context page pasted and no questions round (the user's call). The DC game has its own
look (Newsstand: newsprint, ink, Bangers and Archivo Narrow, `HANDOFF_DC.md`), not Direction A, so the brief says so.

---

I'm designing **an expansion for the DC Deck-Building Game** in the app described above: **Blackest Night**, our own
50-card set for the base game. It adds two table rules (each player's **Crypt**, and **Black Lantern backs** on five
cards) and three keywords (**Rise**, **Surveil**, **Threshold**). It's the first of four expansions the host will be
able to pick from in the lobby, so the lobby needs a place for all four.

**This game is the exception in the design context:** it has its own look, the Newsstand direction you designed
(`HANDOFF_DC.md`): newsprint, ink, Bangers and Archivo Narrow, its type-coloured card faces, its own motion. Everything
here must look like it belongs in that base set's screens: same frames, same card faces, same parts. Justice League
Dark got a night edition of those screens; Blackest Night should **not** get its own edition, only the new parts it
needs, drawn in the base set's style.

**What it's for:** the player builds a deck that uses their discard pile as a second hand. They need to see at a
glance: how full their discard pile is (against the Threshold line of 7), which cards in it can Rise, what's in their
Crypt and what it's worth, and when a fallen hero flips to its Black Lantern side.

**The rules the screens show**

- **Surveil N:** look at the top N cards of your deck. Put any of them into your discard pile and the rest back on
  top in any order.
- **Threshold —:** if your discard pile has 7 or more cards, the card also does this. (Sector 666 lowers the line to
  5 for its owner.) The pile empties every time the deck is shuffled, so Threshold switches on and off.
- **Rise:** on your turn, you may discard a card from your hand to play this from your discard pile. Then destroy it.
  It costs a card, not Power, so it's a choice the player makes from the discard pile, like playing a card from hand.
- **The Crypt:** a card a player owns that's destroyed goes face up in front of them, their Crypt. It still counts
  for their VP at the end. A destroyed Weakness goes back to the Weakness stack instead. Cards nobody owns (from the
  Line-Up or the main deck) still go to the shared destroyed pile. Some cards play a card from **any** player's Crypt
  (Kid Eternity, Book of the Black, Nekron), so the choice spans every player's Crypt.
- **Black Lantern back:** five cards are double-sided. The front is a Hero. When the front is destroyed, the card
  flips to its Black Lantern side (a Villain, with its own name, text and picture) and goes into its owner's hand, not
  the Crypt. When the Black Lantern side is destroyed, it goes to the Crypt as normal. A player can read both sides
  of a double-sided card at any time.
- **"When you discard this from your hand":** three cards do something when discarded (Black Mask, Spectral Chill,
  Scarecrow); the moment should be visible.
- **Hero draft:** with an expansion, the heroes are drafted, not dealt: the base set's seven plus the expansion's
  four, face up; each player picks in turn and **the first to pick plays last**. (We built a stopgap draft screen
  without design; it should be replaced by yours.)

**The screens in scope, and only these:**

1. **Lobby (S1):** the expansion shelf: the base set plus four expansions the host can switch on or off (Blackest
   Night, Task Force X, Legion of Doom, Apokolips; only Blackest Night is playable at first, the others "coming
   soon"), and the Heroes dealt / Hero draft switch (forced to draft when an expansion is on).
2. **The hero draft:** eleven heroes, the pick order and who plays when, your pick, a hero's ability readable.
3. **Your hand (S2) with Blackest Night:** where the discard pile's count and the Threshold line live; how a player
   sees and plays a Rise card from their discard pile (and pays for it by discarding from hand); their Crypt count.
4. **Surveil (a choice, S5):** the top N cards; each goes to the discard pile or back on top, in an order the player
   sets.
5. **Choosing from Crypts (S5):** Kid Eternity and Book of the Black: pick one card from any player's Crypt, grouped
   by player.
6. **The Black Lantern flip:** the moment a fallen hero is destroyed and comes back to the hand as its Black Lantern
   side (on the owner's phone, and as others see it).
7. **The card face and reading a card (S6):** Rise, Surveil and Threshold on the card; a double-sided card's two
   faces; whether a card face shows it's from Blackest Night.
8. **Piles and player (S6):** Your cards and another player's sheet, with a Crypt tab.
9. **The end (S8):** Crypt cards counted in each player's VP.

**Real content to use** (no placeholder text):

Heroes for the draft (Blackest Night's four, beside the base set's seven):

| Hero | Ability |
| --- | --- |
| The Atom | +1 Power for each card you put into your discard pile by surveilling during your turn. |
| Hawkman | +1 Power for each card you play from your discard pile during your turn. |
| Mera | The first time you play a card during each of your turns while your discard pile has 7 or more cards, +2 Power. |
| Deadman | The first time a card you own is destroyed during each of your turns, draw a card. |

Super-Villains (all four go under Ra's al Ghul with three of the base set's):

| Super-Villain | Cost | VP | Text | First Appearance |
| --- | --- | --- | --- | --- |
| Black Hand | 9 | 5 | +2 Power. You may play a card from your discard pile. Then destroy it. | Each player puts the top three cards of their deck into their discard pile. |
| Scar | 10 | 5 | Surveil 4. +1 Power for each card you put into your discard pile this way. Threshold — +2 more Power. | Each player destroys a card in their hand. |
| Black Lantern Superman | 11 | 6 | +4 Power. Rise. | Each player discards two cards. |
| Nekron | 12 | 6 | Play up to two non-Location cards from any players' Crypts. Then return them. | Each player destroys the card with the highest cost in their hand. |

The 50 main-deck cards (46 different; ×2 marks the four with two copies):

| Card | Type | Cost | VP | Text |
| --- | --- | --- | --- | --- |
| Soul Sight | Super Power | 2 | 1 | +1 Power. Surveil 2. |
| Gentleman Ghost | Villain | 2 | 1 | +1 Power. Rise. |
| Undying Will | Super Power | 2 | 1 | Draw a card. Rise. |
| Black Lantern Ring ×2 | Equipment | 2 | 1 | +1 Power. Put the top card of your deck into your discard pile. Rise. |
| Black Mask | Villain | 2 | 1 | +1 Power. When you discard this from your hand, +2 Power. |
| Spectral Chill | Super Power | 2 | 1 | +1 Power. When you discard this from your hand, draw a card. |
| Captain Boomerang | Villain | 3 | 1 | +2 Power. Surveil 1. |
| The Shade | Villain | 3 | 1 | Draw a card, then surveil 1. |
| Resurrection Man ×2 | Hero | 3 | 1 | Draw two cards, then discard a card. |
| Indigo Staff | Equipment | 3 | 1 | Surveil 2. You may put a card from your discard pile on top of your deck. |
| Necrotic Surge | Super Power | 3 | 1 | +1 Power. Put the top three cards of your deck into your discard pile. Put one of them into your hand. |
| Jade | Hero | 3 | 1 | +1 Power. Surveil 1. Rise. |
| Jason Todd | Hero | 3 | 1 | +1 Power. Put a card from your discard pile into your hand. |
| Kid Eternity | Hero | 3 | 1 | Play a Hero from any player's Crypt. Then return it to that Crypt. |
| Green Arrow | Hero | 3 | 1 | +1 Power. Threshold — Put a card from your discard pile into your hand. |
| Saint Walker | Hero | 3 | 1 | +1 Power. Surveil 1. Threshold — Draw a card. |
| Scarecrow | Villain | 3 | 1 | +2 Power. When you discard this from your hand, each foe discards a card. |
| Grave Chill | Super Power | 3 | 1 | +2 Power. Defense: You may discard this card to avoid an Attack. If you do, surveil 2. |
| White Lantern Ring | Equipment | 3 | 1 | +1 Power. Defense: You may discard this card to avoid an Attack. If you do, put a card from your discard pile into your hand. |
| Black Power Battery ×2 | Equipment | 3 | 1 | +1 Power. You may destroy a card in your hand or discard pile. If you do, draw a card. |
| Blue Beetle (Black Lantern back) | Hero | 3 | 1 | +2 Power. **Back: Black Lantern Blue Beetle (Villain):** +2 Power. Put a card from your discard pile into your hand. |
| Elongated Man (Black Lantern back) | Hero | 3 | 1 | +1 Power. Surveil 1. **Back: Black Lantern Elongated Man (Villain):** +2 Power. Threshold — Draw a card. |
| Black Lantern Corps | Villain | 4 | 1 | +1 Power. Attack: Each foe discards a card. You may put one of the discarded cards into your discard pile. |
| Indigo-1 | Hero | 4 | 1 | Surveil 2. Then draw two cards. |
| Solomon Grundy ×2 | Villain | 4 | 1 | +2 Power. Put the top two cards of your deck into your discard pile. Rise. |
| Possession | Super Power | 4 | 1 | Play a card costing 4 or less from your discard pile. Then put it on the bottom of your deck. |
| Hector Hammond | Villain | 4 | 1 | +2 Power. Threshold — Attack: Each foe discards a card. |
| Life Drain | Super Power | 4 | 1 | +1 Power. Threshold — +3 more Power. |
| Blue Lantern Ring | Equipment | 4 | 1 | +2 Power. Threshold — Draw a card. |
| Hawk (Black Lantern back) | Hero | 4 | 1 | +2 Power. You may destroy a card in your hand. **Back: Black Lantern Hawk (Villain):** +3 Power. Attack: Each foe gains a Weakness. |
| Firestorm (Black Lantern back) | Hero | 4 | 1 | +1 Power. Put the top two cards of your deck into your discard pile. **Back: Black Lantern Firestorm (Villain):** +2 Power. You may destroy a card in your hand or discard pile. |
| Reverse-Flash | Villain | 5 | 1 | +2 Power. Surveil 3. |
| Ganthet | Hero | 5 | 1 | Surveil 3. +1 Power for each card you put into your discard pile this way. |
| Superboy | Hero | 5 | 1 | +2 Power. Surveil 2. Rise. |
| Phantom Stranger | Hero | 5 | 1 | You may play a card costing 4 or less from your discard pile. Then destroy it. Draw a card. |
| Larfleeze | Villain | 5 | 1 | +1 Power. Put up to two cards from your discard pile into your hand. |
| Book of the Black | Equipment | 5 | 1 | Play a non-Location card from any player's Crypt. Then return it to that Crypt. |
| Resurrection | Super Power | 5 | 1 | +1 Power for each card with Rise in your discard pile (up to +4). |
| Martian Manhunter (Black Lantern back) | Hero | 5 | 1 | +2 Power and draw a card. Rise. **Back: Black Lantern Martian Manhunter (Villain):** +3 Power. Attack: Each foe discards a card. |
| The Lazarus Pit | Location | 5 | 1 | Ongoing: The first time you play a card from your discard pile during each of your turns, +2 Power. |
| Coast City | Location | 5 | 1 | Ongoing: The first time you surveil during each of your turns, draw a card. |
| Cyborg Superman | Villain | 6 | 2 | +3 Power. Threshold — Draw two cards. |
| Necromancy | Super Power | 6 | 2 | +2 Power. Threshold — Play up to two cards costing 3 or less from your discard pile. Then destroy them. |
| Sector 666 | Location | 6 | 1 | Ongoing: Your Threshold needs only 5 cards in your discard pile. |
| The Spectre | Hero | 7 | 2 | +3 Power. Threshold — +2 more Power, and you may destroy a card in your hand. |
| Scythe of Nekron | Equipment | 7 | 2 | +2 Power, and +1 Power for each card in your Crypt (up to +4). |

Expansion names and one-line pitches for the lobby shelf:

| Expansion | Line | State |
| --- | --- | --- |
| Blackest Night | The dead rise. Your discard pile is a second hand. | playable |
| Task Force X | Everyone is expendable. | coming soon |
| Legion of Doom | The Hall of Doom votes. | coming soon |
| Apokolips | Darkseid's law binds everyone. | coming soon |

**Card pictures:** we make them ourselves (ComfyUI), in the base set's style (1960s four-colour comic, halftone, no
text or logos, never a real DC character's likeness or costume). A Black Lantern back is the same figure as its front,
dead and corrupted: grey skin, black and violet, a black ring's glow. If the design wants a frame or a mark that tells
the two sides apart, say so; the picture itself is ours.

**Fixed:** portrait phones at 390 × 844 and 430 × 932, growing to fill, and working at 375 × 667; no page scrolling;
clear of the notch and home indicator; the base set's Newsstand screens, card faces, colours, type and motion as built.
DC names appear as text only.

**Out of scope:** the other three expansions' rules and cards (only their names on the lobby shelf), mixing
expansions together, Justice League Dark and the Rework, tablet layouts, the card pictures themselves.

**What to send back:** draw the nine screens at 390 × 844, with a 430 × 932 frame and a 375 × 667 frame where a
screen gets tight, using the real content above and the DC design system's parts. Then a one-page spec for a developer
who already has that design system: anything new (parts, sizes, colours), each screen's layout, each state that
changes what's shown, and the motion (the Black Lantern flip, a card rising from the discard pile, a card going to the
Crypt, Threshold switching on): what moves, on what event, how long, the easing and the reduced-motion version. Where
something isn't covered here, make the call in the DC design system's spirit and list it under "Decisions I made".
