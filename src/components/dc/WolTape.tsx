// War of Light: the host's phone keeps a tape of a game against the Champion (utils/dc/ml/tape.ts: card and hero ids
// and numbers, nothing about who played) and adds it to `wolTapes` once the game ends, for the trainer to learn from
// (docs/ml.md "Learning from the user's games"). It draws nothing, never touches the room, and fails without a word:
// until the database rule is deployed the write is simply refused. Mounted beside the DC screens (App.tsx), as it has
// to see both the game and its end; the labs and tutorials draw those screens themselves, so they never record.
import { useEffect, useRef } from 'react'
import { ref, push, serverTimestamp } from 'firebase/database'
import { db } from '../../firebase'
import type { useGame } from '../../hooks/useGame'
import { TapeRecorder, tapeWorthy } from '../../utils/dc/ml/tape'
import type { WolTape } from '../../utils/dc/ml/tape'
import { championName } from '../../utils/dc/ml/weights'

type GameHook = ReturnType<typeof useGame>

/** The database rule's limit (database.rules.json). */
const MAX_TAPE = 20_000

/** Fire and forget: once, and never a throw or a rejection left over. */
function send(tape: WolTape) {
  const t = JSON.stringify(tape)
  if (t.length > MAX_TAPE) return
  void push(ref(db, 'wolTapes'), { v: 1, at: serverTimestamp(), t }).catch(() => {})
}

export function WolTapeRecorder({ game }: { game: GameHook }) {
  const { dcGameState: gs, dcAmHost, isSoloMode } = game
  const rec = useRef<{ room: string; tape: TapeRecorder } | null>(null)
  useEffect(() => {
    try {
      if (!gs || gs.phase === 'lobby') { rec.current = null; return }
      // solo test mode is one phone playing every seat: not a game against anyone
      if (!dcAmHost || isSoloMode || !tapeWorthy(gs)) return
      if (rec.current && (rec.current.room !== gs.roomCode || rec.current.tape.stale(gs))) rec.current = null
      if (gs.phase === 'playing') {
        rec.current ??= { room: gs.roomCode, tape: new TapeRecorder() }
        rec.current.tape.feed(gs)
      } else if (rec.current) {
        // only a game this phone saw being played, so one reopened at its end isn't sent again
        const tape = rec.current.tape.finish(gs, { build: __BUILD_HASH__, champ: championName() })
        if (!tape) return
        rec.current = null
        send(tape)
      }
    } catch { /* a tape is never worth breaking a game for */ }
  }, [gs, dcAmHost, isSoloMode])
  return null
}
