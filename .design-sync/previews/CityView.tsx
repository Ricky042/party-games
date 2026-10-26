import type { CSSProperties } from 'react'
import { CityView, DuelScene, duel } from 'party-games-ds'

// A city in full, as DuelGameScreen's camera shows it: built cards by colour, Wonders, progress tokens, the count.
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties
const st = duel.situation('ageIII')
const me = duel.you

function City({ pid }: { pid: string }) {
  const p = st.players[pid]
  const sum = duel.citySummary(st, pid, me)
  const score = duel.scoreFor(st, pid)
  return (
    <div style={phone}><DuelScene>
      <CityView city={sum} side={pid === me ? 'you' : 'them'} cards={p.city.map(id => duel.cards[id]).filter(Boolean)}
        progress={p.progress.map(id => duel.progress[id]).filter(Boolean)}
        wonders={p.wonders.filter(w => duel.wonders[w.wonderId]).map(w => ({
          wonder: duel.wonders[w.wonderId], state: (w.builtWith ? 'built' : w.out ? 'out' : 'open') as 'built' | 'out' | 'open',
          cost: !w.builtWith && !w.out && pid === me ? duel.costViewOf(st, pid, duel.wonderPrice(st, pid, w.wonderId)) : null,
        }))}
        points={[['Points', score.total], ['Blue', score.blue], ['Shields', sum.shields], ['Coins', p.coins]]} />
    </DuelScene></div>
  )
}
export const YourCity = () => <City pid={me} />
export const TheirCity = () => <City pid={duel.them} />
