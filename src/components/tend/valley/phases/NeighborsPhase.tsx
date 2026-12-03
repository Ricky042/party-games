// Tend "Valley Road": the neighbor phase (SPEC.md group 7 screen 1). Gifts first: each card a neighbor gave you, with
// a "Take …" button per good it offers (one is chosen; "Take the gift" claims them all). Then your cards: the one you
// hold beside each neighbor track (Swap for a new one), or, with one place empty, two drawn cards to keep one of.
// "Done with neighbors" stays dim until the gifts are taken and both places are filled. Same props and moves as the
// ledger look's NeighborPhase (claimGifts, drawOffer, pickOffer, swapCard, finishNeighbor through TendGameScreen).
import { useState, type ReactNode } from 'react'
import { NEIGHBOR_CARD_BY_ID, type NeighborSide } from '../../../../utils/tend/tendNeighbors'
import type { NeighborPhaseProps } from '../../NeighborCards'
import { goodName } from '../../Goods'
import { GoodIcon } from '../icons/GoodIcon'
import { useFrame } from '../../../lotr/frame'
import { TINT, VR } from '../palette'
import { bigBtn, label, PhaseFrame, SOFT, UI } from './PhaseFrame'

const PAPER = '#EFE2C8'
const BONUS_TINT = { 1: TINT.fish, 2: TINT.social } as const

/** A neighbor card: a header, the good (or two with "or") with names, the bonus foot. */
export function NbCard({ id, head, width, height, onClick, picked }: { id: string; head: string; width: number; height: number; onClick?: () => void; picked?: boolean }) {
  const card = NEIGHBOR_CARD_BY_ID[id]
  if (!card) return null
  const icon = card.items.length > 1 ? Math.round(Math.max(22, Math.min(30, (height - 124) / 2))) : 36
  const body: ReactNode = (
    <>
      <span style={{ height: 26, display: 'grid', placeItems: 'center', background: PAPER, borderBottom: `1.5px solid ${VR.ink}`, fontSize: 12, fontWeight: 800, letterSpacing: '.06em', textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', padding: '0 4px' }}>{head}</span>
      <span style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, padding: '4px 4px', textAlign: 'center', fontWeight: 700, fontSize: 12, lineHeight: 1.12 }}>
        {card.items.map((it, k) => (
          <span key={it} style={{ display: 'contents' }}>
            {k > 0 && <span style={{ fontWeight: 800, color: SOFT }}>or</span>}
            <GoodIcon id={it} size={icon} label="" />
            <span>{goodName(it)}</span>
          </span>
        ))}
      </span>
      <span style={{ height: 28, display: 'grid', placeItems: 'center', background: BONUS_TINT[card.bonus], borderTop: `1.5px solid ${VR.ink}`, fontWeight: 800, fontSize: 13 }}>Bonus {card.bonus}</span>
    </>
  )
  const style = {
    appearance: 'none' as const, width, height, flex: 'none' as const, boxSizing: 'border-box' as const, padding: 0, borderRadius: 12, overflow: 'hidden', background: '#fff', color: VR.ink,
    border: `1.5px solid ${VR.ink}`, boxShadow: picked ? `0 0 0 3px ${VR.gold}, 0 4px 0 ${VR.ink}` : `0 4px 0 ${VR.ink}`, display: 'flex', flexDirection: 'column' as const, fontFamily: UI, textAlign: 'center' as const,
  }
  return onClick
    ? <button type="button" data-tend="keep" data-sfx="keep" onClick={onClick} aria-label={`Keep: ${card.items.map(goodName).join(' or ')}, bonus ${card.bonus}`} style={{ ...style, cursor: 'pointer' }}>{body}</button>
    : <div role="img" aria-label={`${head}: ${card.items.map(goodName).join(' or ')}, bonus ${card.bonus}`} style={style}>{body}</div>
}

function Empty({ text, width, height }: { text: string; width: number; height: number }) {
  return <div style={{ width, height, flex: 'none', boxSizing: 'border-box', borderRadius: 12, border: '2px dashed rgba(35,32,47,.4)', display: 'grid', placeItems: 'center', padding: 8, textAlign: 'center', fontSize: 13, fontWeight: 700, color: SOFT }}>{text}</div>
}

const quiet = (off: boolean) => ({
  appearance: 'none' as const, height: 44, padding: '0 14px', borderRadius: 12, border: `1.5px solid ${VR.ink}`, background: VR.cream, color: VR.ink, fontFamily: UI, fontWeight: 800, fontSize: 15,
  cursor: off ? 'default' : 'pointer', opacity: off ? 0.42 : 1, boxShadow: off ? 'none' : `0 3px 0 ${VR.ink}`, flex: 'none' as const,
})

