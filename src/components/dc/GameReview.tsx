// The game review on the DC end screen (War of Light and the base set, every game): a strip in the hint strip's look
// (ink, the hint-blue top edge) with a sparkline of your win chance (or your Power), opening a sheet with everyone's win
// chance over the game (the turning point marked) and your three biggest mistakes when the hints or the grades were on,
// and always the game in numbers (everyone's Power by round, your best turn, Super-Villains beaten, cards bought) and
// the full log. All from this phone's own records (moveGrades.ts, winOdds.ts, fullLog.ts); nothing is read from or
// written to the room. The same sheet opens a past game from the history (PastDcGame.tsx).
import { useEffect, useMemo, useState } from 'react'
import type { DcLogEntry, DcState } from '../../types/dc'
import { netSetOf } from '../../utils/dc/ml/moment'
import { GRADE_KINDS } from '../../utils/dc/ml/grades'
import { buildReview, turningPoint, type ChartSeries, type Mistake, type Review, type ReviewMove, type TurningPoint } from '../../utils/dc/review'
import { viewH, viewW } from '../../design/simulate'
import { BottomBar, PrimaryButton, SecondaryButton } from './BottomBar'
import { DcFrame } from './Frame'
import { GRADE_LOOK, GradeBadge } from './MoveGrade'
import { drainGradeBacklog, reviewOn, useGradeProgress, useMoveGrades } from './moveGrades'
import { color, font, onGround, radius, shadow } from './tokens'
import { useWinOdds } from './winOdds'

export type { Review }

const pct = (x: number) => (x > 0 && x < 0.01 ? '<1%' : Math.round(x * 100) + '%')
const NO_LOG: readonly DcLogEntry[] = []

/** What the review has for `me` in the ended room `st`, with this phone's whole log; asks the grades let go on the way
 *  once. Nothing outside the sets with a Champion net (War of Light and the plain base set). */
export function useReview(st: DcState | null | undefined, me: string, log: readonly DcLogEntry[] = NO_LOG): Review {
  const marks = useMoveGrades(st)
  const { points } = useWinOdds(st, false)
  // every move is graded in these sets: live with the host's MOVE GRADES on, else all at once here, at the end
  const graded = !!st && reviewOn(st)
  const ours = !!st && !!netSetOf(st)
  const progress = useGradeProgress()
  useEffect(() => { if (graded && st) drainGradeBacklog(st) }, [graded, st?.roomCode, st?.createdAt]) // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => {
    const r = buildReview(marks, points, st?.seatOrder ?? [], st?.winners, graded, ours ? log : NO_LOG, me)
    return progress.left > 0 ? { ...r, grading: progress, shown: true } : r
  }, [marks, points, graded, ours, log, st?.seatOrder, st?.winners, me, progress])
}

/** The rounds a turning point spans, in words. */
function roundsOf(tp: TurningPoint): string {
  const a = Math.floor(tp.x + 1e-9), b = Math.floor(tp.x2 + 1e-9)
  return a === b ? `round ${a}` : `rounds ${a} to ${b}`
}

/** A round number to set a Power axis to: the most made, up to the next 5. */
export const powerMax = (s: ChartSeries) => Math.max(5, Math.ceil(Math.max(0, ...s.lines.flatMap(l => l.y.filter(Number.isFinite))) / 5) * 5)

/** A line's path, broken where it has no value (NaN). */
function pathOf(xs: number[], y: number[], px: (x: number) => number, py: (v: number) => number): string {
  let d = '', on = false
  y.forEach((v, i) => {
    if (!Number.isFinite(v)) { on = false; return }
    d += `${on ? 'L' : 'M'}${px(xs[i]).toFixed(1)},${py(v).toFixed(1)}`
    on = true
  })
  return d
}

