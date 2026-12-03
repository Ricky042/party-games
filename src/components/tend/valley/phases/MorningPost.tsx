// Tend "Valley Road": choosing two of the five task cards, the Morning post (SPEC.md group 7 screen 2, motion.html
// "Morning post"). Five cards in rows of three and two: the name bar in the first task's colour, the task tags (with
// the actions your upgrades give), a dashed divider, the condition with a tick when you already meet it, the reward on
// a paper strip. Chosen cards lift 12 px with a gold edge; "Take these two" calls onConfirm (chooseTasks), as the
// ledger look's TaskPicker does. The deal: the cards come off a deck one by one (360 ms settle, 40 ms apart), then each
// flips (its back squashes in 150 ms, the face opens in 150 ms). Reduced motion: they fade in face up.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { TendTask, TendTaskCard } from '../../../../types/tendData'
import type { TendSheet } from '../../../../types/tend'
import { TASK_CARD_BY_ID } from '../../../../utils/tend/tendRound'
import { conditionMet } from '../../../../utils/tend/tendConditions'
import { actionsFor, sheetMetrics } from '../../../../utils/tend/tendSheet'
import { conditionText } from '../../TaskCards'
import { useFrame } from '../../../lotr/frame'
import { GoodIcon } from '../icons/GoodIcon'
import { Gain, Tag, TASK_COLOR, TASK_ICON } from '../sheets/Sheets'
import { an, transient } from '../motion'
import { FAMILY, VR } from '../palette'
import { DEAL_MS, dealAt, flipAt } from '../../../../utils/tend/tendBeats'
import { tendAuto } from '../../sound'
import { bigBtn, PhaseFrame, SOFT, UI } from './PhaseFrame'

const PAPER = '#EFE2C8'

