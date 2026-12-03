// You: the Power you have to spend, your piles (DECK, PILE with Undying, CRYPT with its Tithe), the cards you've played,
// your commander's place (CALL for its cost, then its once-a-round ability), and your hand, which fills the rest.
import { useEffect, useRef, useState } from 'react'
import type { LlPlayer, LlState } from '../../types/lastLight'
import { CardFace } from '../dc/CardFace'
import { artImageUrl } from '../dc/CardArt'
import { faceOf } from '../dc/view'
import { dcCard } from '../../data/dcCards'
import { wlInfo } from '../../data/dcWolCards'
import { canUndying, titheCount, undyingLeft } from '../../utils/lastLight/ops'
import { callCost } from '../../utils/lastLight/llLogic'
import { corpsLight, corpsOfId, F, LL } from './llLook'

/** An element's size, kept up to date. */
export function useBox<T extends HTMLElement>(): [React.RefObject<T>, { w: number; h: number }] {
  const ref = useRef<T>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    setBox({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [])
  return [ref, box]
}

function Pile({ label, n, note, onPress, glow }: { label: string; n: number; note?: string; onPress?: () => void; glow?: string }) {
  return (
    <button type="button" className="ll-press" onClick={onPress} aria-label={`${label}: ${n}${note ? ', ' + note : ''}`}
      style={{ flex: '1 1 0', minWidth: 0, height: 40, borderRadius: 10, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1,
        background: 'rgba(243,235,255,.06)', boxShadow: `inset 0 0 0 1px ${glow ?? 'rgba(243,235,255,.12)'}` }}>
      <span style={{ fontFamily: F.num, fontWeight: 700, fontSize: 16, lineHeight: 1, color: LL.ink }}>{n}</span>
      <span style={{ fontFamily: F.num, fontWeight: 600, fontSize: 9.5, letterSpacing: '.08em', lineHeight: 1, color: glow ?? LL.dim, whiteSpace: 'nowrap' }}>{note ?? label}</span>
    </button>
  )
}

export function YouArea({ st, me, onRead, onPile, onCommander }: {
  st: LlState; me: LlPlayer; onRead: (inst: string) => void; onPile: (which: 'deck' | 'discard' | 'crypt' | 'inPlay') => void; onCommander: () => void
}) {
  const [handRef, box] = useBox<HTMLDivElement>()
  const env = { dark: st.dark }
  const undying = me.discard.filter(c => canUndying(me, env, c)).length
  const cmd = me.commander ? dcCard(me.commander) : null
  const cmdLight = corpsLight(corpsOfId(me.commander))
  const hasUse = !!wlInfo(me.commander)?.use
  const cmdNote = !cmd ? '' : !me.cmdCalled ? `Call ${callCost(me)}` : hasUse ? (me.mem.use ? 'Used' : 'Use') : 'In play'
  // the hand: tiles as tall as the space, at least two and a bit across
  const h = Math.max(110, box.h)
  const w = Math.max(104, Math.min(Math.round(h * 0.98), Math.floor((box.w - 8) / 2.35)))
  return (
    <div style={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 6, padding: '6px 10px 0' }}>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 6 }}>
        <div aria-label={`${me.power} Power to spend`} style={{ flex: 'none', minWidth: 74, height: 40, padding: '0 10px', borderRadius: 10, display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 4,
          background: 'radial-gradient(90% 120% at 50% 100%, rgba(255,184,77,.35), rgba(255,184,77,.05))', boxShadow: 'inset 0 0 0 1px rgba(255,226,160,.4)' }}>
          <span style={{ fontFamily: F.num, fontWeight: 700, fontSize: 26, lineHeight: '40px', color: LL.flame }}>{me.power}</span>
          <span style={{ fontFamily: F.num, fontWeight: 600, fontSize: 11, color: LL.flame, letterSpacing: '.06em' }}>Power</span>
        </div>
        <Pile label="Deck" n={me.deck.length} onPress={() => onPile('deck')} />
        <Pile label="Pile" n={me.discard.length} note={undying ? `Undying ${undyingLeft(me) === Infinity ? '' : undyingLeft(me)}` : undefined} glow={undying ? '#b7a8ff' : undefined} onPress={() => onPile('discard')} />
        <Pile label="Crypt" n={me.crypt.length} note={me.crypt.length ? `Tithe ${titheCount(me)}` : undefined} onPress={() => onPile('crypt')} />
        <Pile label="Played" n={me.inPlay.length} onPress={() => onPile('inPlay')} />
        {cmd && (
          <button type="button" className="ll-press" onClick={onCommander} aria-label={`${cmd.name}: ${cmdNote}`}
            style={{ flex: 'none', width: 44, height: 40, borderRadius: 10, position: 'relative', overflow: 'hidden', boxShadow: `inset 0 0 0 1.5px ${me.cmdCalled ? cmdLight : 'rgba(243,235,255,.2)'}` }}>
            <img src={artImageUrl(me.commander)} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 20%', filter: me.cmdCalled ? undefined : 'grayscale(.7) brightness(.55)' }} />
            <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, background: 'rgba(8,6,15,.78)', fontFamily: F.num, fontWeight: 700, fontSize: 9.5, lineHeight: '14px', color: me.cmdCalled ? cmdLight : LL.flame }}>{cmdNote}</span>
          </button>
        )}
      </div>
      <div ref={handRef} className="ll-hscroll" role="list" aria-label="Your hand" style={{ flex: 1, minHeight: 0, display: 'flex', gap: 8, alignItems: 'stretch', paddingBottom: 4 }}>
        {me.hand.map(inst => (
          <div role="listitem" key={inst} style={{ flex: 'none', width: w, height: h - 4, display: 'flex' }}>
            <CardFace card={faceOf(inst)} variant="tile" onPress={() => onRead(inst)} style={{ flex: 1 }} />
          </div>
        ))}
        {me.hand.length === 0 && <div style={{ margin: 'auto', color: LL.dim, fontSize: 14 }}>No cards in your hand.</div>}
      </div>
    </div>
  )
}