/** Your line, small: the strip's sparkline (win chance, or your Power when there are no readings). */
function Spark({ series, me, yMax = 1 }: { series: ChartSeries; me: string; yMax?: number }) {
  const y = series.lines.find(l => l.id === me)?.y ?? []
  const W = 64, H = 22
  const x0 = series.x[0], x1 = series.x[series.x.length - 1]
  const px = (x: number) => (x1 > x0 ? ((x - x0) / (x1 - x0)) * (W - 4) + 2 : W / 2)
  const py = (v: number) => H - 2 - (v / yMax) * (H - 4)
  return (
    <svg aria-hidden width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ flex: 'none' }}>
      <line x1={2} x2={W - 2} y1={py(0)} y2={py(0)} stroke="rgba(246,238,219,.25)" strokeWidth={1} />
      <path d={pathOf(series.x, y, px, py)} fill="none" stroke={color.hint} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

/** The strip between the rows and the footnote: tap for the review. */
export function GameReviewStrip({ review, me, onOpen }: { review: Review; me: string; onOpen: () => void }) {
  if (!review.shown) return null
  const g = review.grading
  const what = g ? `Grading your moves… ${g.total - g.left}/${g.total}`
    : review.graded && review.accuracy !== null ? (viewW() < 430 ? `Accuracy ${Math.round(review.accuracy)}%` : `Accuracy ${Math.round(review.accuracy)}% · ${review.bad ? `${review.bad} ${review.bad === 1 ? 'mistake' : 'mistakes'}` : 'no mistakes'}`)
    : review.series ? 'Win chance' : 'Full log'
  const spark = review.series ? <Spark series={review.series} me={me} /> : review.power ? <Spark series={review.power} me={me} yMax={powerMax(review.power)} /> : null
  return (
    <button type="button" data-dc="gameReview" data-sfx="sheetOpen" onClick={onOpen} aria-label={`Your game: ${what}. Open the review`}
      style={{ flex: 'none', height: 44, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 10, padding: '0 10px 0 12px', background: color.ink, color: color.card,
        border: 0, borderTop: '2.5px solid ' + color.hint, borderRadius: radius.mini, boxShadow: shadow.tile, textAlign: 'left', cursor: 'pointer' }}>
      <span style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 10, letterSpacing: '.08em', color: color.mutedOnInk }}>YOUR GAME</span>
      <span style={{ flex: '1 1 0', minWidth: 0, fontFamily: font.body, fontWeight: 700, fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{what}</span>
      {spark}
      <span style={{ flex: 'none', fontFamily: font.display, fontSize: 17, letterSpacing: '.04em', color: color.hint }}>REVIEW ›</span>
    </button>
  )
}

/** A chart of every seat over the game: your line in ink, the others muted; the turning point and your mistakes
 *  marked when given. Tap it to read a point; `at` and `onAt` make the reading the caller's (the turn-by-turn log). */
