// Tend's neighbor cards on screen, and the neighbor phase that opens every round: take the gifts your neighbors gave you,
// then fill (or swap) the card beside each neighbor track. Presentational; screens/TendGameScreen wires the moves.
import { useState, type ReactNode } from 'react'
import { NEIGHBOR_CARD_BY_ID, type NeighborSide } from '../../utils/tend/tendNeighbors'
import { GoodChip, goodName } from './Goods'
import { TEND, TEND_FONT } from './theme'

const BONUS_COLOR = { 1: '#3F7FBF', 2: '#C25D8A' } as const

/** One neighbor card: the good it asks for (two with an OR) over its bonus. `choose` lets you pick one side of an OR. */
export function NeighborCardView({ id, onClick, picked, choose, onChoose, label, small }: {
  id: string; onClick?: () => void; picked?: boolean; choose?: string; onChoose?: (item: string) => void; label?: string; small?: boolean
}) {
  const card = NEIGHBOR_CARD_BY_ID[id]
  if (!card) return null
  const size = small ? 28 : 34
  const body = (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: size + 4 }}>
        {card.items.map((it, i) => {
          const on = choose === it
          const chip = (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '2px 6px 2px 2px', borderRadius: 999, border: `2px solid ${onChoose ? (on ? TEND.leafDeep : 'transparent') : 'transparent'}`, background: onChoose && on ? '#DCEBCF' : 'transparent' }}>
              <GoodChip id={it} size={size} />
              <span style={{ fontSize: small ? 11 : 12, fontWeight: 700, lineHeight: 1.1, maxWidth: 76, textAlign: 'left' }}>{goodName(it)}</span>
            </span>
          )
          return (
            <span key={it} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              {i > 0 && <b style={{ fontSize: 11, color: TEND.inkSoft }}>OR</b>}
              {onChoose
                ? <button type="button" aria-pressed={on} aria-label={`Take ${goodName(it)}`} onClick={() => onChoose(it)} style={{ appearance: 'none', border: 0, background: 'none', padding: 0, cursor: 'pointer', color: TEND.ink, fontFamily: TEND_FONT.ui }}>{chip}</button>
                : chip}
            </span>
          )
        })}
      </div>
      <div style={{ marginTop: 6, display: 'flex', justifyContent: 'center' }}>
        <span style={{ padding: '2px 10px', borderRadius: 999, background: BONUS_COLOR[card.bonus], color: '#fff', fontSize: 11, fontWeight: 800, letterSpacing: '.06em', textTransform: 'uppercase' }}>Bonus {card.bonus}</span>
      </div>
    </>
  )
  const style = {
    appearance: 'none', textAlign: 'center', width: '100%', boxSizing: 'border-box', padding: '8px 8px', borderRadius: 12, background: TEND.paper, color: TEND.ink,
    border: `${picked ? 3 : 1.5}px solid ${picked ? TEND.mint : TEND.paperRule}`, fontFamily: TEND_FONT.ui, display: 'block', position: 'relative',
  } as const
  return (
    <div style={{ minWidth: 0 }}>
      {label && <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.12em', textTransform: 'uppercase', color: TEND.paperTextSoft, marginBottom: 4 }}>{label}</div>}
      {onClick
        ? <button type="button" onClick={onClick} aria-pressed={picked} aria-label={`Neighbor card: ${card.items.map(goodName).join(' or ')}`} style={{ ...style, cursor: 'pointer', minHeight: 64 }}>{body}</button>
        : <div style={style}>{body}</div>}
    </div>
  )
}

const SIDES: Array<{ side: NeighborSide; idx: 0 | 1; name: string }> = [{ side: 'left', idx: 0, name: 'Left neighbor' }, { side: 'right', idx: 1, name: 'Right neighbor' }]

function Heading({ children, note }: { children: ReactNode; note?: string }) {
  return (
    <div>
      <div style={{ fontFamily: TEND_FONT.display, fontWeight: 700, fontSize: 18 }}>{children}</div>
      {note && <div style={{ fontSize: 12, fontWeight: 600, color: TEND.paperTextSoft, lineHeight: 1.3 }}>{note}</div>}
    </div>
  )
}

function Action({ children, onClick, disabled, kind = 'mint' }: { children: ReactNode; onClick: () => void; disabled?: boolean; kind?: 'mint' | 'quiet' }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} style={{
      appearance: 'none', minHeight: 44, padding: '0 14px', borderRadius: 10, cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.45 : 1,
      fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 14, border: kind === 'mint' ? 0 : `1.5px solid ${TEND.fieldEdge}`,
      background: kind === 'mint' ? TEND.mint : TEND.fieldRaised, color: kind === 'mint' ? TEND.field : TEND.paperText,
    }}>{children}</button>
  )
}

