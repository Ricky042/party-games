# Brief for Claude Design: profile, stats, history, recap, and the error / loading / reconnect states

Written 2026-11-12 with the `ask-design` skill. **To send:** paste `docs/design-context.md` first, then the block below.

**Attach** (screenshots at 430 × 932): Home, More games, Home's Join view with the place card and Open rooms pill, the Clocktower stats sheet, and each end screen (Clocktower WinScreen, Harmonies, 7 Wonders Duel, DC, Skull, Fake Artist, What On Earth, Spyfall round result, Two Rooms). Also `design_handoff_party_games/final_A/open-rooms/SPEC.md` and `src/design/components/States.tsx`.

Notes for whoever sends it: the brief template's 375 × 812 is out of date; the block uses the three sizes in CLAUDE.md. Questions 13 and 15 carry app facts the data layer depends on (Two Rooms has no winner in state; a failed save must never block an end screen).

```
I'm designing a new set of screens for the app described above: the player's profile, their stats, their
game history, a shared end-of-game recap, and the app's error, loading and reconnect states. This follows
the Open rooms handoff (design_handoff_party_games/final_A/open-rooms/) and the shared parts in
final_A/spec/. Stage 0: questions first, no drawing yet.

What it's for: every phone now has a silent, permanent identity (no login, no sign-up screen, ever). At
the end of every game the app saves a record for each player. A player should be able to see who they are
in the app, how they've done, and what they've played, in a glance, between games, not during one.

What exists today (attached screenshots):
- The only stats are Clocktower's: a sheet on Home under Development tools, with rows "label, N games,
  64% won" and a thin bar, headings Teams, Good's wins by script, Good's wins by table size, Characters,
  Players. A rate shows only after 5 games; before that the row says "too few". Empty: "No games yet.
  Stats start with the next game you finish (solo test games don't count)."
- Every game has its own end screen, each different. There is no shared recap.
- Loading is the plain text "Loading…". An error is the existing ErrorState: "Something broke", Reload.
  The stats error reads "Couldn't load the stats. Check your connection and try again."
- When a phone drops, its token dims to 0.45 on the other phones and it reconnects silently; nothing tells
  the player it happened. After the host has been away 2 minutes a bar offers "Take over as host".
- The player's name (1 to 20 letters, numbers, spaces, hyphens, apostrophes, periods) is typed on Home and
  remembered. There is no avatar: a player is a wooden token with initials, coloured per game.

What a saved game holds, for all games: the game (Clocktower, A Fake Artist Goes to New York, Skull, What
On Earth, Spyfall, Two Rooms and a Boom, Harmonies, 7 Wonders Duel, DC Deck-Building Game, DC Origins,
The Rework, Duel for Middle-earth), its variant where there is one (Trouble Brewing, Bad Moon Rising,
Prey; Justice League Dark, Blackest Night, War of Light; free-for-all or teams), when it ended, how many
played, whether you won, lost, drew or it had no winner, how it ended (for example "military", "science",
"spy caught"), and for each player their name, whether they won, and where the game has them a score, a
role (Washerwoman, Fake Artist, Spy, a DC hero) and a side (good, evil, blue, red).

Questions, one decision each:

1. The way in. Home is the tabletop scene: five boxes on the stack, two beside it, the place card with the
   Open rooms pill, More games, Development tools. Profile and stats cannot be a box on the stack or beside
   it. Where is the entry point on Home, and what does it show before it's tapped (the name, a token, a
   number)?
2. Is profile, stats and history one place with parts, or separate places? Is it a full screen or the
   existing slide-up sheet?
3. Which lamp is it under? It belongs to no game. Does it take Home's look, or a hue of its own?
4. Profile: what is on it beyond the name? Does the player get a token or picture of their own, and if so
   what can they choose? Today there is none.
5. Changing the name: on the profile, on Home where it is typed today, or both? What does a refused name
   look like (the rule above; in a room, "That name is already taken in this room.")?
6. Settings on the profile: a sound mute and haptics are coming (neither exists yet). Do they sit here, and
   as what control (the existing Segmented, Stepper, SelectRow, or a new switch)?
7. Stats across games: what is the top-level view when someone has played five different games? Per game,
   which numbers lead: games played, wins, win rate, best score, most-played role? Games with scores
   (Harmonies, 7 Wonders Duel, DC, What On Earth) and games with sides (Clocktower, Spyfall, Fake Artist)
   differ: one layout or two?
8. Clocktower's stats as they are today (teams, scripts, table sizes, characters, players): keep them as a
   deeper view under the new stats, and restyled how? They will now count only the games you played in.
9. Small numbers: today a rate is hidden until 5 games ("too few"). Keep that rule, and how is it shown?
10. History: what does one past game look like in a list (game, variant, date, result, who played), how far
    back does the list go before it pages, and does a row open into a detail view? What is in that detail?
11. Empty states for a new player: no games yet, on profile, stats and history. Wording today is above.
12. The end-of-game recap: is it one shared part added to every game's existing end screen, or a new screen
    after it? It must fit Clocktower (two sides, up to 15 players, roles), a two-player duel (how it was
    won, two scores), and a scored table of up to six. What does it show about you (this game, and your
    running record), and what are its buttons? Today the ends offer play again, back to the lobby, leave.
13. Two Rooms and a Boom ends without the app knowing who won (the table decides out loud), and Spyfall is
    played in rounds with a running score rather than to an end. How does the recap treat each: ask the
    host who won, or record it as played?
14. Loading: one loading look for these screens and for a game's screens while they download (today a blank
    moment or "Loading…"). The app's launch already has a loading screen with a progress bar: reuse it, or
    something lighter in place?
15. Errors: is the existing ErrorState ("Something broke", Reload) the one look for every failure, or do
    "couldn't load your stats", "couldn't save this game" and "no connection" each need their own? Where
    does a failed save show, given it must never get in the way of the end screen?
16. Reconnect, on your own phone: what do you see while your connection is down mid-game, and when it
    comes back (a "Reconnected" toast has been wanted)? Is it the existing Toast, a bar like "Take over as
    host", or a change to the top strip? It must not cover the action tray.
17. Motion: anything that moves on these screens (a number counting up at the recap, a new row in history),
    with its reduced-motion version.

Fixed: portrait phones at 430 x 932, 390 x 844 and 375 x 667; every screen fills the phone, growing with
it rather than sitting at a fixed width; no page scrolling on a play screen (lists scroll in their own
frame); clear of the notch and home indicator; the app's type, colours and rules as described above
(yellow is you, one primary button per screen, sentence case, colour never the only signal).

Reuse, don't redraw: screen frame, top strip, action tray, slide-up sheet, player token, role medallion,
tally, toast, EmptyState and ErrorState, the place card and Open rooms pill on Home, the lobby settings
controls (Segmented, Stepper, SelectRow), the launch loading screen, the "Take over as host" bar.

Out of scope: signing in with an account, friends, leaderboards, notifications, sound itself, tablet or
landscape layouts, any change to how a game plays or to the Home stack's seven boxes.

Before drawing anything, list the questions you need answered. Don't guess: wait for my answers.
```