export function LineChart({ series, me, yMax, tick, label, readout, nameOf, mistakes = [], turnOfMistake, tp, at: atX, onAt, hint = 'Tap the chart to read a turn.' }: {
  series: ChartSeries; me: string; yMax: number; tick: (v: number) => string; label: string
  /** the words for the point at index i */
  readout: (i: number) => string
  nameOf: (id: string) => string
  mistakes?: Mistake[]; turnOfMistake?: (m: Mistake) => number | null; tp?: TurningPoint | null
  /** the place (in rounds) to read; its nearest point is marked */
  at?: number | null
  onAt?: (x: number) => void
  hint?: string
}) {
  const W = Math.max(260, Math.min(viewW(), 560) - 24 - 4)
  // taller on taller phones, so a big phone isn't half empty paper (150 at 667 high, up to 260)
  const H = Math.round(Math.max(150, Math.min(260, viewH() * 0.26)))
  const pad = { l: 30, r: 40, t: 10, b: 20 }
  const x0 = series.x[0], x1 = series.x[series.x.length - 1]
  const px = (x: number) => pad.l + (x1 > x0 ? (x - x0) / (x1 - x0) : 0.5) * (W - pad.l - pad.r)
  const py = (v: number) => pad.t + (1 - v / yMax) * (H - pad.t - pad.b)
  const mine = series.lines.find(l => l.id === me)
  const others = series.lines.filter(l => l.id !== me)
  const [own, setOwn] = useState<number | null>(null)
  const nearest = (x: number) => {
    let best = 0
    series.x.forEach((v, i) => { if (Math.abs(v - x) < Math.abs(series.x[best] - x)) best = i })
    return best
  }
  const at = atX === undefined ? own : atX === null ? null : nearest(atX)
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
    if (onAt) onAt(series.x[best])
    else setOwn(best)
  }
  const lastOf = (y: number[]) => { for (let i = y.length - 1; i >= 0; i--) if (Number.isFinite(y[i])) return y[i]; return null }
  const myLast = mine ? lastOf(mine.y) : null
  // a point with no neighbour draws no line: a dot shows it
  const lone = (y: number[]) => y.map((v, i) => Number.isFinite(v) && !Number.isFinite(y[i - 1] ?? NaN) && !Number.isFinite(y[i + 1] ?? NaN) ? i : -1).filter(i => i >= 0)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <svg role="img" aria-label={label}
        width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ display: 'block', touchAction: 'pan-y', cursor: 'crosshair' }}
        onPointerDown={e => pick(e.clientX, e.currentTarget)} onPointerMove={e => { if (e.buttons) pick(e.clientX, e.currentTarget) }}>
        {/* the grid: 0, half, the top */}
        {[0, 0.5, 1].map(f => (
          <g key={f}>
            <line x1={pad.l} x2={W - pad.r} y1={py(f * yMax)} y2={py(f * yMax)} stroke={color.ink} strokeOpacity={f === 0 ? 0.35 : 0.12} strokeWidth={1} />
            <text x={pad.l - 5} y={py(f * yMax) + 3.5} textAnchor="end" fontFamily="'Archivo Narrow', system-ui, sans-serif" fontWeight={700} fontSize={10} fill={color.muted}>{tick(f * yMax)}</text>
          </g>
        ))}
        {rounds.filter((_, i) => i % step === 0).map(r => (
          <text key={r} x={px(r)} y={H - 6} textAnchor="middle" fontFamily="'Archivo Narrow', system-ui, sans-serif" fontWeight={700} fontSize={10} fill={color.muted}>R{r}</text>
        ))}
        {/* the turning point */}
        {tp ? <rect x={px(tp.x)} width={Math.max(1, px(tp.x2) - px(tp.x))} y={pad.t - 4} height={H - pad.b - pad.t + 4} fill={color.hint} opacity={0.12} /> : null}
        {tp ? <line x1={px(tp.x2)} x2={px(tp.x2)} y1={pad.t - 4} y2={H - pad.b} stroke={color.hint} strokeWidth={2} strokeDasharray="3 3" /> : null}
        {others.map(l => <path key={l.id} d={pathOf(series.x, l.y, px, py)} fill="none" stroke={color.muted} strokeOpacity={0.45} strokeWidth={1.5} strokeLinejoin="round" />)}
        {others.flatMap(l => lone(l.y).map(i => <circle key={l.id + i} cx={px(series.x[i])} cy={py(l.y[i])} r={2.5} fill={color.muted} opacity={0.45} />))}
        {mine ? <path d={pathOf(series.x, mine.y, px, py)} fill="none" stroke={color.ink} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" /> : null}
        {mine ? lone(mine.y).map(i => <circle key={'m' + i} cx={px(series.x[i])} cy={py(mine.y[i])} r={3} fill={color.ink} />) : null}
        {/* the end of your line, named */}
        {myLast !== null ? <text x={W - pad.r + 4} y={py(myLast) + 4} fontFamily="'Bangers', system-ui, sans-serif" fontSize={13} letterSpacing=".04em" fill={color.ink}>YOU</text> : null}
        {/* your mistakes, numbered as their cards below */}
        {turnOfMistake ? mistakes.map((m, i) => {
          const x = turnOfMistake(m)
          if (x === null || x < x0 || x > x1) return null
          return (
            <g key={i}>
              <circle cx={px(x)} cy={py(yAt(x))} r={7.5} fill={GRADE_LOOK[m.kind].bg} stroke={color.ink} strokeWidth={1.5} />
              <text x={px(x)} y={py(yAt(x)) + 3.6} textAnchor="middle" fontFamily="'Bangers', system-ui, sans-serif" fontSize={11} fill={GRADE_LOOK[m.kind].fg}>{i + 1}</text>
            </g>
          )
        }) : null}
        {at !== null ? <line x1={px(series.x[at])} x2={px(series.x[at])} y1={pad.t} y2={H - pad.b} stroke={color.ink} strokeOpacity={0.5} strokeWidth={1} /> : null}
        {at !== null && mine && Number.isFinite(mine.y[at]) ? <circle cx={px(series.x[at])} cy={py(mine.y[at])} r={4} fill={color.card} stroke={color.ink} strokeWidth={2} /> : null}
      </svg>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontFamily: font.body, fontWeight: 700, fontSize: 11.5, color: onGround.muted }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span aria-hidden style={{ width: 16, height: 2.5, background: color.ink, borderRadius: 2 }} />You</span>
        {others.length ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minWidth: 0 }}><span aria-hidden style={{ flex: 'none', width: 16, height: 1.5, background: color.muted, opacity: 0.45 }} />
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{others.map(l => nameOf(l.id)).join(', ')}</span></span> : null}
      </div>
      <div aria-live="polite" style={{ minHeight: 15, fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.ink }}>{at !== null ? readout(at) : hint}</div>
    </div>
  )
}

