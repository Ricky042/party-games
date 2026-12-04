// The frame every Crucible phase shares: the top bar (the menu, what is happening, a figure on the right), a card read
// in full, and the menu (the log, the rules in brief, leaving).
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { CrState } from '../../types/crucible'
import { CR, F, safeTop } from './crLook'
import { FullCard } from './CardFace'
import { Btn, Label, Sheet } from './ui'

export function TopBar({ onMenu, title, sub, right }: { onMenu: () => void; title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div style={{ position: 'relative', flex: 'none', display: 'flex', alignItems: 'center', gap: 10, padding: `calc(${safeTop} + 6px) 12px 6px` }}>
      <button type="button" className="cr-press" onClick={onMenu} aria-label="Menu: the log, the rules, leave"
        style={{ flex: 'none', width: 40, height: 40, borderRadius: 20, background: 'rgba(208,219,255,.08)', boxShadow: `inset 0 0 0 1px ${CR.brassEdge}`, fontSize: 20, lineHeight: '38px', color: CR.ink }}>⋯</button>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: F.disp, fontSize: 20, lineHeight: 1.1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</div>
        {sub && <div style={{ marginTop: 1, fontSize: 12.5, color: CR.dim, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</div>}
      </div>
      {right}
    </div>
  )
}

/** A card read in full, with what can be done with it. */
export function CardSheet({ id, vpNow, note, actions, onClose }: { id: string; vpNow?: number; note?: ReactNode; actions?: ReactNode; onClose: () => void }) {
  return (
    <Sheet onClose={onClose} foot={actions}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, paddingTop: 2 }}>
        <FullCard id={id} vpNow={vpNow} />
        {note && <div style={{ maxWidth: 320, fontSize: 14, lineHeight: 1.4, color: CR.dim, textAlign: 'center' }}>{note}</div>}
      </div>
    </Sheet>
  )
}

/** The log, with names for the seats; the rules in brief; leaving. */
export function MenuSheet({ st, leaveLabel, onLeave, onClose }: { st: CrState; leaveLabel: string; onLeave: () => void; onClose: () => void }) {
  const lines = [...st.log].reverse().slice(0, 30)
  return (
    <Sheet title="The workshop" onClose={onClose} foot={<Btn danger style={{ flex: 1 }} onPress={onLeave}>{leaveLabel}</Btn>}>
      <Label>What happened</Label>
      <div style={{ margin: '6px 0 14px', fontSize: 14, lineHeight: 1.45, color: CR.ink }}>
        {lines.length === 0 && <div style={{ color: CR.dim }}>Nothing yet.</div>}
        {lines.map((l, i) => (
          <div key={i} style={{ opacity: i === 0 ? 1 : 0.82 }}>
            {l.by && <b style={{ color: CR.brass, fontWeight: 700 }}>{st.players[l.by]?.name ?? 'Someone'} </b>}{l.t}
          </div>
        ))}
      </div>
      <Label>In brief</Label>
      <ul style={{ margin: '6px 0 8px', paddingLeft: 18, fontSize: 13.5, lineHeight: 1.45, color: CR.dim }}>
        <li>Three Ages, each a Draft (everyone picks at once) and a Brew ({st.settings.turnsPerAge} turns each).</li>
        <li>Picks wait in your Reserve: recruit Recipes into your deck, build Apparatus (5 slots), deliver private orders.</li>
        <li>On your turn play cards for essence, tap Apparatus, bank any 3 essence for 1, and deliver one order.</li>
        <li>Your Crucible keeps 2 essence between turns (more with some cards); the rest boils away.</li>
        <li>Orders are the only VP. Spoil a foe with as many VP as you or more.</li>
      </ul>
    </Sheet>
  )
}

/** Seconds left until `endsAt` (ms), ticking each second; 0 when there is no clock. */
export function useSecondsLeft(endsAt: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!endsAt) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [endsAt])
  return endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0
}
