// Tend "Valley Road": season scoring and the final results (SPEC.md group 7 screens 6 and 7, motion.html "Season
// scoring"). Season scoring shows at the start of rounds 6 and 10 and once the game has ended: the three season marks,
// the season's objective card with your points, your season total, the table, and the next season's card. The
// flourish: the panel wipes up (clip-path, 420 ms slide), the season mark pops, the objective rises and its points pop,
// the total counts up (700 ms) and pops with a star burst, the table rows slide in, then the button lands. Reduced
// motion: everything is there at once (120 ms fades). The results: the winner, a table per player (S1, S2, S3,
// neighbors, stalls, badges, total), six tiles from your own sheets, See my sheets and Play again. Points come from the
// engine: seasonPoints taken at each scoring and tendRound.finalScores.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { OBJECTIVE_CARDS } from '../../../../data/tend/objectives'
import type { FinalScore } from '../../../../utils/tend/tendRound'
import { gameTiles, SEASON_WHEN, seatColor, standings, winnerLine } from '../../../../utils/tend/tendPhases'
import type { TendSheet } from '../../../../types/tend'
import { useFrame } from '../../../lotr/frame'
import { GoodIcon } from '../icons/GoodIcon'
import { an, reduced, transient } from '../motion'
import { VR, VR_FONT } from '../palette'
import { SCORE_COUNT_AT, SCORE_COUNT_MS } from '../../../../utils/tend/tendBeats'
import { fadeScene } from '../../../../audio/engine'
import { duckBed } from '../../../../audio/packs/tendBed'
import { tendAuto } from '../../sound'
import { bigBtn, label, PhaseFrame, SOFT, UI } from './PhaseFrame'

/** A seat at the table, as the phases need it. */
export interface TendSeatView { id: string; name: string; you: boolean; host: boolean; done: boolean; seasonPoints: number[] }

const OBJ = Object.fromEntries(OBJECTIVE_CARDS.map((c) => [c.id, c]))
const Disc = ({ color, size = 26 }: { color: string; size?: number }) => (
  <i aria-hidden style={{ width: size, height: size, borderRadius: '50%', background: color, border: `2px solid ${VR.ink}`, boxSizing: 'border-box', flex: 'none', display: 'block' }} />
)

/** The Season goals sheet, opened from the round's menu: the three objective cards, this season's lit, past seasons with
 *  your points, later ones dashed with when they score. */
