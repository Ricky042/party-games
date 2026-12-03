// The game review on the DC end screen (War of Light and the base set, with the Champion hints or the move grades on):
// a strip in the hint strip's look (ink, the hint-blue top edge) with a sparkline of your win chance, opening a sheet
// with everyone's win chance over the game (the turning point marked), your three biggest mistakes, and your grades.
// All from this phone's own records (moveGrades.ts, winOdds.ts); nothing is read from or written to the room.
import { useEffect, useMemo, useState } from 'react'
import type { DcState } from '../../types/dc'
import { gradesOn } from '../../utils/dcLogic'
import { GRADE_KINDS, type GradeKind } from '../../utils/dc/ml/grades'
import { chartSeries, gradeCounts, topMistakes, turningPoint, type ChartSeries, type TurningPoint, type Mistake } from '../../utils/dc/review'
import { viewW } from '../../design/simulate'
import { BottomBar, PrimaryButton } from './BottomBar'
import { DcFrame } from './Frame'
import { GRADE_LOOK, GradeBadge } from './MoveGrade'
import { drainGradeBacklog, useMoveGrades } from './moveGrades'
import { color, font, onGround, radius, shadow } from './tokens'
import { useWinOdds } from './winOdds'

const BAD: readonly GradeKind[] = ['inaccuracy', 'mistake', 'miss', 'blunder']
const pct = (x: number) => (x > 0 && x < 0.01 ? '<1%' : Math.round(x * 100) + '%')

export interface Review {
  graded: boolean
  mistakes: Mistake[]
  /** Inaccuracy or worse, all of them */
  bad: number
  counts: Partial<Record<GradeKind, number>>
  series: ChartSeries | null
  /** anything to show */
  shown: boolean
}

/** What the review has for `me` in the ended room `st`; asks the grades let go on the way once. */
export function useReview(st: DcState | null | undefined, me: string): Review {
  const marks = useMoveGrades(st)
  const { points } = useWinOdds(st, false)
  const graded = !!st && gradesOn(st)
  useEffect(() => { if (graded && st) drainGradeBacklog(st) }, [graded, st?.roomCode, st?.createdAt]) // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => {
    const series = st && points.length >= 2 ? chartSeries(points, st.seatOrder, st.winners) : null
    const bad = marks.filter(m => BAD.includes(m.kind)).length
    return { graded, mistakes: topMistakes(marks), bad, counts: gradeCounts(marks), series, shown: (graded && marks.length > 0) || !!series }
  }, [marks, points, graded, st?.seatOrder, st?.winners, me]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** The rounds a turning point spans, in words. */
function roundsOf(tp: TurningPoint): string {
  const a = Math.floor(tp.x + 1e-9), b = Math.floor(tp.x2 + 1e-9)
  return a === b ? `round ${a}` : `rounds ${a} to ${b}`
}

/** Your line, small: the strip's sparkline. */
function Spark({ series, me }: { series: ChartSeries; me: string }) {
  const y = series.lines.find(l => l.id === me)?.y ?? []
  const W = 64, H = 22
  const x0 = series.x[0], x1 = series.x[series.x.length - 1]
  const px = (x: number) => (x1 > x0 ? ((x - x0) / (x1 - x0)) * (W - 4) + 2 : W / 2)
  const py = (v: number) => H - 2 - v * (H - 4)
  const d = y.map((v, i) => `${i ? 'L' : 'M'}${px(series.x[i]).toFixed(1)},${py(v).toFixed(1)}`).join('')
  return (
    <svg aria-hidden width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ flex: 'none' }}>
      <line x1={2} x2={W - 2} y1={py(0)} y2={py(0)} stroke="rgba(246,238,219,.25)" strokeWidth={1} />
      <path d={d} fill="none" stroke={color.hint} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