export function NeighborsPhase(p: NeighborPhaseProps & {
  onExit: () => void; exitLabel: string; extra?: ReactNode
  /** Seat names beside you, when the table is known. */
  names?: Partial<Record<NeighborSide, string>>
}) {
  const fr = useFrame()
  const [choices, setChoices] = useState<Partial<Record<NeighborSide, string>>>({})
  const emptyIdx = p.hand.findIndex((c) => !c)
  const canFinish = !p.pending.length && !p.offer.length && (p.final || emptyIdx < 0 || p.deckEmpty)
  const cw = Math.min(fr.big ? 128 : 116, Math.floor((fr.W - 24 - 16) / 3))
  const ch = fr.big ? 184 : 176
  const sideName = (s: NeighborSide) => p.names?.[s]
  const from = (s: NeighborSide) => `${s === 'left' ? 'your left neighbor' : 'your right neighbor'}${sideName(s) ? `, ${sideName(s)}` : ''}`
  const gifts = p.round > 1 || p.final

  return (
    <PhaseFrame round={p.round} title={p.final ? 'Last neighbors' : `Round ${p.round}`} sub={p.final ? 'Take your gifts, then the game is scored' : `Season ${p.round < 6 ? 1 : p.round < 10 ? 2 : 3} · neighbors`}
      step={p.final ? null : 'neighbors'} onExit={p.onExit} exitLabel={p.exitLabel} extra={p.extra}
      foot={<button type="button" data-tend="nbDone" data-sfx="nbDone" disabled={!canFinish} onClick={p.onFinish} style={bigBtn('ink', !canFinish)}>{p.final ? 'Done' : 'Done with neighbors'}</button>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {gifts && p.pending.map((g) => {
          const card = NEIGHBOR_CARD_BY_ID[g.card]
          if (!card) return null
          const chosen = choices[g.side] ?? card.items[0]
          return (
            <section key={g.side + g.card}>
              <div style={label}>A gift from {from(g.side)}</div>
              <div style={{ display: 'flex', gap: 12, marginTop: 8, alignItems: 'stretch' }}>
                <NbCard id={g.card} head={`From ${sideName(g.side) ?? g.side}`} width={cw} height={ch} />
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8, justifyContent: 'center' }}>
                  {card.items.map((it) => {
                    const on = chosen === it
                    return (
                      <button key={it} type="button" data-sfx="select" aria-pressed={on} onClick={() => setChoices({ ...choices, [g.side]: it })} style={{
                        appearance: 'none', minHeight: 52, borderRadius: 12, border: `1.5px solid ${VR.ink}`, background: on ? VR.ink : VR.cream, color: on ? VR.cream : VR.ink,
                        fontFamily: UI, fontWeight: 800, fontSize: 15, display: 'flex', alignItems: 'center', gap: 10, padding: '0 12px', cursor: 'pointer', textAlign: 'left',
                        boxShadow: `0 3px 0 ${on ? 'rgba(35,32,47,.45)' : VR.ink}`,
                      }}>
                        <span style={{ width: 30, height: 30, borderRadius: 15, background: VR.cream, display: 'grid', placeItems: 'center', flex: 'none' }}><GoodIcon id={it} size={24} label="" /></span>
                        <span style={{ minWidth: 0 }}>Take {goodName(it)}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </section>
          )
        })}
        {gifts && p.pending.length > 0 && (
          <button type="button" data-tend="claim" data-sfx="claimGifts" onClick={() => { p.onClaim(choices); setChoices({}) }} style={{ ...bigBtn('go'), height: 48, fontSize: 16 }}>
            {p.pending.length === 1 ? 'Take the gift' : `Take both gifts`}
          </button>
        )}
        {gifts && !p.pending.length && <div style={{ fontSize: 14, fontWeight: 700, color: SOFT }}>No gifts for you this round.</div>}

        {!p.final && (
          <section>
            <div style={label}>{p.offer.length ? `Your cards · draw two, keep one for the ${emptyIdx === 0 ? 'left' : 'right'}` : 'Your cards'}</div>
            <div style={{ display: 'flex', gap: 8, marginTop: 8, justifyContent: 'flex-start' }}>
              {p.offer.length > 0
                ? (
                  <>
                    {p.hand.map((c, i) => (c ? <NbCard key={i} id={c} head={`${i === 0 ? 'Left' : 'Right'} · held`} width={cw} height={ch} /> : null))}
                    {p.offer.map((c, i) => <NbCard key={c + i} id={c} head="Keep?" width={cw} height={ch} onClick={() => p.onPick(c)} />)}
                  </>
                )
                : (['left', 'right'] as const).map((side, i) => (
                  <div key={side} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {p.hand[i]
                      ? <NbCard id={p.hand[i]} head={`${side === 'left' ? 'Left' : 'Right'} · held`} width={cw} height={ch} />
                      : <Empty text={i === emptyIdx ? `${side === 'left' ? 'Left' : 'Right'}: draw a card` : 'Empty'} width={cw} height={ch} />}
                    {p.hand[i] && p.round > 1 && <button type="button" data-tend={`swap:${side}`} data-sfx="swap" disabled={p.deckEmpty} onClick={() => p.onSwap(side)} style={{ ...quiet(p.deckEmpty), width: cw }}>Swap</button>}
                  </div>
                ))}
            </div>
            <div style={{ marginTop: 10, fontSize: 13, fontWeight: 600, lineHeight: 1.3, color: VR.ink }}>
              {p.offer.length
                ? 'Tap one of the two to keep it. The other is discarded.'
                : emptyIdx >= 0
                  ? 'Cards ask your neighbors for goods. Give one away later and you cross boxes on its track.'
                  : p.round > 1 ? 'Don’t want a card? Swap it for a new one.' : 'Both places are filled.'}
            </div>
            {!p.offer.length && emptyIdx >= 0 && (
              <button type="button" data-tend="nbDraw" data-sfx="draw" disabled={p.deckEmpty} onClick={p.onDraw} style={{ ...bigBtn('gold', p.deckEmpty), height: 48, fontSize: 16, marginTop: 10 }}>
                Draw two for your {emptyIdx === 0 ? 'left' : 'right'} neighbor
              </button>
            )}
          </section>
        )}
      </div>
    </PhaseFrame>
  )
}
