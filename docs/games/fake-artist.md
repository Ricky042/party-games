# A Fake Artist Goes to New York

Logic: `src/utils/faGameLogic.ts`. Decision: #66.

## Flow

```
FA lobby → host picks category/word
startFAGame() → phase: 'wordReveal'
  → fakeArtistId set randomly
  → drawOrder shuffled
  → Each player sees their word (fake artist sees "???")

host clicks "Start Drawing!"
startFADrawing() → phase: 'drawing'
  → drawStep: 0, drawTimerEndsAt set

Players draw in turn (SVG path, per-player color)
submitFAStroke() → drawStep++
  → When drawStep >= drawTotalSteps → phase: 'reveal'

Fake artist sees drawing + has guessTimerEndsAt (30s) to guess the word
skipToFAVoting() → phase: 'voting'
submitFAVote() → votes accumulate
  → When all voted → host triggers reveal → phase: 'ended'
```


## Since that diagram (#66)

- **Everyone types during the guess**, not only the Fake Artist: `guessSubmitted` records who is done (`submitFAGuess`, `submitFADecoy`; a decoy's text is never saved). Neither call moves the phase. `resolveFAGuessPhase` runs once everyone has typed or the 30 s runs out, so the guess is never revealed by timing, and both boxes look the same.
- **Voting always runs its full 30 s**, votes can be changed, and the host can lock early (`endFAVoting`).
- A full-screen "Your turn" with a vibration when it's your turn to draw.
- No solo test mode.

Tutorial: `#/tutorials/fakeArtist` (Learn to play, `docs/tutorials.md`, #567).