export interface NeighborPhaseProps {
  round: number
  /** Round 13, the extra phase after the last round: only the gifts are taken. */
  final: boolean
  hand: string[]
  offer: string[]
  pending: Array<{ side: NeighborSide; card: string }>
  /** Nothing left to draw (the deck and discard are both empty). */
  deckEmpty: boolean
  /** The goods go straight into the player's tray. */
  onClaim: (choices: Partial<Record<NeighborSide, string>>) => void
  onDraw: () => void
  onPick: (card: string) => void
  onSwap: (side: NeighborSide) => void
  onFinish: () => void
}

export function NeighborPhase(p: NeighborPhaseProps) {
  const [choices, setChoices] = useState<Partial<Record<NeighborSide, string>>>({})
  const emptyIdx = p.hand.findIndex((c) => !c)
  const canFinish = !p.pending.length && !p.offer.length && (p.final || emptyIdx < 0 || p.deckEmpty)
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 8, padding: '0 10px 10px' }}>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12, WebkitOverflowScrolling: 'touch' }}>
        <Heading note={p.final ? 'The last round is over. Take any gifts your neighbors gave you, then the game is scored.' : p.round === 1 ? 'Draw two cards for each track and keep one. Cards ask your neighbors for goods; give one away and you cross boxes on its track.' : undefined}>
          {p.final ? 'Final neighbor phase' : `Neighbor phase · round ${p.round}`}
        </Heading>

        {p.round > 1 && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Heading note={p.pending.length ? 'Take one good from each card.' : undefined}>{p.pending.length ? 'Gifts for you' : 'No gifts for you'}</Heading>
            {p.pending.map((g) => (
              <NeighborCardView key={g.side + g.card} id={g.card} label={g.side === 'left' ? 'From your left neighbor' : 'From your right neighbor'}
                choose={choices[g.side] ?? NEIGHBOR_CARD_BY_ID[g.card]?.items[0]} onChoose={(it) => setChoices({ ...choices, [g.side]: it })} />
            ))}
            {p.pending.length > 0 && <Action onClick={() => { p.onClaim(choices); setChoices({}) }}>Take {p.pending.length === 1 ? 'the gift' : `${p.pending.length} gifts`}</Action>}
          </section>
        )}

        {!p.final && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Heading note={p.round > 1 ? 'Don’t want a card? Swap it for a new one.' : undefined}>Your cards</Heading>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {SIDES.map(({ side, idx, name }) => p.hand[idx]
                ? (
                  <div key={side} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <NeighborCardView id={p.hand[idx]} label={name} small />
                    {p.round > 1 && !p.offer.length && <Action kind="quiet" disabled={p.deckEmpty} onClick={() => p.onSwap(side)}>Swap</Action>}
                  </div>
                )
                : (
                  <div key={side}>
                    <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.12em', textTransform: 'uppercase', color: TEND.paperTextSoft, marginBottom: 4 }}>{name}</div>
                    <div style={{ minHeight: 92, borderRadius: 12, border: `2px dashed ${TEND.fieldEdge}`, display: 'grid', placeItems: 'center', color: TEND.paperTextSoft, fontSize: 13, fontWeight: 700 }}>{idx === emptyIdx ? 'Choose a card' : 'Empty'}</div>
                  </div>
                ))}
            </div>
            {p.offer.length > 0 && (
              <>
                <Heading note={`Keep one for your ${emptyIdx === 0 ? 'left' : 'right'} neighbor. The other is discarded.`}>Draw two, keep one</Heading>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {p.offer.map((c, i) => <NeighborCardView key={c + i} id={c} onClick={() => p.onPick(c)} small />)}
                </div>
              </>
            )}
            {!p.offer.length && emptyIdx >= 0 && <Action disabled={p.deckEmpty} onClick={p.onDraw}>Draw two for your {emptyIdx === 0 ? 'left' : 'right'} neighbor</Action>}
          </section>
        )}
      </div>
      <button type="button" disabled={!canFinish} onClick={p.onFinish} style={{
        appearance: 'none', minHeight: 48, borderRadius: 12, border: 0, cursor: canFinish ? 'pointer' : 'default', opacity: canFinish ? 1 : 0.45,
        background: TEND.mint, color: TEND.field, fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 15,
      }}>{p.final ? 'Done' : p.round === 1 ? 'Start the round' : 'On to tasks'}</button>
    </div>
  )
}