/** The strip between the rows and the footnote: tap for the review. */
export function GameReviewStrip({ review, me, onOpen }: { review: Review; me: string; onOpen: () => void }) {
  if (!review.shown) return null
  const what = review.graded ? (review.bad ? `${review.bad} ${review.bad === 1 ? 'mistake' : 'mistakes'}` : 'No mistakes') : 'Win chance'
  return (
    <button type="button" data-dc="gameReview" data-sfx="sheetOpen" onClick={onOpen} aria-label={`Your game: ${what}. Open the review`}
      style={{ flex: 'none', height: 44, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 10, padding: '0 10px 0 12px', background: color.ink, color: color.card,
        border: 0, borderTop: '2.5px solid ' + color.hint, borderRadius: radius.mini, boxShadow: shadow.tile, textAlign: 'left', cursor: 'pointer' }}>
      <span style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 10, letterSpacing: '.08em', color: color.mutedOnInk }}>YOUR GAME</span>
      <span style={{ flex: '1 1 0', minWidth: 0, fontFamily: font.body, fontWeight: 700, fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{what}</span>
      {review.series ? <Spark series={review.series} me={me} /> : null}
      <span style={{ flex: 'none', fontFamily: font.display, fontSize: 17, letterSpacing: '.04em', color: color.hint }}>REVIEW ›</span>
    </button>
  )
}

/** Everyone's win chance over the game: your line in ink, the others muted, the result last; the turning point marked,
 *  your mistakes as numbered dots on your line. Tap it to read a point. */
