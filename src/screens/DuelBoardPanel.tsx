import { useState } from 'react'
import type { DuelState } from '../types/duel'
import type { SlotView } from '../components/duel/view'
import { LiftedCard, MapCard } from '../components/duel/Faces'
import { ProgressBadge } from '../components/duel/CityView'
import { Btn, Panel, useSkin } from '../components/duel/Scene'
import { AGE_SPAN, structureLayout } from '../components/duel/shapes'
import { useTableGeo } from '../components/duel/Play'
import { CARDS, PROGRESS } from '../data/duelCards'

const AGE = ['', 'I', 'II', 'III']
/** Between the cards of the board view. */
const GAP = 6

/**
 * The board, large (opened by tapping the small map on the table): the progress tokens in play, and the Age's
 * structure with every card in its own place, row by row and column by column, so you can tell which is which.
 * Sized to the phone's width (the widest row fits across), rows not overlapping as they do on the table; each card
 * shows its colour and type, ringed when you can take it; tap a face-up one to read it in full (and how many cards
 * still cover it).
 */
export function DuelBoardPanel({ gs, slots, onClose }: { gs: DuelState; slots: SlotView[]; onClose: () => void }) {
  const skin = useSkin()
  const [reading, setReading] = useState<number | null>(null)
  const geo = useTableGeo()
  // the widest row fits the panel's width (16 px each side)
  const cols = AGE_SPAN[gs.age].cols
  const W = Math.min(92, Math.floor((geo.W - 32 - (cols - 1) * GAP) / cols))
  const H = Math.round(W * 1.4)
  const L = structureLayout(gs.age, W, H, GAP, H + GAP)

  const slot = reading !== null ? gs.structure[reading] : null
  const card = slot ? CARDS[slot.cardId] : null
  if (card && slot && reading !== null) {
    const covering = slot.coveredBy.filter(j => !gs.structure[j].taken).length
    return (
      <Panel title={card.name} onClose={onClose} maxHeight="92%" footer={<Btn label="Back to the board" onClick={() => setReading(null)} />}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '4px 0' }}>
          <LiftedCard card={card} width={Math.min(280, geo.W - 64)} />
          <p style={{ margin: 0, fontSize: 16, textAlign: 'center' }}>
            {slots[reading]?.accessible ? 'You can take this one now.' : `Still under ${covering} card${covering === 1 ? '' : 's'}.`}
          </p>
        </div>
      </Panel>
    )
  }

  const tokens = gs.progressOnBoard.map(id => PROGRESS[id]).filter(Boolean)
  const faceDown = slots.filter(s => !s.faceUp && !s.taken)
  return (
    <Panel title={`Age ${AGE[gs.age]}: the board`} onClose={onClose} maxHeight="92%">
      <h3 style={{ ...skin.display, fontSize: 20, lineHeight: '24px', margin: '0 0 6px' }}>Progress tokens in play</h3>
      <p style={{ margin: '0 0 8px', fontSize: 14, color: skin.plateInkSoft }}>Two of the same science symbol: take one of these.</p>
      {tokens.length ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 16 }}>
          {tokens.map(t => (
            <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <ProgressBadge token={t} size={36} />
              <span style={{ fontSize: 16 }}><b>{t.name}</b> · {t.short}</span>
            </div>
          ))}
        </div>
      ) : <p style={{ margin: '0 0 16px', fontSize: 16 }}>None left: they’ve all been taken.</p>}

      <h3 style={{ ...skin.display, fontSize: 20, lineHeight: '24px', margin: '0 0 6px' }}>The cards</h3>
      <p style={{ margin: '0 0 8px', fontSize: 14, color: skin.plateInkSoft }}>
        Each card in its place, by colour. Ringed: you can take it now. Tap a face-up card to read it.
        {faceDown.length ? ` ${faceDown.length} still face down${faceDown.some(s => s.guild) ? `, ${faceDown.filter(s => s.guild).length} of them Guilds` : ''}.` : ''}
      </p>
      <div style={{ padding: '6px 0 4px' }}>
        <div style={{ position: 'relative', width: L.width, height: L.height, margin: '0 auto' }}>
          {slots.map((s, i) => {
            const at = L.slots[i]
            const box = { position: 'absolute' as const, left: at.left, top: at.top, width: W, height: H }
            const state = s.taken ? 'gone' : s.accessible ? 'open' : s.faceUp ? 'up' : 'down'
            if (!s.faceUp || !s.card || s.taken) return <span key={i} style={box}><MapCard age={gs.age} guild={s.guild} width={W} state={state} style={{ left: 0, top: 0 }} /></span>
            return (
              <button key={i} type="button" className="pg-focus" onClick={() => setReading(i)} aria-label={`${s.card.name}${s.accessible ? ', you can take it' : ', still covered'}. Read it`}
                style={{ ...box, padding: 0, border: 0, background: 'transparent', cursor: 'pointer' }}>
                <MapCard card={s.card} age={gs.age} width={W} state={state} style={{ left: 0, top: 0 }} />
              </button>
            )
          })}
        </div>
      </div>
    </Panel>
  )
}
