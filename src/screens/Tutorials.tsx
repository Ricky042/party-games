// /#/tutorials (Home › Development tools › Tutorials, for now): every game's Learn to play, the ones built and the
// ones still to come. Where each was left is kept on this phone (tutorial/progress.ts).
import { useState } from 'react'
import { GAMES } from '../design/games'
import { clearProgress, loadProgress } from '../tutorial/progress'
import { LOTR_TUTORIAL } from '../tutorial/lotr'
import { LabPage, btn, small } from './LabPage'

const BUILT: Record<string, { hash: string; steps: number }> = {
  lotr: { hash: '#/tutorials/lotr', steps: LOTR_TUTORIAL.steps.length },
}

function status(game: string, steps: number): { label: string; started: boolean } {
  const p = loadProgress(game)
  if (!p) return { label: `${steps} steps, about five minutes. Nothing is saved to a room.`, started: false }
  if (p.done) return { label: 'Done. Open it to go through it again.', started: true }
  return { label: `Left at step ${p.step + 1} of ${steps}. Open it to carry on.`, started: true }
}

export default function Tutorials() {
  const [, redraw] = useState(0)
  // the built ones first
  const games = GAMES.filter(g => !g.comingSoon).sort((a, b) => Number(!BUILT[a.id]) - Number(!BUILT[b.id]))
  return (
    <LabPage title="Tutorials">
      <p style={{ ...small, margin: '0 0 12px' }}>Learn a game on its real screens, against a pretend opponent.</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {games.map(g => {
          const b = BUILT[g.id]
          if (!b) {
            return (
              <div key={g.id} style={{ ...btn, padding: 12, display: 'flex', flexDirection: 'column', gap: 4, opacity: 0.5, cursor: 'default' }}>
                <span style={{ fontSize: 15 }}>{g.name}</span>
                <span style={{ ...small, fontWeight: 500 }}>Not built yet.</span>
              </div>
            )
          }
          const s = status(g.id, b.steps)
          return (
            <div key={g.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <button onClick={() => { window.location.hash = b.hash }} style={{ ...btn, padding: 12, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={{ fontSize: 15 }}>{g.name}</span>
                <span style={{ ...small, fontWeight: 500 }}>{s.label}</span>
              </button>
              {s.started && (
                <button style={{ ...btn, alignSelf: 'flex-start' }} onClick={() => { clearProgress(g.id); redraw(n => n + 1) }}>Start it over</button>
              )}
            </div>
          )
        })}
      </div>
    </LabPage>
  )
}
