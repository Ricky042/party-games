// How War of Light plays, as one short string: the caretaker (ml/wolml/caretaker.py, docs/ml.md "The caretaker") bundles
// this file at the run's commit and at origin/main and runs both. It plays seeded games with the random bot and hashes
// what each seat may do and what the net is shown, so a change to another DC set, to card wording or to the app gives
// the same string, and a change to War of Light's rules, cards or the net's inputs gives another: a net's games are
// then no longer the same game, and a new run starts. A rule these games never reach passes unseen, and the run simply
// carries on training on the new code.
import { createHash } from 'node:crypto'
import { runGame } from '../runGame'
import { legalMoves } from '../../../utils/dc/bots/moves'
import { RANDOM } from '../../../utils/dc/bots/random'
import { viewOf } from '../../../utils/dc/bots/view'
import { decision } from '../../../utils/dc/ml/encode'
import { publicOf } from '../../../utils/dc/ml/netBot'

export function fingerprint(games = 80): string {
  const h = createHash('sha256')
  const bytes = (a: ArrayBufferView) => h.update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength))
  for (let g = 0; g < games; g++) {
    let k = 0
    runGame({
      set: 'wol', players: 2 + (g % 4), seed: 29, game: g, bots: RANDOM, roundTripEvery: 0, keepLog: false, moveCap: 800,
      onState: st => {
        if (k++ % 5 !== 0 || st.phase !== 'playing') return
        for (const pid of st.seatOrder) {
          h.update(JSON.stringify(legalMoves(st, pid)))
          const d = decision(viewOf(st, pid, 'wol'), publicOf(st, pid), { kind: 'move' }, [])
          bytes(d.glob)
          bytes(d.zones)
          bytes(d.cards)
        }
      },
    })
  }
  return h.digest('hex').slice(0, 16)
}

if (process.argv.includes('--fingerprint')) process.stdout.write(fingerprint())