function OddsChart({ series, me, mistakes, nameOf, turnOfMistake, players }: {
  series: ChartSeries; me: string; mistakes: Mistake[]; nameOf: (id: string) => string; turnOfMistake: (m: Mistake) => number | null; players: number
}) {
  const W = Math.max(260, Math.min(viewW(), 560) - 24 - 4)
  const H = 150
  const pad = { l: 30, r: 40, t: 10, b: 20 }
  const x0 = series.x[0], x1 = series.x[series.x.length - 1]
  const px = (x: number) => pad.l + (x1 > x0 ? (x - x0) / (x1 - x0) : 0.5) * (W - pad.l - pad.r)
  const py = (v: number) => pad.t + (1 - v) * (H - pad.t - pad.b)
  const path = (y: number[]) => y.map((v, i) => `${i ? 'L' : 'M'}${px(series.x[i]).toFixed(1)},${py(v).toFixed(1)}`).join('')
  const mine = series.lines.find(l => l.id === me)
  const others = series.lines.filter(l => l.id !== me)
  const tp = turningPoint(series, me)
  const [at, setAt] = useState<number | null>(null)
  const yAt = (x: number) => {
    if (!mine) return 0
    const xs = series.x
    let i = xs.findIndex(v => v >= x)
    if (i < 0) i = xs.length - 1
    if (i === 0 || xs[i] === x) return mine.y[i]
    const f = (x - xs[i - 1]) / (xs[i] - xs[i - 1])
    return mine.y[i - 1] + f * (mine.y[i] - mine.y[i - 1])
  }
  const rounds: number[] = []
  for (let r = Math.ceil(x0); r <= Math.floor(x1); r++) rounds.push(r)
  const step = Math.max(1, Math.ceil(rounds.length / 8))
  const pick = (clientX: number, el: Element) => {
    const b = el.getBoundingClientRect()
    const x = ((clientX - b.left) / b.width) * W
    let best = 0
    series.x.forEach((v, i) => { if (Math.abs(px(v) - x) < Math.abs(px(series.x[best]) - x)) best = i })
    setAt(best)
  }
  const roundOf = (x: number) => Math.floor(x + 1e-9)
  const readout = at !== null ? (
    series.pid[at] === null ? 'The result: ' : `Round ${roundOf(series.x[at])}, ${series.pid[at] === me ? 'your turn' : nameOf(series.pid[at]!) + '’s turn'}: `
  ) + [mine, ...others].filter(Boolean).map(l => `${l!.id === me ? 'You' : nameOf(l!.id)} ${pct(l!.y[at])}`).join(', ') : null
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <svg role="img" aria-label={`Win chance over the game, ${players} players. ${tp ? `The turn: ${roundsOf(tp)}, you went from ${pct(tp.from)} to ${pct(tp.to)}.` : ''}`}
        width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ display: 'block', touchAction: 'pan-y', cursor: 'crosshair' }}
        onPointerDown={e => pick(e.clientX, e.currentTarget)} onPointerMove={e => { if (e.buttons) pick(e.clientX, e.currentTarget) }}>
        {/* the grid: 0, an even share, 100% */}
        {[0, 0.5, 1].map(v => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={py(v)} y2={py(v)} stroke={color.ink} strokeOpacity={v === 0 ? 0.35 : 0.12} strokeWidth={1} />
            <text x={pad.l - 5} y={py(v) + 3.5} textAnchor="end" fontFamily="'Archivo Narrow', system-ui, sans-serif" fontWeight={700} fontSize={10} fill={color.muted}>{Math.round(v * 100)}%</text>
          </g>
        ))}
        {rounds.filter((_, i) => i % step === 0).map(r => (
          <text key={r} x={px(r)} y={H - 6} textAnchor="middle" fontFamily="'Archivo Narrow', system-ui, sans-serif" fontWeight={700} fontSize={10} fill={color.muted}>R{r}</text>
        ))}
        {/* the turning point */}
        {tp ? <rect x={px(tp.x)} width={Math.max(1, px(tp.x2) - px(tp.x))} y={pad.t - 4} height={H - pad.b - pad.t + 4} fill={color.hint} opacity={0.12} /> : null}
        {tp ? <line x1={px(tp.x2)} x2={px(tp.x2)} y1={pad.t - 4} y2={H - pad.b} stroke={color.hint} strokeWidth={2} strokeDasharray="3 3" /> : null}
        {others.map(l => <path key={l.id} d={path(l.y)} fill="none" stroke={color.muted} strokeOpacity={0.45} strokeWidth={1.5} strokeLinejoin="round" />)}
        {mine ? <path d={path(mine.y)} fill="none" stroke={color.ink} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" /> : null}
        {/* the end of each line, named */}
        {mine ? <text x={W - pad.r + 4} y={py(mine.y[mine.y.length - 1]) + 4} fontFamily="'Bangers', system-ui, sans-serif" fontSize={13} letterSpacing=".04em" fill={color.ink}>YOU</text> : null}
        {/* your mistakes, numbered as their cards below */}
        {mistakes.map((m, i) => {
          const x = turnOfMistake(m)
          if (x === null || x < x0 || x > x1) return null
          return (
            <g key={i}>
              <circle cx={px(x)} cy={py(yAt(x))} r={7.5} fill={GRADE_LOOK[m.kind].bg} stroke={color.ink} strokeWidth={1.5} />
              <text x={px(x)} y={py(yAt(x)) + 3.6} textAnchor="middle" fontFamily="'Bangers', system-ui, sans-serif" fontSize={11} fill={GRADE_LOOK[m.kind].fg}>{i + 1}</text>
            </g>
          )
        })}
        {at !== null ? <line x1={px(series.x[at])} x2={px(series.x[at])} y1={pad.t} y2={H - pad.b} stroke={color.ink} strokeOpacity={0.5} strokeWidth={1} /> : null}
        {at !== null && mine ? <circle cx={px(series.x[at])} cy={py(mine.y[at])} r={4} fill={color.card} stroke={color.ink} strokeWidth={2} /> : null}
      </svg>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontFamily: font.body, fontWeight: 700, fontSize: 11.5, color: onGround.muted }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span aria-hidden style={{ width: 16, height: 2.5, background: color.ink, borderRadius: 2 }} />You</span>
        {others.length ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minWidth: 0 }}><span aria-hidden style={{ flex: 'none', width: 16, height: 1.5, background: color.muted, opacity: 0.45 }} />
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{others.map(l => nameOf(l.id)).join(', ')}</span></span> : null}
      </div>
      <div aria-live="polite" style={{ minHeight: 15, fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.ink }}>{readout ?? 'Tap the chart to read a turn.'}</div>
    </div>
  )
}

