// Blackest Night's parts at /#/bn-cards: the check for design_handoff_blackest_night's steps 1 to 3 (CLAUDE_CODE_PROMPT).
// The three new colours and the seven marks at 12, 16 and 24 px; keyword tags at every size (frames 7a, 7d); the Black
// Lantern sides and two-sided cards (7b, 7c), with READ IN FULL opening the real read view and its side switch. Then the
// base set as Blackest Night games revise it (#270): every revised card, the REVISED marks, and REVISED | PRINTED.
import { useState } from 'react'
import type { ReactNode } from 'react'
import { color } from '../components/dc/tokens'
import { CryptMark, DiscardPileMark, LanternRingMark, RiseMark, SurveilMark, TwoSidesMark, WhenDiscardedMark } from '../components/dc/bnMarks'
import { CardFace } from '../components/dc/CardFace'
import { CardView } from '../components/dc/Views'
import { faceOf } from '../components/dc/view'
import type { CardFaceData } from '../components/dc/types'
import { BN_REVISED, setRevisedView } from '../data/dcBnRevised'

const REVISED_IDS = Object.keys(BN_REVISED)

const f = (id: string, extra: Partial<CardFaceData> = {}): CardFaceData => ({ ...faceOf(id + '#0'), ...extra })
const full = (id: string): CardFaceData => faceOf(id + '#0', false)

const H: React.CSSProperties = { fontFamily: 'Bangers, sans-serif', fontSize: 26, letterSpacing: '.02em', margin: '28px 0 10px', borderBottom: `3px solid ${color.ink}`, paddingBottom: 4 }
const SIZES = [12, 16, 24]

/** A mark on the ground it is drawn for (Rise is white on lantern). */
function Row({ name, mark, ground }: { name: string; mark: (size: number) => ReactNode; ground?: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '8px 0', borderBottom: `1px solid ${color.ink}22` }}>
      <div style={{ width: 130, fontWeight: 700, fontSize: 14 }}>{name}</div>
      {SIZES.map(s => (
        <div key={s} style={{ width: 52, height: 40, display: 'grid', placeItems: 'center', background: ground ?? 'transparent', border: `1px solid ${color.ink}33` }}>{mark(s)}</div>
      ))}
    </div>
  )
}

export default function BnCardsLab() {
  // the lab is a Blackest Night table: the base set's cards show revised (data/dcBnRevised.ts)
  setRevisedView(true)
  const [reading, setReading] = useState<string | null>(null)
  if (reading) return <CardView card={full(reading)} where="THE LAB · READ IN FULL" power={0} onBack={() => setReading(null)} action={{ label: 'Buy for ' + full(reading).cost, onPress: () => setReading(null) }} />
  const tile = (card: CardFaceData) => <div style={{ width: 180, height: 118, display: 'flex' }}><CardFace card={card} variant="tile" style={{ flex: 1 }} /></div>
  return (
    <div style={{ background: color.newsprint, minHeight: 'var(--pg-app-h, 100%)', padding: '16px 16px 80px', color: color.ink, fontFamily: "'Archivo Narrow', system-ui", overflowY: 'auto', height: '100%' }}>
      <div style={{ fontFamily: 'Bangers, sans-serif', fontSize: 40 }}>Blackest Night · parts</div>
      <div style={{ fontSize: 14, fontWeight: 500 }}>Compare with design_handoff_blackest_night/design (Screens v2 and bn-parts.js).</div>

      <div style={H}>Colours</div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        {([['lantern', color.lantern, color.white], ['lanternLight', color.lanternLight, color.ink], ['lanternDeep', color.lanternDeep, color.white]] as const).map(([n, bg, fg]) => (
          <div key={n} style={{ width: 110, height: 64, background: bg, color: fg, border: `2px solid ${color.ink}`, padding: 8, fontWeight: 700, fontSize: 13 }}>{n}<br />{bg}</div>
        ))}
        <div style={{ width: 110, height: 64, background: color.ink, color: color.lanternLight, padding: 8, fontWeight: 700, fontSize: 13 }}>lanternLight on ink</div>
      </div>

      <div style={H}>Marks at 12 · 16 · 24</div>
      <Row name="Rise" mark={s => <RiseMark size={s} />} ground={color.lantern} />
      <Row name="Surveil" mark={s => <SurveilMark size={s} />} />
      <Row name="Crypt" mark={s => <CryptMark size={s} />} />
      <Row name="Two sides" mark={s => <TwoSidesMark size={s} />} />
      <Row name="Black Lantern" mark={s => <LanternRingMark size={s} />} />
      <Row name="When discarded" mark={s => <WhenDiscardedMark size={s} />} />
      <Row name="Discard pile" mark={s => <DiscardPileMark size={s} />} />

      <div style={H}>Tiles · Threshold off, on, line 5</div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {tile(f('bnLifeDrain'))}
        {tile(f('bnLifeDrain', { threshold: { on: true } }))}
        {tile(f('bnLifeDrain', { threshold: { line: 5 } }))}
        {tile(f('bnHectorHammond'))}
        {tile(f('bnSuperboy'))}
        {tile(f('bnBlackMask'))}
      </div>

      <div style={H}>Tiles · two sides</div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {tile(f('bnHawk'))}
        {tile(f('bnBlHawk'))}
        {tile(f('bnMartianManhunter'))}
        {tile(f('bnBlMartianManhunter'))}
      </div>

      <div style={H}>Rows</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 380 }}>
        {(['bnElongatedMan', 'bnBlElongatedMan', 'bnSuperboy', 'bnCountVertigo'] as const).map((id, i) => (
          <div key={id} style={{ height: 66, display: 'flex' }}><CardFace card={f(id)} variant="row" buy={i !== 1} need={i === 1 ? 2 : undefined} /></div>
        ))}
      </div>

      <div style={H}>Minis · Rise band, Black Lantern side</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {(['bnJade', 'bnVandalSavage', 'bnHawk', 'bnBlHawk', 'bnBlMaxLord']).map(id => <CardFace key={id} card={f(id)} variant="mini" />)}
        <CardFace card={f('bnJade')} variant="mini" riseBand={false} />
      </div>

      <div style={H}>Full covers · tap to read</div>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        {(['bnSuperboy', 'bnHawk', 'bnBlHawk', 'bnScytheOfNekron']).map(id => (
          <CardFace key={id} card={full(id)} variant="full" onPress={() => setReading(id)} style={{ width: 300 }} />
        ))}
      </div>

      <div style={H}>The base set, revised · all {REVISED_IDS.length}</div>
      <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 8 }}>The violet corner on tiles, rows and minis; REVISED on a full cover; read one in full for REVISED | PRINTED.</div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {REVISED_IDS.map(id => <div key={id} onClick={() => setReading(id)} style={{ cursor: 'pointer' }}>{tile(f(id))}</div>)}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 380, marginTop: 14 }}>
        {(['superStrength', 'cheetah', 'watchtower'] as const).map(id => (
          <div key={id} style={{ height: 66, display: 'flex' }}><CardFace card={f(id)} variant="row" buy /></div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
        {(['doomsday', 'catwoman', 'jonnJonnz', 'kidFlash']).map(id => <CardFace key={id} card={f(id)} variant="mini" />)}
      </div>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'flex-start', marginTop: 14 }}>
        {(['doomsday', 'jonnJonnz', 'mera']).map(id => (
          <CardFace key={id} card={full(id)} variant="full" onPress={() => setReading(id)} style={{ width: 300 }} />
        ))}
      </div>
    </div>
  )
}
