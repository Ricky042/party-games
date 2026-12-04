// The end: the ranking by VP (ties: the biggest order delivered, then the essence kept). Each row is one compact line
// (rank, name, kept, VP) over a summary of the orders delivered; tap a row to open its order chips. The host's Play again
// or Close the room sit below.
import { useState } from 'react'
import { crCard } from '../../data/crucible'
import type { CrState } from '../../types/crucible'
import { winners } from '../../utils/crucible/crucibleLogic'
import { essTotal, vpOf } from '../../utils/crucible/ops'
import { viewH } from '../../design/simulate'
import { CR, F, safeBottom, safeTop } from './crLook'
import { Seal } from './CardFace'
import { Alembic, Btn, Label } from './ui'

export function Over({ st, me, canAgain, onAgain, onLeave, leaveLabel, onRead }: {
  st: CrState; me: string; canAgain: boolean; onAgain: () => void; onLeave: () => void; leaveLabel: string; onRead: (id: string) => void
}) {
  const won = winners(st)
  const order = st.ranking.length ? st.ranking : st.seatOrder
  const [open, setOpen] = useState<string | null>(null)
  const short = viewH() < 720
  const title = won.length > 1 ? `${won.map(id => (id === me ? 'You' : st.players[id]?.name)).join(' and ')} share the win`
    : won[0] === me ? 'You win' : `${st.players[won[0]]?.name ?? 'Someone'} wins`
  return (
    <>
      <div style={{ position: 'relative', flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: `calc(${safeTop} + ${short ? 10 : 18}px) 16px ${short ? 6 : 10}px` }}>
        <Alembic size={short ? 40 : 56} />
        <Label style={{ marginTop: short ? 6 : 10 }}>The last order is in</Label>
        <h1 style={{ margin: '6px 0 0', fontFamily: F.disp, fontWeight: 400, fontSize: short ? 28 : 'clamp(30px, 9vw, 40px)', lineHeight: 1.05, textAlign: 'center' }}>{title}</h1>
      </div>
      <div className="cr-scroll" role="list" aria-label="The ranking" style={{
        position: 'relative', flex: 1, minHeight: 0, padding: '6px 14px 18px', display: 'flex', flexDirection: 'column', gap: 6,
        WebkitMaskImage: 'linear-gradient(180deg, transparent 0, #000 8px, #000 calc(100% - 18px), transparent 100%)',
        maskImage: 'linear-gradient(180deg, transparent 0, #000 8px, #000 calc(100% - 18px), transparent 100%)',
      }}>
        {order.map((id, i) => {
          const p = st.players[id]
          if (!p) return null
          const first = won.includes(id)
          const expanded = open === id
          const top = [...p.delivered].sort((a, b) => b.vp - a.vp)[0]
          return (
            <div role="listitem" key={id} style={{
              flex: 'none', borderRadius: 14,
              background: first ? 'linear-gradient(180deg, rgba(201,130,78,.28), rgba(26,30,54,.86))' : 'rgba(26,30,54,.8)',
              boxShadow: first ? `inset 0 0 0 1.5px ${CR.copper}, 0 0 20px rgba(201,130,78,.25)` : `inset 0 0 0 1px ${CR.edge}`,
            }}>
              <button type="button" onClick={() => setOpen(expanded ? null : id)} aria-expanded={expanded}
                aria-label={`${p.name}: ${vpOf(p)} VP, ${p.delivered.length} orders. ${expanded ? 'Hide' : 'Show'} the orders`}
                style={{ width: '100%', minHeight: 52, padding: '7px 12px', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%' }}>
                  <span style={{ flex: 'none', width: 20, fontFamily: F.num, fontWeight: 800, fontSize: 19, color: first ? CR.brass : CR.dim }}>{i + 1}</span>
                  <span style={{ flex: 1, minWidth: 0, fontSize: 16, fontWeight: id === me ? 800 : 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{id === me ? `${p.name} (you)` : p.name}</span>
                  <span style={{ flex: 'none', fontSize: 11.5, color: CR.dim }}>{essTotal(p.pool)} kept</span>
                  <span style={{ flex: 'none', fontFamily: F.num, fontWeight: 800, fontSize: 24, lineHeight: 1, color: CR.brass }}>{vpOf(p)}</span>
                  <span style={{ flex: 'none', fontSize: 11, fontWeight: 800, letterSpacing: '.12em', color: CR.dim }}>VP</span>
                </span>
                <span style={{ paddingLeft: 30, fontSize: 12.5, color: CR.dim, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', width: '100%' }}>
                  {p.delivered.length === 0 ? 'No orders delivered.'
                    : <>{p.delivered.length} order{p.delivered.length === 1 ? '' : 's'} · best <span style={{ color: CR.ink }}>{crCard(top.id).name}</span> ({top.vp}) {expanded ? '▴' : '▾'}</>}
                </span>
              </button>
              {expanded && p.delivered.length > 0 && (
                <div className="cr-fade-in" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: '0 12px 10px 42px' }}>
                  {p.delivered.map(d => (
                    <button type="button" key={d.id} onClick={() => onRead(d.id)} aria-label={`${crCard(d.id).name}: ${d.vp} VP`}
                      style={{ flex: 'none', maxWidth: '100%', minHeight: 36, display: 'flex', alignItems: 'center', gap: 6, padding: '4px 10px 4px 5px', borderRadius: 18, background: 'linear-gradient(170deg, #f4e9d2, #e1cda4)', color: '#2b2233' }}>
                      <Seal vp={d.vp} size={26} />
                      <span style={{ fontFamily: F.disp, fontSize: 13.5, lineHeight: 1.1, textAlign: 'left' }}>{crCard(d.id).name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div style={{ position: 'relative', flex: 'none', display: 'flex', gap: 8, padding: `8px 14px calc(${safeBottom} + 12px)` }}>
        <Btn danger={!canAgain} onPress={onLeave} style={{ flex: canAgain ? 'none' : 1 }}>{leaveLabel}</Btn>
        {canAgain && <Btn lit onPress={onAgain} style={{ flex: 1, minHeight: 52, fontSize: 16 }}>Play again</Btn>}
      </div>
    </>
  )
}
