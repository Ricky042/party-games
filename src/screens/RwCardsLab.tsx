// The Rework's cards at /#/rework-cards: the check of design_handoff_rework's step 2 and 3 (README §11). The sources,
// pips, the hybrid pip, Billy Batson, the price now, then every card (107 designs, 19 backs, 18 Backstories, 14
// Super-Villains and the stack cards) at tile, Pack cell and mini, and the states: both faces, the ↻ tab, Training,
// Mods, Rampage, chips. Drawn from the real card data (src/data/dcRwCards.ts) through the game's own faces.
import { useState } from 'react'
import type { CardFaceData } from '../components/dc/types'
import { RW_BACKS, RW_BACKSTORIES, RW_MAIN_DECK, RW_SUPER_VILLAINS } from '../data/dcRwCards'
import { faceOf } from '../components/dc/view'
import { rwStatic } from '../components/dc/rework/face'
import { RwTheme, rw, disp, body, rwGround } from '../components/dc/rework/theme'
import { RwCell, RwChip, RwCover, RwDraftCard, RwGap, RwMini, RwRow, RwTile, KickTile, SvTile } from '../components/dc/rework/cards'
import { Coin, Glyph, Hybrid, SRC, WHEEL, Wheel, Burst } from '../components/dc/rework/parts'
import { dcCard } from '../data/dcCards'

const f = (id: string): CardFaceData => { const x = faceOf(id + '#0', false); return x.rw ? x : { ...x, rw: rwStatic(dcCard(id)) } }
const H: React.CSSProperties = { ...disp(26), margin: '28px 0 10px', borderBottom: '3px solid ' + rw.ink, paddingBottom: 4 }

