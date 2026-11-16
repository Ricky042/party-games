// /#/tutorials (Home › Development tools › Tutorials, for now): every game's Learn to play, the ones built and the
// ones still to come, each in its parts. Where each part was left is kept on this phone (tutorial/progress.ts).
import { useState } from 'react'
import { GAMES } from '../design/games'
import { clearProgress, loadProgress } from '../tutorial/progress'
import { LOTR_TUTORIAL } from '../tutorial/lotr'
import { LOTR_TUTORIAL_2 } from '../tutorial/lotr2'
import { DC_TUTORIAL } from '../tutorial/dc'
import { DC_TUTORIAL_2 } from '../tutorial/dc2'
import { LabPage, btn, small } from './LabPage'

interface Part { label: string; note: string; hash: string; game: string; steps: number }

const BUILT: Record<string, Part[]> = {
  lotr: [
    { label: 'Part one: the basics', note: 'Chapter I: the three ways to win, taking and paying for cards, units, the Quest.', hash: '#/tutorials/lotr', game: LOTR_TUTORIAL.game, steps: LOTR_TUTORIAL.steps.length },
    { label: 'Part two: chapters II and III', note: 'Chains, Alliance tokens, a Landmark, purple cards, the danger strip, and a win.', hash: '#/tutorials/lotr/2', game: LOTR_TUTORIAL_2.game, steps: LOTR_TUTORIAL_2.steps.length },
  ],
  dc: [
    { label: 'Part one: the basics', note: 'The base set’s turn, buying, blocking an attack; then what Justice League Dark changes.', hash: '#/tutorials/dc', game: DC_TUTORIAL.game, steps: DC_TUTORIAL.steps.length },
    { label: 'Part two: going further', note: 'Locations, destroying, Super-Villains and First Appearances, the end and the count; then Ongoing, Seals, Revert, Weaknesses and Nemeses.', hash: '#/tutorials/dc/2', game: DC_TUTORIAL_2.game, steps: DC_TUTORIAL_2.steps.length },
  ],
}

function status(game: string, steps: number): { label: string; started: boolean } {
  const p = loadProgress(game)
  if (!p) return { label: `${steps} steps. Nothing is saved to a room.`, started: false }
  if (p.done) return { label: 'Done. Open it to go through it again.', started: true }
  return { label: `Left at step ${p.step + 1} of ${steps}. Open it to carry on.`, started: true }
}

export default function Tutorials() {
  const [, redraw] = useState(0)
  // the built ones first
  const games = GAMES.filter(g => !g.comingSoon && !g.hidden).sort((a, b) => Number(!BUILT[a.id]) - Number(!BUILT[b.id]))
  return (
    <LabPage title="Tutorials">
      <p style={{ ...small, margin: '0 0 12px' }}>Learn a game on its real screens, against a pretend opponent.</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {games.map(g => {
          const parts = BUILT[g.id]
          if (!parts) {
            return (
              <div key={g.id} style={{ ...btn, padding: 12, display: 'flex', flexDirection: 'column', gap: 4, opacity: 0.5, cursor: 'default' }}>
                <span style={{ fontSize: 15 }}>{g.name}</span>
                <span style={{ ...small, fontWeight: 500 }}>Not built yet.</span>
              </div>
            )
          }
          return (
            <div key={g.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <strong style={{ fontSize: 16 }}>{g.name}</strong>
              {parts.map(part => {
                const s = status(part.game, part.steps)
                return (
                  <div key={part.hash} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <button onClick={() => { window.location.hash = part.hash }} style={{ ...btn, padding: 12, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <span style={{ fontSize: 15 }}>{part.label}</span>
                      <span style={{ ...small, fontWeight: 500 }}>{part.note} {s.label}</span>
                    </button>
                    {s.started && (
                      <button style={{ ...btn, alignSelf: 'flex-start' }} onClick={() => { clearProgress(part.game); redraw(n => n + 1) }}>Start it over</button>
                    )}
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
    </LabPage>
  )
}
