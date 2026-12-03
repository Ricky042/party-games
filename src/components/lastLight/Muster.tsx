// The muster: each of you is dealt two commanders and keeps one. A commander waits beside you until you call it for its
// cost; it brings two cards of its Corps into your starting deck. Above, the Ascent you're about to climb.
import type { LlPlayer, LlState } from '../../types/lastLight'
import { dcCard } from '../../data/dcCards'
import { llFoe, llKit } from '../../data/llFoes'
import { CardFace } from '../dc/CardFace'
import { faceOf } from '../dc/view'
import { artImageUrl } from '../dc/CardArt'
import { seated } from '../../utils/lastLight/bonds'
import { corpsLight, corpsName, corpsOfId, F, LL, seatLight } from './llLook'
import { Cap } from './Sheet'

export function Muster({ st, me, onPick, onRead }: { st: LlState; me: LlPlayer; onPick: (cmd: string) => void; onRead: (id: string) => void }) {
  const ps = seated(st)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, paddingBottom: 16 }}>
      <div>
        <h1 style={{ margin: 0, fontFamily: F.disp, fontWeight: 700, fontSize: 28, lineHeight: 1.1 }}>{me.offer.length > 1 ? 'Choose your commander' : 'Your commander'}</h1>
        <p style={{ margin: '6px 0 0', fontSize: 15, lineHeight: 1.4, color: LL.dim }}>Call it into play for its cost and it stays for the whole run. It brings two cards of its light into your deck.</p>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {me.offer.map(id => {
          const c = dcCard(id)
          const colour = corpsOfId(id)
          const light = corpsLight(colour)
          const on = me.commander === id
          return (
            <button key={id} type="button" className="ll-press" onClick={() => onPick(id)} aria-pressed={on}
              style={{ position: 'relative', display: 'flex', gap: 12, padding: 10, borderRadius: 16, textAlign: 'left', overflow: 'hidden',
                background: on ? `linear-gradient(120deg, ${light}33, rgba(30,19,46,.9) 60%)` : 'rgba(30,19,46,.78)',
                boxShadow: on ? `inset 0 0 0 2px ${light}, 0 0 24px ${light}44` : `inset 0 0 0 1px ${LL.edge}` }}>
              <div style={{ width: 92, height: 120, flex: 'none', borderRadius: 10, overflow: 'hidden', boxShadow: `0 0 0 1.5px ${light}` }}>
                <img src={artImageUrl(id, true)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 20%' }} />
              </div>
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                  <span style={{ fontFamily: F.disp, fontWeight: 700, fontSize: 19, lineHeight: 1.1, color: LL.ink }}>{c.name}</span>
                  {on && <span style={{ marginLeft: 'auto', color: light, fontWeight: 700 }}>✓</span>}
                </div>
                <Cap style={{ color: light }}>{colour ? corpsName(colour) : ''} · call for {c.cost} Power</Cap>
                <span style={{ fontSize: 13.5, lineHeight: 1.35, color: LL.ink }}>{c.text.replace(/^[\s\S]*?Ongoing: /, '')}</span>
                <span style={{ marginTop: 'auto', fontSize: 12.5, color: LL.dim }}>Brings {llKit(id).map(k => dcCard(k).name).join(' and ')}</span>
              </div>
            </button>
          )
        })}
      </div>
      {me.commander && (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
          {llKit(me.commander).map(k => <CardFace key={k} card={faceOf(k)} variant="mini" onPress={() => onRead(k)} />)}
        </div>
      )}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h2 style={{ margin: 0, fontFamily: F.disp, fontWeight: 700, fontSize: 18 }}>The Ascent</h2>
        <div style={{ display: 'flex', gap: 10 }}>
          {st.ascent.map((a, i) => {
            const f = llFoe(a.foe)
            const light = corpsLight(corpsOfId(a.foe))
            return (
              <button key={i} type="button" onClick={() => onRead(a.foe)} style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                <span style={{ width: f.tier === 3 ? 64 : 52, height: f.tier === 3 ? 64 : 52, borderRadius: '50%', overflow: 'hidden', boxShadow: `0 0 0 2px ${light}, 0 0 16px ${light}66` }}>
                  <img src={artImageUrl(a.foe)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 20%' }} />
                </span>
                <span style={{ maxWidth: '100%', fontSize: 12.5, fontWeight: 600, textAlign: 'center', lineHeight: 1.2 }}>{dcCard(a.foe).name}</span>
              </button>
            )
          })}
        </div>
      </section>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {ps.map(p => (
          <span key={p.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 26, padding: '0 10px', borderRadius: 13, background: 'rgba(243,235,255,.06)', fontSize: 13 }}>
            <span style={{ width: 8, height: 8, borderRadius: 4, background: seatLight(p.seatIndex) }} />{p.name}
            <Cap style={{ color: p.commander ? LL.good : LL.dim }}>{p.commander ? 'chosen' : 'choosing'}</Cap>
          </span>
        ))}
      </div>
    </div>
  )
}