export default function RwCardsLab() {
  const [which, setWhich] = useState<'main' | 'backs' | 'backstories' | 'sv' | 'stack'>('main')
  const lists = {
    main: RW_MAIN_DECK.map(c => c.id), backs: RW_BACKS.map(c => c.id), backstories: RW_BACKSTORIES.map(c => c.id),
    sv: RW_SUPER_VILLAINS.map(c => c.id), stack: ['punch', 'vulnerability', 'kick', 'weakness'],
  }
  const bruce = f('rwBruceWayne')
  const bruceNow: CardFaceData = { ...bruce, rw: { ...bruce.rw!, lit: true, price: { now: 5, printed: 6, parts: [{ n: 1, label: 'Street played', source: 'street' }] } } }
  const billy = f('rwBillyBatson')
  const gun = f('rwGrapplingGun')
  return (
    <RwTheme>
      <div style={{ ...rwGround.paper, minHeight: '100vh', padding: '16px 16px 80px', color: rw.ink, fontFamily: "'Archivo Narrow', system-ui" }}>
        <div style={disp(40)}>The Rework · cards</div>
        <div style={body(14, 500)}>Every card through the game’s own faces (README §2). Compare with design_handoff_rework/design/Rework Cards.html.</div>

        <div style={H}>Sources · pips · the wheel</div>
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center' }}>
          {(['street', 'science', 'cosmic', 'magic', 'metahuman', 'colourless'] as const).map(s => (
            <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Glyph s={s} size={22} /><b style={disp(16)}>{SRC[s].name}</b>
              {s !== 'colourless' ? <><Coin s={s} size={20} /><Coin s={s} size={20} lit /><Coin s={s} size={20} hollow light /></> : null}</div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 14, marginTop: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          {WHEEL.map((s, i) => { const b = WHEEL[(i + 1) % 5]; return <span key={s} style={{ display: 'flex', gap: 4 }}><Hybrid a={s} b={b} size={18} /><Hybrid a={s} b={b} size={18} lit /></span> })}
          <span style={{ background: rw.ink, padding: 8, display: 'flex', gap: 10, borderRadius: 6 }}><Wheel lit={[]} size={72} /><Wheel lit={['street', 'science']} size={72} /><Wheel lit={WHEEL} size={72} /><Burst n={4} size={80} /></span>
        </div>

        <div style={H}>The price now · Billy Batson · both faces · states</div>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div style={{ width: 186, height: 70 }}><RwCell card={bruce} act={{ can: true, need: 0 }} /></div>
          <div style={{ width: 186, height: 70 }}><RwCell card={bruceNow} act={{ can: true, need: 0 }} /></div>
          <div style={{ width: 186, height: 70 }}><RwCell card={billy} act={{ can: false, need: 3 }} /></div>
          <div style={{ width: 360, height: 88 }}><RwRow card={bruceNow} act={{ can: true, need: 0 }} /></div>
          <div style={{ width: 186, height: 70 }}><RwGap title="Bought · Jo" /></div>
        </div>
        <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', alignItems: 'flex-start', marginTop: 16 }}>
          <RwMini card={bruce} power={1} />
          <RwMini card={{ ...bruce, rw: { ...bruce.rw!, flip: { cost: 4, ready: true } } }} power={1} />
          <RwMini card={{ ...bruce, rw: { ...bruce.rw!, flip: { cost: 4, ready: false } } }} />
          <RwMini card={f('rwBatman')} power={3} />
          <RwMini card={{ ...f('rwNightwing'), rw: { ...f('rwNightwing').rw!, counters: 2 } }} />
          <RwMini card={{ ...f('rwNightwing'), rw: { ...f('rwNightwing').rw!, counters: 3 } }} />
          <RwMini card={{ ...gun, rw: { ...gun.rw!, mods: [{ name: 'Plasma Coil', text: '+2 Power.' }] } }} />
          <RwMini card={{ ...f('rwPowerRing'), rw: { ...f('rwPowerRing').rw!, rampage: { x: 6, now: 4 } } }} />
          <RwMini card={{ ...f('rwPowerRing'), rw: { ...f('rwPowerRing').rw!, rampage: { x: 6, now: 7 } } }} />
        </div>
        <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', alignItems: 'flex-start', marginTop: 24 }}>
          <RwCover card={bruceNow} width={300} />
          <RwCover card={f('rwBatman')} width={300} />
          <RwCover card={{ ...billy, rw: { ...billy.rw!, counters: 2 } }} width={300} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <RwChip card={f('rwWayneManor')} kind="loc" />
            <RwChip card={f('rwLexcorpWarsuit')} kind="dep" sub="Deployed · kept" />
            <RwChip card={f('rwZatanna')} kind="rit" />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8, height: 62, width: 366 }}>
              <KickTile count={16} act={{ can: true, need: 0 }} />
              <SvTile card={f('rwHush')} count={8} act={{ can: false, need: 0 }} locked />
            </div>
            <div style={{ width: 160, height: 300, display: 'flex' }}><RwDraftCard card={f('rwOrdinaryCitizen')} on onRead={() => {}} /></div>
          </div>
        </div>

        <div style={H}>Every card at tile, cell and mini</div>
        <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
          {(Object.keys(lists) as (keyof typeof lists)[]).map(k => (
            <button key={k} onClick={() => setWhich(k)} style={{ ...disp(15), height: 36, padding: '0 12px', border: '2.5px solid ' + rw.ink, borderRadius: 6, background: which === k ? rw.ink : rw.card, color: which === k ? rw.card : rw.ink }}>
              {k} · {lists[k].length}
            </button>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))', gap: 14 }}>
          {lists[which].map(id => (
            <div key={id} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <div style={{ width: 176, height: 92, flex: 'none' }}><RwTile card={f(id)} /></div>
              <div style={{ width: 120, height: 52, flex: 'none' }}><RwCell card={f(id)} act={{ can: true, need: 0 }} /></div>
              <RwMini card={f(id)} />
            </div>
          ))}
        </div>
      </div>
    </RwTheme>
  )
}