function Card({ card, sheet, w, h, on }: { card: TendTaskCard; sheet: TendSheet; w: number; h: number; on: boolean }) {
  const first = card.top.find((t): t is TendTask => typeof t === 'string')
  const head = first ? TASK_COLOR[first] : { bg: VR.gold, fg: VR.ink }
  const met = card.condition ? conditionMet(card, sheetMetrics(sheet)) : false
  const basic = !card.condition || !card.bottom
  return (
    <span style={{
      width: w, height: h, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', borderRadius: 12, overflow: 'hidden', background: '#fff', textAlign: 'left',
      border: `1.5px solid ${VR.ink}`, boxShadow: on ? `0 0 0 3px ${VR.gold}, 0 10px 0 rgba(35,32,47,.28)` : `0 4px 0 ${VR.ink}`,
    }}>
      <span style={{ flex: 'none', minHeight: 34, padding: '4px 8px', display: 'flex', alignItems: 'center', background: head.bg, color: head.fg, borderBottom: `1.5px solid ${VR.ink}`, fontWeight: 800, fontSize: 14, lineHeight: 1.1 }}>{card.name}</span>
      <span style={{ flex: 1, minHeight: 0, padding: '6px 6px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: basic ? 8 : 4 }}>
        {/* a basic card has one task and no bottom half: its mark fills the face */}
        {basic && (
          <span aria-hidden style={{ width: 54, height: 54, borderRadius: 27, background: first ? TASK_COLOR[first].bg : PAPER, border: `1.5px solid ${VR.ink}`, display: 'grid', placeItems: 'center', boxShadow: `0 3px 0 rgba(35,32,47,.25)` }}>
            <span style={{ width: 40, height: 40, borderRadius: 20, background: 'rgba(255,248,232,.9)', display: 'grid', placeItems: 'center' }}>
              <GoodIcon id={first ? TASK_ICON[first] : 'coin'} size={30} label="" />
            </span>
          </span>
        )}
        {card.top.map((t, k) => (
          <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, maxWidth: '100%' }}>
            {typeof t === 'string' ? <Tag t={t} n={actionsFor(sheet, t, false)} /> : <Gain gain={t.gain} />}
            {k < card.top.length - 1 && <span style={{ fontWeight: 800, fontSize: 12, color: SOFT }}>or</span>}
          </span>
        ))}
      </span>
      {card.condition && card.bottom && (
        <>
          <span style={{ flex: 'none', borderTop: '2px dashed rgba(35,32,47,.35)', padding: '5px 6px', display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700, fontSize: 12, lineHeight: 1.1 }}>
            <i aria-hidden style={{ width: 17, height: 17, borderRadius: '50%', border: `2px solid ${VR.ink}`, boxSizing: 'border-box', flex: 'none', display: 'grid', placeItems: 'center', fontStyle: 'normal', fontSize: 10, fontWeight: 800, background: met ? FAMILY.farm : 'transparent' }}>{met ? '✓' : ''}</i>
            <span style={{ minWidth: 0 }}>{conditionText(card.condition)}</span>
          </span>
          <span style={{ flex: 'none', minHeight: 32, background: PAPER, borderTop: `1.5px solid ${VR.ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2px 4px' }}><Gain gain={card.bottom} /></span>
        </>
      )}
      {basic && (
        <>
          <span style={{ flex: 'none', borderTop: '2px dashed rgba(35,32,47,.35)', padding: '5px 6px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 12, lineHeight: 1.1, color: SOFT }}>No condition</span>
          <span style={{ flex: 'none', minHeight: 32, background: PAPER, borderTop: `1.5px solid ${VR.ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2px 4px', fontWeight: 800, fontSize: 12, color: SOFT }}>Basic card</span>
        </>
      )}
    </span>
  )
}

/** A card's back: plum with a cream inset and the sprout. */
function Back({ w, h }: { w: number; h: number }) {
  return (
    <span style={{
      position: 'absolute', inset: 0, width: w, height: h, boxSizing: 'border-box', borderRadius: 12, border: `1.5px solid ${VR.ink}`, boxShadow: `0 4px 0 ${VR.ink}`,
      background: `repeating-linear-gradient(135deg, ${FAMILY.wood} 0 8px, #6A3E5C 8px 16px)`, display: 'grid', placeItems: 'center',
    }}>
      <span style={{ width: w - 18, height: h - 18, borderRadius: 8, border: `2px solid ${VR.cream}`, display: 'grid', placeItems: 'center' }}>
        <span style={{ width: 44, height: 44, borderRadius: 22, background: VR.cream, display: 'grid', placeItems: 'center' }}><GoodIcon id="sprout" size={30} label="" /></span>
      </span>
    </span>
  )
}

export function MorningPost({ faceUp, round, sheet, onConfirm, onExit, exitLabel, extra }: {
  faceUp: string[]; round: number; sheet: TendSheet; onConfirm: (ids: string[]) => void; onExit: () => void; exitLabel: string; extra?: ReactNode
}) {
  const fr = useFrame()
  const [sel, setSel] = useState<string[]>([])
  const cards = faceUp.map((id) => TASK_CARD_BY_ID[id]).filter(Boolean)
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 2 ? [s[1], id] : [...s, id]))
  const gap = 8
  const w = Math.min(fr.big ? 132 : 122, Math.floor((fr.W - 24 - gap * 2) / 3))
  const h = fr.c ? 196 : fr.big ? 224 : 208
  const area = useRef<HTMLDivElement>(null)

  // the deal and the flip, once
  useLayoutEffect(() => {
    const root = area.current
    if (!root) return
    tendAuto('deal', `deal:${round}:${faceUp.join(',')}`)
    const box = root.getBoundingClientRect()
    root.querySelectorAll<HTMLElement>('[data-deal]').forEach((el, n) => {
      const r = el.getBoundingClientRect()
      const dx = box.left + box.width / 2 - (r.left + r.width / 2), dy = box.top - 30 - (r.top + r.height / 2)
      transient(an(el, [
        { transform: `translate(${dx}px,${dy}px) rotate(${(n - 2) * 5}deg) scale(.8)`, opacity: 0 },
        { transform: `translate(${dx}px,${dy}px) rotate(${(n - 2) * 5}deg) scale(.8)`, opacity: 1, offset: 0.12 },
        { transform: 'none', opacity: 1 },
      ], DEAL_MS, dealAt(n), 'settle'))
      an(el.querySelector('[data-back]'), [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], 150, flipAt(n), 'in', { keep: true })
      transient(an(el.querySelector('[data-face]'), [{ transform: 'scaleX(0)' }, { transform: 'none' }], 150, flipAt(n) + 150, 'settle'))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const rows = [cards.slice(0, 3), cards.slice(3)]
  return (
    <PhaseFrame round={round} title={`Round ${round}`} sub="Choose 2 task cards" step="choose" onExit={onExit} exitLabel={exitLabel} extra={extra}
      foot={<button type="button" data-tend="take" data-sfx="tasksTaken" disabled={sel.length !== 2} onClick={() => onConfirm(sel)} style={bigBtn('ink', sel.length !== 2)}>{sel.length === 2 ? 'Take these two' : `Pick ${2 - sel.length} more`}</button>}>
      <div ref={area} style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingTop: 12, alignItems: 'center', justifyContent: 'center', minHeight: '100%', boxSizing: 'border-box' }}>
        {rows.map((row, ri) => row.length > 0 && (
          <div key={ri} style={{ display: 'flex', gap, justifyContent: 'center' }}>
            {row.map((c, i) => {
              const on = sel.includes(c.id)
              return (
                <button key={`${c.id}-${ri * 3 + i}`} type="button" data-tend={`task:${c.id}`} data-deal data-sfx={on ? 'unselect' : 'select'} aria-pressed={on} aria-label={`${c.name}${on ? ', chosen' : ''}`} onClick={() => toggle(c.id)} style={{
                  appearance: 'none', position: 'relative', width: w, height: h, padding: 0, border: 0, background: 'none', cursor: 'pointer', fontFamily: UI, color: VR.ink,
                }}>
                  <span style={{ display: 'block', transform: on ? 'translateY(-12px)' : 'none', transition: 'transform 220ms cubic-bezier(.2,.8,.2,1)' }}>
                    <span data-face style={{ display: 'block' }}><Card card={c} sheet={sheet} w={w} h={h} on={on} /></span>
                    <span data-back aria-hidden style={{ position: 'absolute', inset: 0, transform: 'scaleX(0)' }}><Back w={w} h={h} /></span>
                  </span>
                </button>
              )
            })}
          </div>
        ))}
        <div style={{ fontSize: 13, fontWeight: 700, textAlign: 'center', color: VR.ink }}>A tick means you already meet the card’s condition.</div>
      </div>
    </PhaseFrame>
  )
}