export function GoalsBody({ objectives, season, seats }: { objectives: string[]; season: 1 | 2 | 3; seats: TendSeatView[] }) {
  const me = seats.find((s) => s.you)
  return (
    <div data-tend="goals" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {objectives.slice(0, 3).map((id, i) => {
        const n = i + 1, now = n === season, past = n < season
        return (
          <div key={id + n}>
            <div style={{ ...label, display: 'flex', alignItems: 'center', gap: 8 }}>
              Season {n}{now && <span style={{ background: VR.ink, color: VR.cream, borderRadius: 7, padding: '1px 7px', fontSize: 11 }}>Now</span>}
            </div>
            <div style={{ marginTop: 6 }}>
              <ObjectiveRow id={id} dashed={!now && !past} points={past ? me?.seasonPoints[i] ?? 0 : undefined} note={past ? undefined : `scores ${SEASON_WHEN[i]}`} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

function ObjectiveRow({ id, points, dashed, note }: { id: string; points?: number; dashed?: boolean; note?: string }) {
  const card = OBJ[id]
  if (!card) return null
  return (
    <div data-obj style={{
      display: 'flex', alignItems: 'center', gap: 10, borderRadius: 12, padding: '9px 12px', background: dashed ? 'transparent' : '#fff',
      border: `1.5px ${dashed ? 'dashed' : 'solid'} ${VR.ink}`, boxShadow: dashed ? 'none' : `0 3px 0 ${VR.ink}`,
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 800, fontSize: 15 }}>{card.name}{note && <span style={{ fontWeight: 600, fontSize: 12, color: SOFT }}> · {note}</span>}</div>
        <div style={{ fontWeight: 500, fontSize: 12, lineHeight: 1.25, color: dashed ? SOFT : VR.ink }}>{card.points}</div>
      </div>
      {points !== undefined && <em data-pts style={{ fontStyle: 'normal', fontFamily: VR_FONT.display, fontWeight: 800, fontSize: 22, flex: 'none', display: 'inline-block' }}>{points}</em>}
    </div>
  )
}

export function SeasonScoring({ season, seats, objectives, round, onDone, doneLabel, onExit, exitLabel, extra }: {
  season: 1 | 2 | 3; seats: TendSeatView[]; objectives: string[]; round: number; onDone: () => void; doneLabel: string
  onExit: () => void; exitLabel: string; extra?: ReactNode
}) {
  const panel = useRef<HTMLDivElement>(null)
  const totalRef = useRef<HTMLSpanElement>(null)
  const me = seats.find((s) => s.you)
  const mine = me?.seasonPoints[season - 1] ?? 0
  const sofar = (me?.seasonPoints ?? []).slice(0, season).reduce((a, b) => a + (b || 0), 0)
  const [shown, setShown] = useState(() => (reduced() ? mine : 0))
  const [burst, setBurst] = useState(false)
  const table = standings(seats.map((s) => ({ id: s.id, points: s.seasonPoints[season - 1] ?? 0 })))
  const byId = Object.fromEntries(seats.map((s, i) => [s.id, { ...s, i }]))

  useLayoutEffect(() => {
    const root = panel.current
    if (!root || reduced()) return
    const timers: number[] = []
    let raf = 0
    transient(an(root, [{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], 420, 0, 'slide'))
    transient(an(root.querySelector('[data-mark-on]'), [{ transform: 'scale(1.3)' }, { transform: 'none' }], 320, 420, 'land'))
    root.querySelectorAll<HTMLElement>('[data-obj]').forEach((el, i) => {
      transient(an(el, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], 320, 480 + i * 170, 'settle'))
      transient(an(el.querySelector('[data-pts]'), [{ transform: 'scale(1)' }, { transform: 'scale(1.5)' }, { transform: 'none' }], 300, 680 + i * 170, 'land'))
    })
    const t0 = SCORE_COUNT_AT
    timers.push(window.setTimeout(() => {
      const start = performance.now()
      const step = (now: number) => {
        const u = Math.min(1, (now - start) / SCORE_COUNT_MS)
        setShown(Math.round(mine * (1 - Math.pow(1 - u, 3))))
        if (u < 1) raf = requestAnimationFrame(step)
        else {
          transient(an(totalRef.current, [{ transform: 'scale(1)' }, { transform: 'scale(1.5)' }, { transform: 'none' }], 360, 0, 'land'))
          setBurst(true)
          timers.push(window.setTimeout(() => setBurst(false), 700))
        }
      }
      raf = requestAnimationFrame(step)
    }, t0))
    root.querySelectorAll<HTMLElement>('[data-row]').forEach((el, i) => {
      transient(an(el, [{ opacity: 0, transform: 'translateX(40px)' }, { opacity: 1, transform: 'none' }], 300, t0 + 1000 + i * 110, 'settle'))
    })
    const cta = root.closest('.tv-stage')?.querySelector('[data-cta]')
    transient(an(cta, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], 320, t0 + 1100 + seats.length * 110, 'land'))
    return () => { timers.forEach((t) => window.clearTimeout(t)); cancelAnimationFrame(raf) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // the season's score plays once as the panel opens, with the bed ducked under it
  useEffect(() => {
    let t = 0
    try {
      // duck only while the cue sounds (a reload plays nothing), then let the song back up
      if (tendAuto('seasonScore', `season:${season}:${objectives.join('.')}:${mine}`)) {
        duckBed(0.35, 0.6)
        t = window.setTimeout(() => { try { duckBed(1, 1.5) } catch { /* ignore */ } }, 4500)
      }
    } catch { /* sound is never worth a broken screen */ }
    return () => { window.clearTimeout(t); try { duckBed(1, 0.6); fadeScene() } catch { /* ignore */ } }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const next = season < 3 ? objectives[season] : null
  return (
    <PhaseFrame round={round} title={`Season ${season} ends`} sub={season === 3 ? 'scored after round 12' : `scored at the start of round ${season === 1 ? 6 : 10}`}
      onExit={onExit} exitLabel={exitLabel} extra={extra}
      foot={<button type="button" data-cta data-tend="seasonDone" onClick={onDone} style={bigBtn('ink')}>{doneLabel}</button>}>
      <div ref={panel} style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', gap: 6 }}>
          {([1, 2, 3] as const).map((s) => (
            <div key={s} data-mark-on={s === season ? '' : undefined} style={{
              flex: 1, minWidth: 0, borderRadius: 11, padding: '7px 9px', fontWeight: 800, fontSize: 14, lineHeight: 1.15,
              ...(s === season ? { background: VR.ink, color: VR.cream, border: `1.5px solid ${VR.ink}` } : s < season ? { background: VR.cream, color: VR.ink, border: `1.5px solid ${VR.ink}` } : { border: `1.5px dashed ${VR.ink}`, color: SOFT }),
            }}>
              Season {s}{s < season ? ' ✓' : ''}
              <small style={{ display: 'block', fontSize: 12, fontWeight: 500 }}>{s < season ? `${me?.seasonPoints[s - 1] ?? 0} points` : SEASON_WHEN[s - 1]}</small>
            </div>
          ))}
        </div>
        <div style={{ ...label, marginTop: 14 }}>Objective this season</div>
        <div style={{ marginTop: 6 }}><ObjectiveRow id={objectives[season - 1]} points={mine} /></div>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 16, gap: 10 }}>
          <span style={{ fontWeight: 800, fontSize: 15, lineHeight: 1.2 }}>Your season {season}{season > 1 && <span style={{ display: 'block', fontWeight: 600, fontSize: 12, color: SOFT }}>{sofar} points over {season} seasons</span>}</span>
          <span style={{ position: 'relative', display: 'inline-block' }}>
            <span ref={totalRef} style={{ display: 'inline-block', fontFamily: VR_FONT.display, fontWeight: 800, fontSize: 34, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{shown}</span>
            {burst && <Burst />}
          </span>
        </div>
        <div style={{ ...label, marginTop: 14 }}>Table</div>
        <div style={{ marginTop: 2 }}>
          {table.map((t) => {
            const s = byId[t.id]
            return (
              <div key={t.id} data-row style={{ height: 40, display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1.5px solid rgba(35,32,47,.14)', fontWeight: 800, fontSize: 15 }}>
                <Disc color={seatColor(s.i)} />
                <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.name}{s.you ? ' (you)' : ''}</span>
                <span style={{ fontSize: 17 }}>{t.points}</span>
              </div>
            )
          })}
        </div>
        {next && OBJ[next] && (
          <>
            <div style={{ ...label, marginTop: 16 }}>Next season</div>
            <div style={{ marginTop: 6 }}><ObjectiveRow id={next} dashed note={`scores ${SEASON_WHEN[season as 1 | 2]}`} /></div>
          </>
        )}
      </div>
    </PhaseFrame>
  )
}

/** Ten wild stars fly out from the total and fall away (640 ms). */
function Burst() {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    ref.current?.querySelectorAll<HTMLElement>('[data-star]').forEach((el, q) => {
      const ang = (q / 10) * Math.PI * 2, r = 46 + (q % 3) * 14
      an(el, [
        { transform: 'translate(0,0) scale(.4)', opacity: 1 },
        { transform: `translate(${Math.cos(ang) * r}px,${Math.sin(ang) * r}px) scale(1.1)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${Math.cos(ang) * r * 1.3}px,${Math.sin(ang) * r * 1.3 + 10}px) scale(.6)`, opacity: 0 },
      ], 640, 0, 'settle')
    })
  }, [])
  return (
    <span ref={ref} aria-hidden style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, pointerEvents: 'none' }}>
      {Array.from({ length: 10 }, (_v, q) => <span key={q} data-star style={{ position: 'absolute', left: -9, top: -9 }}><GoodIcon id="wild" size={18} label="" /></span>)}
    </span>
  )
}

// ================================================================= the results

export function FinalResults({ seats, scores, sheet, amHost, onSheets, onPlayAgain, onExit, exitLabel, extra }: {
  seats: TendSeatView[]; scores: FinalScore[]; sheet: TendSheet; amHost: boolean
  onSheets: () => void; onPlayAgain?: () => void; onExit: () => void; exitLabel: string; extra?: ReactNode
}) {
  const fr = useFrame()
  const rows = seats.map((s, i) => ({ ...s, i, score: scores[i] }))
  const order = standings(rows.map((r) => ({ id: r.id, points: r.score?.total ?? 0 })))
  const win = winnerLine(rows.map((r) => ({ id: r.id, points: r.score?.total ?? 0 })))
  const byId = Object.fromEntries(rows.map((r) => [r.id, r]))
  const top = byId[win.ids[0]]
  const names = win.ids.map((id) => byId[id]?.name ?? '')
  const col = fr.W < 400 ? 33 : 36
  const cols = `minmax(0,1fr) repeat(6, ${col}px) ${col + 8}px`
  const head = ['S1', 'S2', 'S3', 'Nbr', 'Stall', 'Badge', 'Total']
  const tiles = gameTiles(sheet)
  const replay = amHost && onPlayAgain
  // the results play once, then the win on the winners' phones only (scores are public); the bed ducks under both
  const iWon = !!rows.find((r) => r.you && win.ids.includes(r.id))
  useEffect(() => {
    const key = `results:${rows.map((r) => `${r.id}=${r.score?.total ?? 0}`).join(',')}`
    let t = 0, u = 0
    try {
      if (tendAuto('results', key)) {
        duckBed(0.35, 0.6)
        if (iWon) t = window.setTimeout(() => { tendAuto('win', key.replace('results', 'win')) }, 1600)
        // the songs for the end come back up once the cue has rung
        u = window.setTimeout(() => { try { duckBed(1, 2) } catch { /* ignore */ } }, 7000)
      }
    } catch { /* sound is never worth a broken screen */ }
    return () => { window.clearTimeout(t); window.clearTimeout(u); try { duckBed(1, 0.6); fadeScene() } catch { /* ignore */ } }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <PhaseFrame round={12} stop="depot" title="The season is over" sub={`12 rounds · ${seats.length} player${seats.length === 1 ? '' : 's'}`}
      onExit={onExit} exitLabel={exitLabel} extra={extra}
      foot={(
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" onClick={onSheets} style={{ ...bigBtn('cream'), flex: 1 }}>See my sheets</button>
          <button type="button" data-sfx={replay ? 'playAgain' : undefined} onClick={replay ? onPlayAgain : onExit} style={{ ...bigBtn('ink'), flex: 1 }}>{replay ? 'Play again' : exitLabel}</button>
        </div>
      )}>
      {top && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: '#fff', border: `1.5px solid ${VR.ink}`, borderRadius: 14, boxShadow: `0 4px 0 ${VR.ink}`, padding: '12px 14px' }}>
          <Disc color={seatColor(top.i)} size={42} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: VR_FONT.display, fontWeight: 800, fontSize: 20, lineHeight: 1.1 }}>{names.length > 1 ? `${names.join(' and ')} share the win` : `${top.you ? 'You win' : `${top.name} wins`}`}</div>
            <div style={{ fontWeight: 600, fontSize: 13 }}>{names.length > 1 ? 'a tie at the top' : win.margin ? `by ${win.margin} point${win.margin === 1 ? '' : 's'}` : seats.length === 1 ? 'a season alone' : ''}</div>
          </div>
          <span style={{ fontFamily: VR_FONT.display, fontWeight: 800, fontSize: 34, lineHeight: 1 }}>{top.score?.total ?? 0}</span>
        </div>
      )}
      <div role="table" aria-label="Scores" style={{ marginTop: 14 }}>
        <div role="row" style={{ display: 'grid', gridTemplateColumns: cols, alignItems: 'center', height: 24, fontSize: 12, fontWeight: 800, color: SOFT, textAlign: 'center' }}>
          <span role="columnheader" />
          {head.map((h) => <span key={h} role="columnheader">{h}</span>)}
        </div>
        {order.map((o) => {
          const r = byId[o.id]
          const sc = r.score
          const cells = [r.seasonPoints[0] ?? 0, r.seasonPoints[1] ?? 0, r.seasonPoints[2] ?? 0, sc?.neighbor ?? 0, sc?.stalls ?? 0, sc?.badges ?? 0]
          return (
            <div key={o.id} role="row" style={{ display: 'grid', gridTemplateColumns: cols, alignItems: 'center', height: 44, borderBottom: '1.5px solid rgba(35,32,47,.14)', fontWeight: 700, fontSize: 14, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
              <span role="cell" style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0, textAlign: 'left', fontWeight: 800, fontSize: 15 }}>
                <Disc color={seatColor(r.i)} size={22} /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</span>
              </span>
              {cells.map((v, k) => <span key={k} role="cell">{v}</span>)}
              <span role="cell" style={{ fontWeight: 800, fontSize: 16 }}>{sc?.total ?? 0}</span>
            </div>
          )
        })}
      </div>
      <div style={{ marginTop: 8, fontSize: 12, fontWeight: 600, lineHeight: 1.3, color: SOFT }}>Nbr: 3 points per crossed neighbor box your neighbor’s matching track lacks.</div>
      <div style={{ ...label, marginTop: 14 }}>Your game</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 6 }}>
        {tiles.map((t) => (
          <div key={t.label} style={{ borderRadius: 11, background: '#fff', border: `1.5px solid ${VR.ink}`, padding: '8px 9px', fontSize: 12, fontWeight: 700, lineHeight: 1.2, fontFamily: UI }}>
            <b style={{ display: 'block', fontFamily: VR_FONT.display, fontWeight: 800, fontSize: 20, lineHeight: 1.1 }}>{t.value}</b>{t.label}
          </div>
        ))}
      </div>
    </PhaseFrame>
  )
}
