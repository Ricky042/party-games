// The Wingspan Pocket card lab at /#/wingspan-lab: every card at each size, the item sides, with the art on or off.
// A design surface, not a game: it checks that a card reads at seven across 375 px, in the Party row, and in full.
import { useState } from 'react'
import { WINGSPAN_BIRDS } from '../data/wingspanCards'
import { PokeCard } from '../components/wingspan/PokeCard'
import { WS, WS_FONT } from '../components/wingspan/theme'

const SAMPLE = ['baldEagle', 'barnSwallow', 'commonOstrich', 'beeHummingbird', 'blackKite', 'blueJay', 'snowyAlbatross', 'northIslandBrownKiwi']

export default function WingspanLab() {
  const [art, setArt] = useState(true)
  const [pick, setPick] = useState('baldEagle')
  const chip = (on: boolean) => ({
    fontFamily: WS_FONT.ui, fontWeight: 600, fontSize: 13, padding: '6px 12px', borderRadius: 8, cursor: 'pointer',
    background: on ? WS.glow : WS.glassRaised, color: on ? WS.glass : WS.ink, border: `1px solid ${on ? WS.glow : WS.glassLine}`,
  } as const)
  return (
    <div style={{ minHeight: '100vh', background: WS.glass, color: WS.ink, fontFamily: WS_FONT.ui, padding: '16px 16px 48px', boxSizing: 'border-box' }}>
      <div style={{ fontFamily: WS_FONT.dot, fontSize: 30, color: WS.glow, letterSpacing: '.06em' }}>FIELD POKÉDEX · CARD LAB</div>
      <div style={{ display: 'flex', gap: 8, margin: '10px 0 16px' }}>
        <button style={chip(art)} onClick={() => setArt(true)}>Art on</button>
        <button style={chip(!art)} onClick={() => setArt(false)}>Art off</button>
      </div>

      <h3 style={{ fontSize: 13, letterSpacing: '.12em', color: WS.inkDim }}>FULL</h3>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        {SAMPLE.map(id => <button key={id} style={chip(id === pick)} onClick={() => setPick(id)}>{id}</button>)}
      </div>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 24 }}>
        <PokeCard id={pick} size="full" art={art} />
        <PokeCard id={pick} size="full" width={150} side="item" />
      </div>

      <h3 style={{ fontSize: 13, letterSpacing: '.12em', color: WS.inkDim }}>ROW (the Party)</h3>
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 8, marginBottom: 24, maskImage: 'linear-gradient(90deg, #000 88%, transparent)', WebkitMaskImage: 'linear-gradient(90deg, #000 88%, transparent)' }}>
        {SAMPLE.map((id, i) => <PokeCard key={id} id={id} size="row" art={art} eggs={i % 3} xp={i % 2} />)}
      </div>

      <h3 style={{ fontSize: 13, letterSpacing: '.12em', color: WS.inkDim }}>MINI × {WINGSPAN_BIRDS.length} (seven across)</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, justifyItems: 'center' }}>
        {WINGSPAN_BIRDS.map(b => <PokeCard key={b.id} id={b.id} width={46} art={art} />)}
      </div>

      <h3 style={{ fontSize: 13, letterSpacing: '.12em', color: WS.inkDim, marginTop: 24 }}>ITEM SIDES (a few)</h3>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {WINGSPAN_BIRDS.slice(0, 12).map(b => <PokeCard key={b.id} id={b.id} size="row" side="item" />)}
      </div>
    </div>
  )
}
