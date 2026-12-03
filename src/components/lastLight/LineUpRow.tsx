// The Line-Up: five cards to buy with Power, shared by the whole team. A card someone has claimed this round says whose
// it is; the two oldest say they're on their way out at the end of the round.
import type { LlState } from '../../types/lastLight'
import { CardFace } from '../dc/CardFace'
import { faceOf } from '../dc/view'
import { claimed, nextOut } from '../../utils/lastLight/llLogic'
import { viewW } from '../../design/simulate'
import { F, LL, seatLight } from './llLook'

export const lineUpScale = () => Math.min(1.12, (Math.min(viewW(), 480) - 20 - 4 * 6) / 5 / 70)

export function LineUpRow({ st, onRead }: { st: LlState; onRead: (inst: string) => void }) {
  const s = lineUpScale()
  const taken = claimed(st)
  const out = new Set(st.phase === 'play' ? nextOut(st) : [])
  return (
    <div role="list" aria-label="The Line-Up" style={{ flex: 'none', display: 'flex', justifyContent: 'center', gap: 6, padding: '0 10px' }}>
      {st.lineUp.map(inst => {
        const by = taken.get(inst)
        const who = by ? st.players[by] : undefined
        return (
          <div role="listitem" key={inst} style={{ position: 'relative', width: 70 * s, height: 104 * s + 16, flex: 'none' }}>
            <div style={{ height: 14, marginBottom: 2, textAlign: 'center', fontFamily: F.num, fontWeight: 700, fontSize: 10, letterSpacing: '.08em', whiteSpace: 'nowrap', overflow: 'hidden',
              color: who ? seatLight(who.seatIndex) : out.has(inst) ? '#ffb3bb' : 'transparent' }}>
              {who ? who.name : out.has(inst) ? 'Leaving' : '·'}
            </div>
            <div style={{ width: 70, height: 104, transform: `scale(${s})`, transformOrigin: '0 0', opacity: who ? 0.45 : 1 }}>
              <CardFace card={faceOf(inst)} variant="mini" onPress={() => onRead(inst)} />
            </div>
          </div>
        )
      })}
      {st.lineUp.length === 0 && <div style={{ height: 104 * s + 16, display: 'flex', alignItems: 'center', color: LL.dim, fontSize: 13 }}>The Line-Up is empty.</div>}
    </div>
  )
}