/** The review, over the end screen. */
export function GameReviewSheet({ st, me, review, onBack }: { st: DcState; me: string; review: Review; onBack: () => void }) {
  const n = st.seatOrder.length
  const nameOf = (id: string) => st.players[id]?.name ?? ''
  const series = review.series
  const tp = series ? turningPoint(series, me) : null
  // a mistake sits at its turn, in rounds as the chart's x
  const turnOfMistake = (m: Mistake) => (m.turn ? (m.turn - 1) / n + 1 : null)
  const kinds = GRADE_KINDS.filter(k => review.counts[k])
  const head = (text: string) => <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.08em', color: onGround.muted }}>{text}</div>
  return (
    <div data-dc="gameReviewSheet" style={{ position: 'fixed', inset: 0, zIndex: 43 }}>
      <DcFrame>
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', height: 30 }}>
          <div style={{ flex: 1, fontFamily: font.display, fontSize: 28, letterSpacing: '.04em' }}>YOUR GAME</div>
        </div>
        <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 6 }}>
          {series ? (
            <section style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 6, background: color.white, border: '2px solid ' + color.ink, borderRadius: radius.tile, boxShadow: shadow.tile, padding: '9px 10px 8px' }}>
              {head('WIN CHANCE, BY THE CHAMPION')}
              {tp ? (
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontFamily: font.display, fontSize: 18, letterSpacing: '.04em', color: color.ink }}>THE TURN</span>
                  <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 13.5 }}>
                    {roundsOf(tp)[0].toUpperCase() + roundsOf(tp).slice(1)}: {pct(tp.from)} → {pct(tp.to)}
                  </span>
                </div>
              ) : null}
              <OddsChart series={series} me={me} mistakes={review.mistakes} nameOf={nameOf} turnOfMistake={turnOfMistake} players={n} />
            </section>
          ) : null}
          {review.graded ? (
            <section style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {head(review.mistakes.length ? `YOUR ${review.mistakes.length === 1 ? 'BIGGEST MISTAKE' : `${review.mistakes.length} BIGGEST MISTAKES`}` : 'YOUR MOVES')}
              {review.mistakes.length ? review.mistakes.map((m, i) => (
                <div key={i} data-dc="reviewMistake" style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: color.card, border: '2px solid ' + color.ink, borderRadius: radius.tile, boxShadow: shadow.tile, padding: '8px 10px' }}>
                  <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                    <GradeBadge kind={m.kind} size={28} />
                    <span style={{ fontFamily: font.display, fontSize: 14, lineHeight: 1 }}>{i + 1}</span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                      <span style={{ fontFamily: font.display, fontSize: 17, letterSpacing: '.04em' }}>{GRADE_LOOK[m.kind].word}</span>
                      <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12, color: color.muted }}>Your turn {m.ownTurn}</span>
                    </div>
                    <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 13, lineHeight: 1.25 }}><b style={{ fontSize: 10.5, letterSpacing: '.08em', color: color.muted }}>YOU </b>{m.made}</div>
                    {m.champion ? <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 13, lineHeight: 1.25 }}><b style={{ fontSize: 10.5, letterSpacing: '.08em', color: color.muted }}>CHAMPION </b>{m.champion}</div> : null}
                    <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12, color: color.stamp }}>
                      −{Math.max(1, Math.round(m.winCost))}% win chance{m.powerCost !== null ? ` · −${(Math.round(m.powerCost * 10) / 10).toFixed(1)} Power` : ''}
                    </div>
                  </div>
                </div>
              )) : (
                <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 14, color: color.ink, background: color.card, border: '2px solid ' + color.ink, borderRadius: radius.tile, padding: '10px 12px' }}>
                  No mistakes found. Every move graded was Good or better.
                </div>
              )}
              {kinds.length ? (
                <div role="list" aria-label="Your grades" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 12px', paddingTop: 2 }}>
                  {kinds.map(k => (
                    <span role="listitem" key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontFamily: font.display, fontSize: 16 }}>
                      <GradeBadge kind={k} size={20} />{review.counts[k]}
                    </span>
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}
          <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 600, fontSize: 12, lineHeight: 1.3, color: onGround.muted }}>
            {series ? 'The win chance is the Champion bot’s guess from what everyone could see, averaged over a round. ' : ''}
            {review.graded ? 'Mistakes are ranked by how much win chance they cost against the best move the Champion found.' : ''}
          </div>
        </div>
        <BottomBar>
          <PrimaryButton sfx="back" onPress={onBack}>BACK</PrimaryButton>
        </BottomBar>
      </DcFrame>
    </div>
  )
}
