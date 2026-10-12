import { useLayoutEffect, useRef, useState } from 'react'
import type { DuelState } from '../types/duel'
import type { SlotView } from '../components/duel/view'
import { BackCard, FrontCard, FRONT_RATIO, LiftedCard } from '../components/duel/Faces'
import { ProgressBadge } from '../components/duel/CityView'
import { Btn, Panel, useSkin } from '../components/duel/Scene'
import { structureLayout } from '../components/duel/shapes'
import { CARDS, PROGRESS } from '../data/duelCards'
import { cardPrice, costViewOf } from '../utils/duelLogic'

const AGE = ['', 'I', 'II', 'III']
/** Cards in the board view: the front row's smallest readable size, laid out as the structure but not overlapping. */
const W = 92
const H = Math.round(W * FRONT_RATIO)
const GAP = 8

/**
 * The board, large (opened by tapping the small map on the table): the progress tokens in play, and the Age's
 * structure with every card in its own place, row by row and column by column, so you can tell which is which.
 * Face-up cards show their price for you; tap one to read it in full (and how many cards still cover it).
 * The rows don't overlap here as they do on the table, so every face-up card can be read; it scrolls both ways.
 */
export function DuelBoardPanel({ gs, me, slots, onClose }: { gs: DuelState; me: string; slots: SlotView[]; onClose: () => void }) {
  const skin = useSkin()
  const [reading, setReading] = useState<number | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const L = structureLayout(gs.age, W, H, GAP, H + 12)
  // start with the structure centred across (its widest row is wider than the phone)
  useLayoutEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2
  }, [reading])

  const slot = reading !== null ? gs.structure[reading] : null
  const card = slot ? CARDS[slot.cardId] : null
  if (card && slot && reading !== null) {
    const covering = slot.coveredBy.filter(j => !gs.structure[j].taken).length
    return (
      <Panel title={card.name} onClose={onClose} maxHeight="92%" footer={<Btn label="Back to the board" onClick={() => setReading(null)} />}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '4px 0' }}>
          <LiftedCard card={card} width={196} />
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
        Each card in its place. Ringed: you can take it now. Tap a face-up card to read it.
        {faceDown.length ? ` ${faceDown.length} still face down${faceDown.some(s => s.guild) ? `, ${faceDown.filter(s => s.guild).length} of them Guilds` : ''}.` : ''}
      </p>
      <div ref={scroller} style={{ overflow: 'auto', margin: '0 -16px', padding: '8px 16px 12px' }}>
        <div style={{ position: 'relative', width: L.width, height: L.height, margin: '0 auto' }}>
          {slots.map((s, i) => {
            const at = L.slots[i]
            const box = { position: 'absolute' as const, left: at.left, top: at.top, width: W, height: H }
            if (s.taken) return <span key={i} aria-hidden style={{ ...box, borderRadius: 10, boxShadow: `inset 0 0 0 1.5px ${skin.plateEdge}`, opacity: 0.5 }} />
            if (!s.faceUp || !s.card) return <span key={i} style={box}><BackCard age={gs.age} guild={s.guild} width={W} /></span>
            return (
              <span key={i} style={box}>
                <FrontCard card={s.card} width={W} selected={s.accessible} cost={costViewOf(gs, me, cardPrice(gs, me, s.card))} onClick={() => setReading(i)} />
              </span>
            )
          })}
        </div>
      </div>
    </Panel>
  )
}
