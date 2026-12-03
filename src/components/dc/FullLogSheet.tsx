// The whole game's log, from the review (the end screen's, or a past game's from the history): every turn this phone
// saw, newest first, thirty at a time, in the LOG sheet's look (Round A 4's lines on cream); the move grades on their
// rows. TURN BY TURN steps through it one turn at a time from the first, under the review's chart (the win chance, or
// everyone's Power) with that turn marked; tapping the chart goes to the turn there.
import { useMemo, useState } from 'react'
import type { DcLogEntry, DcState } from '../../types/dc'
import type { Review } from '../../utils/dc/review'
import { firstRound, roundOfTurn } from '../../utils/dc/archive'
import { logTurns, faceOf, type LogTurn } from './view'
import { LogRows, type LogMark } from './NewsViews'
import { CardView } from './Views'
import { BottomBar, PrimaryButton, SecondaryButton } from './BottomBar'
import { DcFrame } from './Frame'
import { GradeBadge } from './MoveGrade'
import { markAt, turnMarkAt, type Mark } from './moveGrades'
import { LineChart, oddsReadout, powerMax, powerReadout } from './GameReview'
import { color, font, radius, shadow } from './tokens'
import { LOG_PAGE } from './fullLog'
import { RulingsButton } from './Rulings'


export function FullLogSheet({ st, log, me, marks, review, onBack, zIndex = 46 }: {
  /** the room (or a past game's stand-in, archive.ts archiveState): its seats, names and heroes */
  st: DcState
  log: readonly DcLogEntry[]
  me: string
  marks: readonly Mark[]
  review: Review
  onBack: () => void
  zIndex?: number
}) {
  const n = st.seatOrder.length
  const turns = useMemo(() => logTurns({ ...st, log: log as DcLogEntry[] }, me), [st, log, me])
  const byN = useMemo(() => new Map(log.map(e => [e.n, e])), [log])
  const from = log[0]?.n ?? 1
  const late = from > 1 ? firstRound(log, n) : 1
  const [mode, setMode] = useState<'all' | 'steps'>('all')
  const [shown, setShown] = useState(LOG_PAGE)
  const [step, setStep] = useState(0)
  const [reading, setReading] = useState<string | null>(null)
  // a card opened by a long press comes with its rulings up (the card lookup)
  const [rulings, setRulings] = useState(false)
  const read = (inst: string) => { setRulings(false); setReading(inst) }
  const readLong = (inst: string) => { setRulings(true); setReading(inst) }
  const set = st.wol ? 'wol' as const : st.set === 'jld' ? 'jld' as const : st.bn ? 'bn' as const : 'base' as const
  const heroOf = (pid: string) => st.players[pid]?.hero || undefined
  const nameOf = (pid: string) => st.players[pid]?.name ?? ''
  const mark: LogMark | undefined = marks.length ? {
    row: (k: number) => { const e = byN.get(k); const m = e ? markAt(e, marks) : null; return m ? <GradeBadge kind={m.kind} size={17} /> : null },
    turn: (k: number) => { const m = turnMarkAt(k, marks); return m ? <GradeBadge kind={m.kind} size={18} /> : null },
  } : undefined

  // turn by turn: oldest first, under the review's chart
  const order = useMemo(() => [...turns].reverse(), [turns])
  const cur: LogTurn | undefined = order[Math.min(step, order.length - 1)]
  const odds = review.series
  const chart = odds ?? review.power
  const xOf = (t: LogTurn | undefined) => (t?.no ? (odds ? (t.no - 1) / n + 1 : roundOfTurn(t.no, n)) : null)
  const goTo = (x: number) => {
    let best = -1
    order.forEach((t, i) => { const tx = xOf(t); if (tx !== null && (best < 0 || Math.abs(tx - x) < Math.abs((xOf(order[best]) ?? 0) - x))) best = i })
    if (best >= 0) setStep(best)
  }

  const seg = (id: 'all' | 'steps', label: string) => {
    const on = mode === id
    return (
      <button key={id} data-sfx="tab" role="tab" aria-selected={on} onClick={() => setMode(id)}
        style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', border: 0, margin: 0, cursor: 'pointer', fontFamily: font.display, fontSize: 19, letterSpacing: '.06em',
          background: on ? color.ink : 'transparent', color: on ? color.gold : color.ink }}>{label}</button>
    )
  }
  const note = late > 1 ? (
    <div data-dc="lateLog" style={{ padding: '12px 2px 4px', fontFamily: font.body, fontWeight: 700, fontSize: 13, lineHeight: 1.3, color: color.muted, textAlign: 'center' }}>
      This phone saw the game from round {late}.
    </div>
  ) : null

  return (
    <div data-dc="fullLogSheet" style={{ position: 'fixed', inset: 0, zIndex }}>
      <DcFrame>
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', height: 30, gap: 8 }}>
          <div style={{ flex: 1, fontFamily: font.display, fontSize: 28, letterSpacing: '.04em' }}>THE FULL LOG</div>
          <span style={{ flex: 'none', fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.muted, whiteSpace: 'nowrap' }}>
            {mode === 'all' ? 'Newest first' : `${order.length} turns`}
          </span>
        </div>
        <div role="tablist" style={{ flex: 'none', display: 'flex', height: 44, border: '2.5px solid ' + color.ink, borderRadius: 8, overflow: 'hidden', boxSizing: 'border-box', background: color.card }}>
          {seg('all', 'ALL TURNS')}{seg('steps', 'TURN BY TURN')}
        </div>
        {mode === 'all' ? (
          <div style={{ flex: '1 1 0', minHeight: 0, background: color.card, color: color.ink, border: '2.5px solid ' + color.ink, borderRadius: radius.sheet, boxShadow: shadow.tile, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', overflowX: 'hidden', touchAction: 'pan-y', padding: '0 10px 16px' }}>
              <LogRows turns={turns.slice(0, shown)} onCard={read} onLongCard={readLong} light heroOf={heroOf} mark={mark} />
              {turns.length > shown ? (
                <button type="button" data-dc="earlierTurns" data-sfx="tap" onClick={() => setShown(k => k + LOG_PAGE)}
                  style={{ display: 'block', width: '100%', minHeight: 44, marginTop: 12, border: '2px dashed ' + color.ink, borderRadius: radius.button, background: 'transparent', color: color.ink,
                    fontFamily: font.display, fontSize: 18, letterSpacing: '.05em', cursor: 'pointer' }}>
                  SHOW {Math.min(LOG_PAGE, turns.length - shown)} EARLIER TURNS
                </button>
              ) : note}
            </div>
          </div>
        ) : (
          <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {chart ? (
              <section style={{ flex: 'none', background: color.white, border: '2px solid ' + color.ink, borderRadius: radius.tile, boxShadow: shadow.tile, padding: '8px 10px 6px' }}>
                <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.08em', color: color.muted, marginBottom: 4 }}>{odds ? 'WIN CHANCE, BY THE CHAMPION' : 'POWER BY ROUND'}</div>
                <LineChart series={chart} me={me} yMax={odds ? 1 : powerMax(chart)} tick={odds ? v => Math.round(v * 100) + '%' : v => String(Math.round(v))} nameOf={nameOf}
                  label={odds ? 'Win chance over the game, this turn marked.' : 'Each player’s Power by round, this turn’s round marked.'}
                  readout={odds ? oddsReadout(chart, me, nameOf) : powerReadout(chart, me, nameOf)} at={xOf(cur)} onAt={goTo} />
              </section>
            ) : null}
            <div style={{ flex: '1 1 0', minHeight: 0, background: color.card, color: color.ink, border: '2.5px solid ' + color.ink, borderRadius: radius.sheet, boxShadow: shadow.tile, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              {cur ? (
                <>
                  <div style={{ flex: 'none', padding: '6px 10px 0', fontFamily: font.body, fontWeight: 700, fontSize: 11.5, letterSpacing: '.06em', color: color.muted }}>
                    TURN {Math.min(step, order.length - 1) + 1} OF {order.length}{cur.no ? ` · ROUND ${roundOfTurn(cur.no, n)}` : ''}
                  </div>
                  <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', overflowX: 'hidden', touchAction: 'pan-y', padding: '0 10px 12px' }}>
                    <LogRows turns={[cur]} onCard={read} onLongCard={readLong} light heroOf={heroOf} mark={mark} />
                  </div>
                </>
              ) : <LogRows turns={[]} onCard={read} onLongCard={readLong} light heroOf={heroOf} />}
            </div>
          </div>
        )}
        <BottomBar>
          {mode === 'steps' ? (
            <>
              <SecondaryButton tight sfx="back" onPress={onBack}>Back</SecondaryButton>
              <SecondaryButton tight sfx="tap" disabled={step <= 0} onPress={() => setStep(s => Math.max(0, s - 1))}>‹ Prev</SecondaryButton>
              <PrimaryButton sfx="tap" onPress={() => setStep(s => Math.min(order.length - 1, s + 1))}>NEXT ›</PrimaryButton>
            </>
          ) : <PrimaryButton sfx="back" onPress={onBack}>BACK</PrimaryButton>}
        </BottomBar>
      </DcFrame>
      {reading ? <div style={{ position: 'fixed', inset: 0, zIndex: zIndex + 1 }}><CardView card={faceOf(reading, false)} where="FROM THE LOG" power={0} onBack={() => setReading(null)}
        footer={<RulingsButton card={faceOf(reading, false)} set={set} open={rulings} onOpen={() => setRulings(true)} onClose={() => setRulings(false)} />} /></div> : null}
    </div>
  )
}
