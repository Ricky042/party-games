// The team: a token for each player in their own light, a crown once their commander is called, the Power they've made
// this round, and a tick once they've ended the round.
import type { LlState } from '../../types/lastLight'
import { seated } from '../../utils/lastLight/bonds'
import { F, LL, seatLight } from './llLook'

export function TeamRow({ st, me }: { st: LlState; me: string }) {
  const ps = seated(st)
  return (
    <div role="list" aria-label="The team" style={{ height: 40, flex: 'none', display: 'flex', alignItems: 'center', gap: 6, padding: '0 10px' }}>
      {ps.map(p => {
        const light = seatLight(p.seatIndex)
        const waiting = st.phase === 'play' ? !p.done : st.phase === 'react' ? !p.react : st.phase === 'respite' ? !p.respiteDone : false
        return (
          <div role="listitem" key={p.id} aria-label={`${p.name}${p.id === me ? ' (you)' : ''}: ${p.tally.power} Power this round${waiting ? '' : ', done'}`}
            style={{ flex: '1 1 0', minWidth: 0, height: 32, display: 'flex', alignItems: 'center', gap: 6, padding: '0 8px 0 3px', borderRadius: 16,
              background: p.id === me ? 'rgba(243,235,255,.10)' : 'rgba(243,235,255,.04)', boxShadow: `inset 0 0 0 1px ${p.id === me ? light + '88' : 'rgba(243,235,255,.10)'}` }}>
            <span style={{ position: 'relative', width: 26, height: 26, flex: 'none', borderRadius: 13, background: light, color: '#1a1029', display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontFamily: F.num, fontWeight: 700, fontSize: 13, boxShadow: `0 0 10px ${light}66` }}>
              {p.name.slice(0, 1).toUpperCase()}
              {p.cmdCalled && (
                <svg width="14" height="9" viewBox="0 0 14 9" aria-hidden style={{ position: 'absolute', top: -7, left: 6 }}>
                  <path d="M1 8l1-6 3 3 2-4 2 4 3-3 1 6z" fill={LL.flame} stroke="#1a1029" strokeWidth=".8" />
                </svg>
              )}
            </span>
            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13, fontWeight: 600, color: LL.ink }}>{p.name}</span>
            <span style={{ flex: 'none', fontFamily: F.num, fontWeight: 700, fontSize: 13, color: light }}>{p.tally.power}</span>
            {!waiting && <span aria-hidden style={{ flex: 'none', color: LL.good, fontSize: 13, fontWeight: 700 }}>✓</span>}
          </div>
        )
      })}
    </div>
  )
}