/** Everyone's win chance at point i, in words. */
export function oddsReadout(series: ChartSeries, me: string, nameOf: (id: string) => string) {
  const mine = series.lines.find(l => l.id === me)
  const others = series.lines.filter(l => l.id !== me)
  return (i: number) => (series.pid[i] === null ? 'The result: ' : `Round ${Math.floor(series.x[i] + 1e-9)}, ${series.pid[i] === me ? 'your turn' : nameOf(series.pid[i]!) + '’s turn'}: `)
    + [mine, ...others].filter(Boolean).map(l => `${l!.id === me ? 'You' : nameOf(l!.id)} ${pct(l!.y[i])}`).join(', ')
}

/** Everyone's Power in the round at point i, in words. */
export function powerReadout(series: ChartSeries, me: string, nameOf: (id: string) => string) {
  const mine = series.lines.find(l => l.id === me)
  const others = series.lines.filter(l => l.id !== me)
  return (i: number) => `Round ${series.x[i]}: ` + [mine, ...others].filter(Boolean)
    .map(l => `${l!.id === me ? 'You' : nameOf(l!.id)} ${Number.isFinite(l!.y[i]) ? l!.y[i] : '–'}`).join(', ') + ' Power'
}

/** The table a review is of: the seats, in order, and their names. */
export interface ReviewTable { seatOrder: readonly string[]; nameOf: (id: string) => string }

