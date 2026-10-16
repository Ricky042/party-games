import { useState } from 'react'
import type { DuelState } from '../types/duel'
import type { SlotView } from '../components/duel/view'
import { LiftedCard, MapCard } from '../components/duel/Faces'
import { ProgressBadge } from '../components/duel/CityView'
import { Btn, Panel, useBox, useSkin } from '../components/duel/Scene'
import { AGE_SPAN, structureLayout } from '../components/duel/shapes'
import { useTableGeo } from '../components/duel/Play'
import { CARDS, PROGRESS } from '../data/duelCards'

const AGE = ['', 'I', 'II', 'III']
/** Between the cards of the board view. */
const GAP = 5
/** The panel's own chrome around its body: padding, handle, title row, the body's top padding, the bottom padding. */
const CHROME = 10 + 12 + 44 + 8 + 16

/**
 * The board, large (opened by tapping the small map on the table): the progress tokens in play, and the Age's
 * structure with every card in its own place, row by row and column by column, so you can tell which is which.
 * Everything fits the panel without scrolling: the structure takes the height left under the tokens (measured), the
 * cards as large as both that and the phone's width allow, rows not overlapping as they do on the table. Each card
 * shows its colour and type, ringed when you can take it; tap a face-up one to read it in full (and how many cards
 * still cover it). Closing a card read goes back to the board, not the table.
 */
export function DuelBoardPanel({ gs, slots, onClose }: { gs: DuelState; slots: SlotView[]; onClose: () => void }) {
  const skin = useSkin()
  const [reading, setReading] = useState<number | null>(null)
  const geo = useTableGeo()

  const slot = reading !== null ? gs.structure[reading] : null
  const card = slot ? CARDS[slot.cardId] : null
  if (card && slot && reading !== null) {
    const covering = slot.coveredBy.filter(j => !gs.structure[j].taken).length
    const back = () => setReading(null)
    return (
      <Panel title={card.name} onClose={back} maxHeight="92%" footer={<Btn label="Back to the board" onClick={back} />}>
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
  // the body is given the panel's whole height (92% of the screen, less its chrome) so nothing scrolls
  const body = Math.floor(geo.H * 0.92) - CHROME - geo.inset.bottom - 4
  const h3 = { ...skin.display, fontSize: 18, lineHeight: '22px', margin: '0 0 4px' }
  return (
    <Panel title={`Age ${AGE[gs.age]}: the board`} onClose={onClose} maxHeight="92%">
      <div style={{ height: body, display: 'flex', flexDirection: 'column' }}>
        <h3 style={h3}>Progress tokens in play</h3>
        {tokens.length ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 10 }}>
            {tokens.map(t => (
              <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ProgressBadge token={t} size={28} />
                <span style={{ fontSize: 14, lineHeight: '18px' }}><b>{t.name}</b> · {t.short}</span>
              </div>
            ))}
          </div>
        ) : <p style={{ margin: '0 0 10px', fontSize: 14 }}>None left: they’ve all been taken.</p>}

        <h3 style={h3}>The cards</h3>
        <p style={{ margin: '0 0 6px', fontSize: 13, lineHeight: '17px', color: skin.plateInkSoft }}>
          Ringed: you can take it now. Tap a face-up card to read it.
          {faceDown.length ? ` ${faceDown.length} still face down${faceDown.some(s => s.guild) ? `, ${faceDown.filter(s => s.guild).length} of them Guilds` : ''}.` : ''}
        </p>
        <Structure gs={gs} slots={slots} onRead={setReading} />
      </div>
    </Panel>
  )
}

/** The structure in the height left to it (measured), every card in its own place. */
function Structure({ gs, slots, onRead }: { gs: DuelState; slots: SlotView[]; onRead: (i: number) => void }) {
  const [ref, box] = useBox<HTMLDivElement>()
  const { cols, rows } = AGE_SPAN[gs.age]
  // the widest row fits across, and every row fits down
  const byWidth = (box.w - (cols - 1) * GAP) / cols
  const byHeight = (box.h - (rows - 1) * GAP) / rows / 1.4
  const W = Math.max(16, Math.floor(Math.min(92, byWidth, byHeight)))
  const H = Math.round(W * 1.4)
  const L = structureLayout(gs.age, W, H, GAP, H + GAP)
  return (
    <div ref={ref} style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {box.w > 0 && box.h > 0 && (
        <div style={{ position: 'relative', width: L.width, height: L.height }}>
          {slots.map((s, i) => {
            const at = L.slots[i]
            const place = { position: 'absolute' as const, left: at.left, top: at.top, width: W, height: H }
            const state = s.taken ? 'gone' : s.accessible ? 'open' : s.faceUp ? 'up' : 'down'
            if (!s.faceUp || !s.card || s.taken) return <span key={i} style={place}><MapCard age={gs.age} guild={s.guild} width={W} state={state} style={{ left: 0, top: 0 }} /></span>
            return (
              <button key={i} type="button" className="pg-focus" onClick={() => onRead(i)} aria-label={`${s.card.name}${s.accessible ? ', you can take it' : ', still covered'}. Read it`}
                style={{ ...place, padding: 0, border: 0, background: 'transparent', cursor: 'pointer' }}>
                <MapCard card={s.card} age={gs.age} width={W} state={state} style={{ left: 0, top: 0 }} />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
