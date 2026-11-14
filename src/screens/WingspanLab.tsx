// The Wingspan Pocket card lab at /#/wingspan-lab: every card at each size, the item sides, with the art on or off.
// A design surface, not a game: it checks that a card reads at seven across 375 px, in the Party row, and in full.
import { useState } from 'react'
import { WINGSPAN_BIRDS } from '../data/wingspanCards'
import { PokeCard } from '../components/wingspan/PokeCard'
import { WS, WS_FONT } from '../components/wingspan/theme'
import { LookBar } from '../components/wingspan/LookBar'
import { useWsLook } from '../components/wingspan/looks'

const SAMPLE = ['baldEagle', 'barnSwallow', 'commonOstrich', 'beeHummingbird', 'blackKite', 'blueJay', 'snowyAlbatross', 'northIslandBrownKiwi']

export default function WingspanLab() {
  const look = useWsLook()
  const [art, setArt] = useState(true)
  const [pick, setPick] = useState('baldEagle')
  const chip = (on: boolean) => ({
    fontFamily: WS_FONT.ui, fontWeight: 600, fontSize: 13, minHeight: 44, padding: '0 14px', borderRadius: 8, cursor: 'pointer',
    background: on ? WS.glow : WS.glassRaised, color: on ? WS.onGlow : WS.ink, border: `1px solid ${on ? WS.glow : WS.glassLine}`,
  } as const)
  return (
    <div key={look.id} style={{ minHeight: '100vh', background: WS.glass, color: WS.ink, fontFamily: WS_FONT.ui, padding: '16px 16px 48px', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'repeating-linear-gradient(135deg, #1D1A17 0 6px, #2C2824 6px 12px)', margin: '-16px -16px 10px', padding: '0 8px 0 16px', minHeight: 44 }}>
        <div style={{ flex: 1, minWidth: 0, fontFamily: "'Chakra Petch', system-ui, sans-serif", fontSize: 12, fontWeight: 700, color: '#F1ECE0', letterSpacing: '.06em' }}>{look.name.toUpperCase()} · CARD LAB</div>
        <LookBar />
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '10px 0 16px' }}>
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