const statRow = (label: string, value: string) => (
  <div key={label} style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: '6px 0 5px', borderTop: '1px solid rgba(43,33,25,.12)' }}>
    <span style={{ flex: 'none', width: 104, fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.08em', color: color.muted }}>{label}</span>
    <span style={{ flex: 1, minWidth: 0, fontFamily: font.body, fontWeight: 700, fontSize: 13.5, lineHeight: 1.25, color: color.ink }}>{value}</span>
  </div>
)

/** The review, over the end screen (or over the history). */
export function GameReviewSheet({ table, me, review, onBack, onLog, zIndex = 43 }: { table: ReviewTable; me: string; review: Review; onBack: () => void
  /** the full log, opened from the bar */
  onLog?: () => void
  zIndex?: number }) {
  const n = table.seatOrder.length
  const nameOf = table.nameOf
  const series = review.series
  const power = review.power
  const stats = review.stats
  const tp = series ? turningPoint(series, me) : null
  // a mistake sits at its turn, in rounds as the chart's x
  const turnOfMistake = (m: Mistake) => (m.turn ? (m.turn - 1) / n + 1 : null)
  const kinds = GRADE_KINDS.filter(k => review.counts[k])
  const head = (text: string) => <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.08em', color: onGround.muted }}>{text}</div>
  const everyone = (count: Record<string, number>) => [me, ...table.seatOrder.filter(id => id !== me)].filter(id => id in count).map(id => `${id === me ? 'You' : nameOf(id)} ${count[id]}`).join(', ')
  return (
    <div data-dc="gameReviewSheet" style={{ position: 'fixed', inset: 0, zIndex }}>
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
              <LineChart series={series} me={me} yMax={1} tick={v => Math.round(v * 100) + '%'} nameOf={nameOf} mistakes={review.mistakes} turnOfMistake={turnOfMistake} tp={tp}
                label={`Win chance over the game, ${n} players. ${tp ? `The turn: ${roundsOf(tp)}, you went from ${pct(tp.from)} to ${pct(tp.to)}.` : ''}`}
                readout={oddsReadout(series, me, nameOf)} />
            </section>
          ) : null}
          {review.graded && (review.accuracy !== null || review.grading) ? (
            <AccuracyCard review={review} kinds={kinds} />
          ) : null}
          {review.graded && review.accuracy !== null ? (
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
            </section>
          ) : null}
          {review.graded && review.turns.length ? <EveryMove review={review} /> : null}
          {power || stats ? (
            <section data-dc="gameNumbers" style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 6, background: color.white, border: '2px solid ' + color.ink, borderRadius: radius.tile, boxShadow: shadow.tile, padding: '9px 10px 4px' }}>
              {head('GAME IN NUMBERS')}
              {power ? (
                <>
                  <div style={{ fontFamily: font.display, fontSize: 18, letterSpacing: '.04em', color: color.ink }}>POWER BY ROUND</div>
                  <LineChart series={power} me={me} yMax={powerMax(power)} tick={v => String(Math.round(v))} nameOf={nameOf}
                    label={`Each player's Power by round, ${n} players.`} readout={powerReadout(power, me, nameOf)} hint="Tap the chart to read a round." />
                </>
              ) : null}
              {stats ? (
                <div style={{ display: 'flex', flexDirection: 'column', marginTop: 2 }}>
                  {statRow('BEST TURN', stats.best ? `${stats.best.power} Power, round ${stats.best.round}${stats.avgPower[me] !== undefined ? ` · ${(Math.round(stats.avgPower[me] * 10) / 10).toFixed(1)} a turn` : ''}` : '–')}
                  {statRow('SUPER-VILLAINS', everyone(stats.villains))}
                  {statRow('CARDS BOUGHT', everyone(stats.buys))}
                </div>
              ) : null}
            </section>
          ) : null}
          <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 600, fontSize: 12, lineHeight: 1.3, color: onGround.muted }}>
            {series ? 'The win chance is the Champion bot’s guess from what everyone could see, averaged over a round. ' : ''}
            {review.graded ? 'Each move is graded against the best move the Champion found from what you could see; accuracy averages them, and mistakes are ranked by the win chance they cost. Cards played several at once aren’t graded. ' : ''}
            {power ? 'Power by round is what each player made on their turn.' : ''}
          </div>
        </div>
        <BottomBar>
          {onLog ? <SecondaryButton sfx="sheetOpen" onPress={onLog}>Full log ›</SecondaryButton> : null}
          <PrimaryButton sfx="back" onPress={onBack}>BACK</PrimaryButton>
        </BottomBar>
      </DcFrame>
    </div>
  )
}

