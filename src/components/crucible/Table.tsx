// The table's shared parts: the seats (VP, what each Crucible kept, whose turn, who is still picking) and the order board
// (the public orders, with your private ones in your own tray beside them).
import { useState } from 'react'
import type { CrCommission } from '../../data/crucible'
import { crCard, ESSES } from '../../data/crucible'
import type { CrPlayer, CrState } from '../../types/crucible'
import { orderVp } from '../../utils/crucible/crucibleLogic'
import { canDeliver, seated, vpOf } from '../../utils/crucible/ops'
import { AWAY_OPACITY, useIsAway } from '../../design/roomCodeContext'
import { viewW } from '../../design/simulate'
import { CR, F, seatGlint } from './crLook'
import { OrderTag } from './CardFace'
import { Drop, Label } from './ui'

/** The seats along the top: `mode` says what the line under each name shows. */
export function Seats({ st, me, mode }: { st: CrState; me: string; mode: 'draft' | 'brew' }) {
  const isAway = useIsAway()
  const ps = seated(st)
  // narrow seats show picking / picked as a mark, not words
  const narrow = (Math.min(viewW(), 560) - 20) / Math.max(1, ps.length) < 100
  return (
    <div role="list" aria-label="The alchemists" style={{ display: 'flex', gap: 6, padding: '0 10px' }}>
      {ps.map((p, i) => {
        const active = mode === 'brew' && st.turn?.pid === p.id
        const picking = mode === 'draft' && !p.pick.length && (st.packs[p.id]?.length ?? 0) > 0
        const glint = seatGlint(i)
        const away = isAway(p.id)
        return (
          <div role="listitem" key={p.id} aria-current={active || undefined}
            style={{
              position: 'relative', flex: '1 1 0', minWidth: 0, borderRadius: 12, padding: '5px 6px 5px 9px', overflow: 'hidden', opacity: away ? AWAY_OPACITY : 1,
              background: active ? 'linear-gradient(180deg, rgba(201,130,78,.32), rgba(26,30,54,.85))' : 'rgba(26,30,54,.7)',
              boxShadow: active ? `inset 0 0 0 1.5px ${CR.copper}, 0 0 14px rgba(201,130,78,.35)` : `inset 0 0 0 1px ${p.id === me ? CR.brassEdge : CR.edge}`,
            }}>
            <span aria-hidden style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, background: glint, boxShadow: `0 0 6px ${glint}` }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 3, minWidth: 0 }}>
              {active && <svg className="cr-flicker" width="9" height="11" viewBox="0 0 10 12" aria-hidden style={{ flex: 'none' }}><path d="M5 0c3 3 4.6 5 4.6 7.2A4.6 4.6 0 0 1 .4 7.2C.4 5 2 3 5 0z" fill="#ffb25a" /></svg>}
              <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, fontWeight: p.id === me ? 800 : 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', letterSpacing: '-.01em' }}>
                {p.id === me ? 'You' : p.name}
              </span>
            </div>
            <div style={{ marginTop: 3, height: 16, display: 'flex', alignItems: 'center', gap: 2, overflow: 'hidden' }}>
              {mode === 'draft'
                ? (narrow
                  ? <span style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center' }} aria-label={picking ? 'picking' : 'picked'}>
                    {picking
                      ? <span className="cr-flicker" style={{ width: 8, height: 8, borderRadius: 4, background: CR.accent, boxShadow: `0 0 6px ${CR.accent}` }} />
                      : <span style={{ fontSize: 13, fontWeight: 800, lineHeight: 1, color: CR.good }}>✓</span>}
                  </span>
                  : <span style={{ flex: 1, minWidth: 0, fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', color: picking ? CR.accent : CR.dim }}>{picking ? (p.bot ? 'choosing…' : 'picking…') : '✓ picked'}</span>)
                : <span style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 2, overflow: 'hidden' }}><KeptDrops p={p} /></span>}
              <span style={{ flex: 'none', fontFamily: F.num, fontWeight: 800, fontSize: 16, lineHeight: 1, color: CR.brass }} aria-label={`${vpOf(p)} VP`}>{vpOf(p)}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function KeptDrops({ p }: { p: CrPlayer }) {
  const kinds = ESSES.filter(e => p.pool[e] > 0)
  if (!kinds.length) return <span style={{ fontSize: 11, color: CR.dim }}>empty{p.sour ? ` · Sour ${p.sour}` : ''}</span>
  return (
    <>
      {kinds.map(e => <Drop key={e} e={e} size={12} n={p.pool[e]} />)}
      {p.sour > 0 && <span style={{ marginLeft: 2, fontSize: 11, fontWeight: 800, color: CR.danger }}>S{p.sour}</span>}
    </>
  )
}

/** The order board: public orders (the ones you could deliver now glow), and your private orders in your own tray.
 *  Collapsible: folded, it is one line of seals. */
export function Board({ st, me, privateOrders, onOrder, startOpen = true, canAct }: {
  st: CrState; me: CrPlayer; privateOrders: boolean; onOrder: (id: string) => void; startOpen?: boolean; canAct: boolean
}) {
  const [open, setOpen] = useState(startOpen)
  const mine = privateOrders ? me.reserve.filter(id => crCard(id).kind === 'commission') : []
  // three tags across the strip inside its 16 px margins (the fade sits in the margins)
  const tagW = Math.max(108, Math.min(150, Math.floor((Math.min(viewW(), 560) - 32 - 16) / 3)))
  const glowFor = (id: string) => (canAct && !st.turn?.delivered && canDeliver(st, me, crCard(id) as CrCommission) ? 'rgba(255,214,140,.85)' : undefined)
  return (
    <section aria-label="Orders" style={{ flex: 'none' }}>
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
        style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '0 14px', minHeight: 40 }}>
        <Label>Orders · {st.board.length}</Label>
        {!open && (() => {
          const can = [...st.board.map(b => b.id), ...mine].filter(id => glowFor(id)).length
          return <span style={{ fontSize: 12.5, fontWeight: 600, color: can ? '#ffd68c' : CR.dim, whiteSpace: 'nowrap' }}>{can ? `${can} you can deliver ›` : 'show ›'}</span>
        })()}
        <span style={{ flex: 1 }} />
        {mine.length > 0 && !open && <Label style={{ color: CR.copper }}>Yours · {mine.length}</Label>}
        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform 160ms' }}>
          <path d="M6 9l6 6 6-6" fill="none" stroke={CR.dim} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div className="cr-hscroll" style={{ display: 'flex', gap: 8, padding: '4px 16px 8px', alignItems: 'center' }}>
          {st.board.map(b => <OrderTag key={b.id} id={b.id} width={tagW} vpNow={orderVp(st, b.id)} glow={glowFor(b.id)} onPress={() => onOrder(b.id)} />)}
          {st.board.length === 0 && <span style={{ fontSize: 13, color: CR.dim, padding: '20px 4px' }}>No public orders left this Age.</span>}
          {mine.length > 0 && (
            <div style={{ flex: 'none', display: 'flex', gap: 8, alignItems: 'center', padding: '6px 8px', marginLeft: 2, borderRadius: 12, background: 'rgba(201,130,78,.12)', boxShadow: `inset 0 0 0 1px rgba(201,130,78,.45)` }}>
              <span style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', fontSize: 11, fontWeight: 800, letterSpacing: '.16em', textTransform: 'uppercase', color: CR.copper }}>Yours</span>
              {mine.map(id => <OrderTag key={id} id={id} width={tagW} mine glow={glowFor(id)} onPress={() => onOrder(id)} />)}
            </div>
          )}
          <span aria-hidden style={{ flex: 'none', width: 8, height: 1 }} />
        </div>
      )}
    </section>
  )
}