/** Your accuracy, big, and how many of each grade (or the grading's progress while it runs). */
function AccuracyCard({ review, kinds }: { review: Review; kinds: readonly (keyof typeof GRADE_LOOK)[] }) {
  const g = review.grading
  const acc = review.accuracy
  return (
    <section data-dc="reviewAccuracy" style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 14, background: color.ink, color: color.card, borderTop: '3px solid ' + color.hint, borderRadius: radius.tile, boxShadow: shadow.tile, padding: '10px 12px' }}>
      <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 74 }}>
        <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10, letterSpacing: '.08em', color: color.mutedOnInk }}>ACCURACY</span>
        <span style={{ fontFamily: font.display, fontSize: 38, lineHeight: 1, letterSpacing: '.02em', color: color.card }}>{acc === null ? '–' : Math.round(acc)}<span style={{ fontSize: 20 }}>{acc === null ? '' : '%'}</span></span>
      </div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {g ? (
          <div aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 13 }}>The Champion is grading your moves… {g.total - g.left} of {g.total}</span>
            <span aria-hidden style={{ height: 4, borderRadius: 2, background: 'rgba(246,238,219,.2)', overflow: 'hidden' }}>
              <span style={{ display: 'block', height: '100%', width: ((g.total - g.left) / Math.max(1, g.total) * 100).toFixed(1) + '%', background: color.hint, transition: 'width .4s ease' }} />
            </span>
          </div>
        ) : null}
        {kinds.length ? (
          <div role="list" aria-label="Your grades" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 10px' }}>
            {kinds.map(k => (
              <span role="listitem" key={k} aria-label={`${GRADE_LOOK[k].word.toLowerCase()} ${review.counts[k]}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontFamily: font.display, fontSize: 16 }}>
                <GradeBadge kind={k} size={20} />{review.counts[k]}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  )
}

const TO_IMPROVE = new Set(['inaccuracy', 'mistake', 'miss', 'blunder'])
/** A move there was something better than: a grade below Good, or one the Champion would have made otherwise. */
const couldImprove = (m: ReviewMove) => TO_IMPROVE.has(m.kind) || (!!m.champion && m.kind === 'good')

/** One move's row: its grade, the move, and the Champion's better one with what yours cost. */
function MoveRow({ m }: { m: ReviewMove }) {
  const bad = TO_IMPROVE.has(m.kind)
  const cost = Math.round(m.winCost)
  return (
    <div data-dc="reviewMove" style={{ display: 'flex', gap: 9, alignItems: 'flex-start', padding: '7px 0 6px', borderTop: '1px solid rgba(43,33,25,.12)' }}>
      <GradeBadge kind={m.kind} size={24} />
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ flex: 1, minWidth: 0, fontFamily: font.body, fontWeight: 700, fontSize: 13.5, lineHeight: 1.25, color: color.ink }}>{m.made}</span>
          <span style={{ flex: 'none', fontFamily: font.display, fontSize: 13, letterSpacing: '.04em', color: bad ? color.stamp : color.muted }}>{GRADE_LOOK[m.kind].word}</span>
        </div>
        {m.champion ? (
          <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12.5, lineHeight: 1.25, color: bad ? color.ink : color.muted }}>
            <b style={{ fontSize: 10, letterSpacing: '.08em', color: color.muted }}>CHAMPION </b>{m.champion}
            {cost >= 1 || m.powerCost !== null ? <div style={{ fontWeight: 700, color: bad ? color.stamp : color.muted }}>−{Math.max(1, cost)}% win chance{m.powerCost !== null ? ` · −${(Math.round(m.powerCost * 10) / 10).toFixed(1)} Power` : ''}</div> : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}

/** Every graded move, turn by turn, or only the ones to improve. */
function EveryMove({ review }: { review: Review }) {
  const [only, setOnly] = useState(false)
  const turns = only ? review.turns.map(t => ({ ...t, moves: t.moves.filter(couldImprove) })).filter(t => t.moves.length) : review.turns
  const chip = (on: boolean, label: string, press: () => void) => (
    <button type="button" data-sfx="press" aria-pressed={on} onClick={press} style={{ minHeight: 44, padding: 0, margin: '-6px 0', cursor: 'pointer', border: 0, background: 'transparent', display: 'inline-flex', alignItems: 'center' }}>
      <span style={{ height: 32, display: 'inline-flex', alignItems: 'center', padding: '0 12px', boxSizing: 'border-box', borderRadius: 16, border: '2px solid ' + color.ink,
        background: on ? color.ink : color.card, color: on ? color.card : color.ink, fontFamily: font.body, fontWeight: 800, fontSize: 11.5, letterSpacing: '.06em' }}>{label}</span>
    </button>
  )
  return (
    <section data-dc="reviewMoves" style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 6, background: color.white, border: '2px solid ' + color.ink, borderRadius: radius.tile, boxShadow: shadow.tile, padding: '9px 10px 4px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ flex: 1, fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.08em', color: color.muted }}>EVERY MOVE</span>
        {chip(!only, 'ALL', () => setOnly(false))}
        {chip(only, 'TO IMPROVE', () => setOnly(true))}
      </div>
      {turns.length ? turns.map(t => (
        <div key={t.ownTurn} style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.08em', color: color.muted, padding: '6px 0 1px' }}>YOUR TURN {t.ownTurn}</div>
          {t.moves.map((m, i) => <MoveRow key={i} m={m} />)}
        </div>
      )) : (
        <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 13.5, color: color.ink, padding: '6px 0 8px' }}>Nothing to improve: every move was Good or better.</div>
      )}
    </section>
  )
}
