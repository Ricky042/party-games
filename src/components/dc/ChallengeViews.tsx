// Solo challenges on the DC screens (docs/games/dc.md "Solo challenges"), in the newsprint lobby's style: the SOLO
// CHALLENGES card in a lone host's lobby, the sheet it opens (the day's deal and the two ladders, the setup sheet's
// chrome), and the strip on the end screen. Read-only views: the lobby and end screens hold what is picked and do it.
import type React from 'react'
import { color, font, radius, shadow } from './tokens'
import { viewH, viewW } from '../../design/simulate'
import { WolSetMark } from './wlMarks'
import { Header } from './DcLobbyPass'
import { LEVEL_LABEL, RUNGS, rungLine, rungsOf, type ChallengeSet, type Rung } from '../../utils/dc/challenge'
import { dailySet, marginLine } from '../../utils/board/daily'
import { isCleared, type DailyV1, type LadderV1 } from './ladderStore'

/** What the sheet has picked: the day's deal or a rung. */
export type ChallengePick = { kind: 'daily' } | { kind: 'rung'; id: string }

const SET_NAME: Record<ChallengeSet, string> = { base: 'BASE SET', wol: 'WAR OF LIGHT' }
const LEVEL_SHORT = { expert: 'EXPERT', master: 'MASTER', champion: 'CHAMPION' } as const

/** "THU 3 DEC" from '2026-12-03'. */
export function dayLabel(key: string): string {
  const [y, m, d] = key.split('-').map(Number)
  const at = new Date(Date.UTC(y, m - 1, d))
  return `${['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][at.getUTCDay()]} ${d} ${['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][m - 1]}`
}

/** Today's deal as this phone knows it: played (with its result), or not. */
export const playedToday = (daily: DailyV1 | null, today: string) => !!daily && daily.key === today && !!daily.res

/** The set's tag: War of Light's ring, or BASE SET. */
function SetTag({ set, onInk }: { set: ChallengeSet; onInk?: boolean }) {
  return (
    <span style={{ height: 22, display: 'inline-flex', alignItems: 'center', gap: 4, padding: '0 7px', boxSizing: 'border-box', borderRadius: 11, flex: 'none',
      border: '1.5px solid ' + (onInk ? color.card : color.ink), background: set === 'wol' ? color.card : 'transparent', color: set === 'wol' || !onInk ? color.ink : color.card,
      fontFamily: font.body, fontWeight: 700, fontSize: 11, letterSpacing: '.04em', whiteSpace: 'nowrap' }}>
      {set === 'wol' ? <WolSetMark size={12} /> : null}{SET_NAME[set]}
    </span>
  )
}

/** The SOLO CHALLENGES card in the lobby: what's waiting today and how many badges this phone has. */
export function ChallengeEntry({ ladder, daily, today, onOpen }: { ladder: LadderV1; daily: DailyV1 | null; today: string; onOpen: () => void }) {
  const tight = viewH() < 700
  const stars = RUNGS.filter(r => isCleared(ladder, r.id)).length
  const done = playedToday(daily, today)
  return (
    <button type="button" data-sfx="sheetOpen" data-dc="soloChallenges" onClick={onOpen} aria-label={`Solo challenges: today's deal ${done ? 'played' : 'new'}, ${stars} of ${RUNGS.length} badges`}
      style={{ flex: 'none', height: tight ? 44 : 52, display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px 0 12px', boxSizing: 'border-box', cursor: 'pointer', textAlign: 'left',
        background: color.ink, color: color.card, border: 0, borderLeft: '6px solid ' + color.gold, borderRadius: radius.button, boxShadow: '3px 3px 0 #000' }}>
      <span style={{ flex: '1 1 0', minWidth: 0, fontFamily: font.display, fontSize: tight ? 19 : 21, letterSpacing: '.04em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>SOLO CHALLENGES</span>
      <span style={{ flex: 'none', height: 24, display: 'inline-flex', alignItems: 'center', padding: '0 8px', borderRadius: 12, boxSizing: 'border-box', whiteSpace: 'nowrap',
        fontFamily: font.body, fontWeight: 700, fontSize: 11.5, letterSpacing: '.04em', ...(done ? { border: '1.5px solid ' + color.mutedOnInk, color: color.mutedOnInk } : { background: color.gold, color: color.ink }) }}>
        {done ? 'TODAY’S DEAL ✓' : viewW() < 380 ? 'DEAL · NEW' : 'TODAY’S DEAL · NEW'}
      </span>
      <span style={{ flex: 'none', fontFamily: font.display, fontSize: 18, letterSpacing: '.03em', color: color.gold, whiteSpace: 'nowrap' }}>★ {stars}/{RUNGS.length}</span>
      <span aria-hidden style={{ flex: 'none', fontFamily: font.display, fontSize: 20 }}>›</span>
    </button>
  )
}

/** A padlock, for a locked rung. */
function Padlock({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden style={{ display: 'block' }}>
      <path d="M4 6.2V4.6a3 3 0 0 1 6 0v1.6" fill="none" stroke={color.muted} strokeWidth={1.8} />
      <rect x={2.4} y={6.2} width={9.2} height={6.6} rx={1.2} fill={color.muted} />
    </svg>
  )
}

/** A rung's badge: locked (dashed, a padlock), open (its number) or cleared (gold, ✓). */
export function RungBadge({ n, state, size = 30 }: { n: number; state: 'locked' | 'open' | 'cleared'; size?: number }) {
  return (
    <span aria-hidden style={{ width: size, height: size, borderRadius: '50%', flex: 'none', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: font.display, fontSize: size * 0.6, lineHeight: 1, color: color.ink,
      ...(state === 'locked' ? { border: '2px dashed ' + color.muted, background: 'transparent' }
        : state === 'open' ? { border: '2.5px solid ' + color.ink, background: color.white, boxShadow: '0 2px 0 ' + color.ink }
        : { border: '2.5px solid ' + color.ink, background: color.gold, boxShadow: '0 2px 0 ' + color.ink }) }}>
      {state === 'locked' ? <Padlock size={size * 0.44} /> : state === 'open' ? n : '✓'}
    </span>
  )
}

/** The radio dot at a pickable row's end. */
function RadioDot({ picked, onInk }: { picked: boolean; onInk?: boolean }) {
  return (
    <span aria-hidden style={{ width: 22, height: 22, flex: 'none', borderRadius: '50%', border: '2px solid ' + (onInk ? color.card : color.ink), boxSizing: 'border-box',
      background: picked ? (onInk ? color.gold : color.ink) : onInk ? 'transparent' : color.white,
      display: 'flex', alignItems: 'center', justifyContent: 'center', color: onInk ? color.ink : color.gold, fontFamily: font.body, fontWeight: 700, fontSize: 13 }}>{picked ? '●' : ''}</span>
  )
}

/** One rung of a ladder in the sheet. */
function RungRow({ rung, state, tries, picked, onPick }: { rung: Rung; state: 'locked' | 'open' | 'cleared'; tries: number; picked: boolean; onPick: () => void }) {
  const locked = state === 'locked'
  return (
    <div role="radio" aria-checked={picked} aria-disabled={locked} aria-label={`Rung ${rung.n}, ${LEVEL_LABEL[rung.level]}: ${rungLine(rung)}${locked ? ', locked' : state === 'cleared' ? ', cleared' : ''}`}
      {...(locked ? {} : { 'data-sfx': 'toggle' })} onClick={locked ? undefined : onPick}
      style={{ flex: '1 0 auto', minHeight: 54, display: 'flex', alignItems: 'center', gap: 10, padding: '6px 10px', borderTop: '1.5px solid rgba(43,33,25,.18)', cursor: locked ? 'default' : 'pointer',
        background: picked ? 'linear-gradient(90deg, ' + color.gold + ' 0 5px, rgba(244,205,75,.28) 5px)' : 'transparent', opacity: locked ? 0.6 : 1 }}>
      <RungBadge n={rung.n} state={state} />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontFamily: font.display, fontSize: 18, letterSpacing: '.03em', lineHeight: 1, whiteSpace: 'nowrap' }}>RUNG {rung.n} · {LEVEL_SHORT[rung.level]}</div>
        <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.muted, marginTop: 3 }}>{locked ? `Clear rung ${rung.n - 1} to open` : rungLine(rung)}</div>
      </div>
      {state === 'cleared'
        ? <span style={{ flex: 'none', transform: 'rotate(-6deg)', border: '2px solid ' + color.stamp, color: color.stamp, background: color.card, fontFamily: font.display, fontSize: 13, letterSpacing: '.06em', padding: '2px 6px 0', whiteSpace: 'nowrap' }}>CLEARED</span>
        : !locked && tries ? <span style={{ flex: 'none', fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.muted, whiteSpace: 'nowrap' }}>{tries} {tries === 1 ? 'try' : 'tries'}</span> : null}
      {!locked ? <RadioDot picked={picked} /> : null}
    </div>
  )
}

/** The day's deal: the date, its set, against the Champion, one try; played, it says how it went. */
function DailyCard({ today, daily, taken, picked, onPick }: { today: string; daily: DailyV1 | null; taken?: string; picked: boolean; onPick: () => void }) {
  const done = playedToday(daily, today) ? daily : null
  const can = !done && !taken
  const narrow = viewW() < 400
  return (
    <div role="radio" aria-checked={picked} aria-disabled={!can} {...(can ? { 'data-sfx': 'toggle' } : {})} onClick={can ? onPick : undefined}
      style={{ flex: 'none', position: 'relative', display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 12px 11px', cursor: can ? 'pointer' : 'default',
        background: color.ink, color: color.card, borderRadius: radius.button, boxShadow: picked ? '0 0 0 3px ' + color.gold + ', 3px 3px 0 3px #000' : '3px 3px 0 #000' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {/* a small phone puts the date under the title, so the set tag and the dot keep the line */}
        <span style={{ display: 'flex', flexDirection: narrow ? 'column' : 'row', alignItems: narrow ? 'flex-start' : 'center', gap: narrow ? 3 : 8, minWidth: 0 }}>
          <span style={{ fontFamily: font.display, fontSize: 24, letterSpacing: '.04em', lineHeight: 1, whiteSpace: 'nowrap' }}>TODAY’S DEAL</span>
          <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12, letterSpacing: '.08em', color: color.gold, whiteSpace: 'nowrap' }}>{dayLabel(today)}</span>
        </span>
        <span style={{ marginLeft: 'auto' }} />
        <SetTag set={dailySet(today)} onInk />
        {can ? <RadioDot picked={picked} onInk /> : null}
      </div>
      <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 13, color: color.mutedOnInk, lineHeight: 1.25, ...(done ? { paddingRight: 78 } : {}) }}>
        {done
          ? <><b style={{ color: done.res === 'w' ? color.gold : color.card, fontWeight: 700 }}>{marginLine(done.res!, done.vp ?? 0, done.opp ?? 0)}</b> · {done.vp ?? 0}–{done.opp ?? 0} VP · {done.ranked ? 'Compare in You → Leaderboards' : 'played unranked'}</>
          : taken ? <>You started today’s deal in room <b style={{ color: color.card }}>{taken}</b>: finish it there.</>
          : 'The same deal for everyone, against the Champion. One ranked try a day.'}
      </div>
      {done ? <span aria-hidden style={{ position: 'absolute', right: 10, bottom: 6, transform: 'rotate(-7deg)', border: '2.5px solid ' + color.stamp, color: color.stamp, background: color.card,
        fontFamily: font.display, fontSize: 15, letterSpacing: '.06em', padding: '2px 7px 0' }}>PLAYED</span> : null}
    </div>
  )
}

/** The solo challenges sheet (the setup sheet's chrome): the day's deal, then a ladder (BASE SET | WAR OF LIGHT) of six
 *  rungs. Tapping one picks it; the screen's tray plays it. */
export function ChallengeSheet({ ladder, daily, today, set, onSet, pick, onPick, taken, note, onClose }: {
  ladder: LadderV1; daily: DailyV1 | null; today: string
  /** the ladder shown */
  set: ChallengeSet; onSet: (set: ChallengeSet) => void
  pick: ChallengePick | null; onPick: (p: ChallengePick) => void
  /** the room today's ranked try was started in, when it isn't this one */
  taken?: string
  /** a line under the list (an error, the Champion loading) */
  note?: string
  onClose: () => void
}) {
  const tight = viewH() < 700
  const rungs = rungsOf(set)
  const cleared = rungs.filter(r => isCleared(ladder, r.id)).length
  const seg = (on: boolean): React.CSSProperties => ({ flex: 1, minWidth: 0, border: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, fontFamily: font.display, fontSize: 18, letterSpacing: '.04em',
    background: on ? color.ink : color.card, color: on ? color.card : color.ink, cursor: on ? 'default' : 'pointer', whiteSpace: 'nowrap' })
  return (
    <div style={{ position: 'fixed', left: 0, right: 0, top: 0, bottom: 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 68px)', zIndex: 40 }}>
      <div data-sfx="sheetClose" onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(43,33,25,.55)' }} />
      <div className="dc-anim dc-rise dc-ease-out" style={{ position: 'absolute', left: 0, right: 0, top: 'calc(var(--dc-safe-top, var(--pg-safe-top, env(safe-area-inset-top, 0px))) + ' + (tight ? 24 : 72) + 'px)',
        bottom: 0, background: color.card, border: '2.5px solid ' + color.ink, borderBottom: 0, borderRadius: '12px 12px 0 0', boxShadow: '0 -3px 0 ' + color.ink,
        padding: '12px 12px 10px', display: 'flex', flexDirection: 'column', gap: tight ? 8 : 12, overflowY: 'auto', color: color.ink }}>
        <div style={{ flex: 'none', height: 30, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontFamily: font.display, fontSize: 24, letterSpacing: '.04em' }}>SOLO CHALLENGES</span>
          <button type="button" data-sfx="sheetClose" onClick={onClose} aria-label="Close" style={{ width: 44, height: 44, margin: '-7px -6px -7px 0', border: 0, background: 'transparent', fontFamily: font.body, fontWeight: 700, fontSize: 22, color: color.ink, cursor: 'pointer' }}>×</button>
        </div>
        <div role="radiogroup" aria-label="Today's deal" style={{ flex: 'none', display: 'flex', flexDirection: 'column' }}>
          <DailyCard today={today} daily={daily} {...(taken ? { taken } : {})} picked={pick?.kind === 'daily'} onPick={() => onPick({ kind: 'daily' })} />
        </div>
        <div style={{ flex: 'none', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginTop: tight ? 0 : 2 }}>
          <span style={{ fontFamily: font.display, fontSize: 22, letterSpacing: '.04em' }}>THE LADDERS</span>
          <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.muted, whiteSpace: 'nowrap' }}>Badges stay on this phone</span>
        </div>
        <div role="radiogroup" aria-label="Ladder" style={{ flex: 'none', height: 50, boxSizing: 'border-box', display: 'flex', border: '2.5px solid ' + color.ink, borderRadius: 6, overflow: 'hidden', background: color.ink, boxShadow: shadow.major }}>
          <button type="button" data-sfx="set:base" role="radio" aria-checked={set === 'base'} onClick={set === 'base' ? undefined : () => onSet('base')} style={{ ...seg(set === 'base'), borderRadius: '3.5px 0 0 3.5px' }}>BASE SET</button>
          <button type="button" data-sfx="set:wol" role="radio" aria-checked={set === 'wol'} onClick={set === 'wol' ? undefined : () => onSet('wol')} style={{ ...seg(set === 'wol'), borderLeft: '2px solid ' + color.ink, borderRadius: '0 3.5px 3.5px 0' }}><WolSetMark size={15} onInk={set === 'wol'} />WAR OF LIGHT</button>
        </div>
        {cleared === rungs.length ? (
          <div role="status" style={{ flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, height: 40, background: color.gold, border: '2.5px solid ' + color.ink, borderRadius: 6,
            boxShadow: shadow.major, fontFamily: font.display, fontSize: 19, letterSpacing: '.05em', whiteSpace: 'nowrap' }}>★ {SET_NAME[set]} LADDER CLEARED ★</div>
        ) : null}
        <div role="radiogroup" aria-label={`${SET_NAME[set]} ladder`} style={{ flex: '1 0 auto', display: 'flex', flexDirection: 'column', border: '2px solid ' + color.ink, borderRadius: 6, background: color.white, overflow: 'hidden' }}>
          <Header>{SET_NAME[set]} · {cleared} OF {rungs.length} CLEARED · YOU AGAINST ONE BOT</Header>
          {rungs.map((r, i) => {
            const state = isCleared(ladder, r.id) ? 'cleared' : i === 0 || isCleared(ladder, rungs[i - 1].id) ? 'open' : 'locked'
            return <RungRow key={r.id} rung={r} state={state} tries={ladder.rungs[r.id]?.tries ?? 0} picked={pick?.kind === 'rung' && pick.id === r.id} onPick={() => onPick({ kind: 'rung', id: r.id })} />
          })}
        </div>
        {note ? <div role="alert" style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 13, color: color.stamp }}>{note}</div> : null}
      </div>
    </div>
  )
}

/** The end screen's line for a challenge: a rung cleared (its badge stamped) or not yet, or the day's deal's result. */
export function ChallengeEndStrip({ kind, rung, res, vp, opp, unranked }: { kind: 'ladder' | 'daily'; rung?: Rung; res: 'w' | 'd' | 'l'; vp: number; opp: number
  /** the day's deal played without the server: not on the day's table */
  unranked?: boolean }) {
  const won = res !== 'l'
  const head = kind === 'daily' ? `TODAY’S DEAL · ${marginLine(res, vp, opp).toUpperCase()} · ${vp}–${opp}` : won ? `RUNG ${rung?.n ?? ''} CLEARED ★` : `RUNG ${rung?.n ?? ''} · NOT YET`
  const line = kind === 'daily' ? (unranked ? 'Played unranked: not on the daily deal table' : 'Compare in You → Leaderboards → DC')
    : won ? `${vp}–${opp} VP against ${rung ? LEVEL_LABEL[rung.level] : 'the bot'}${rung && rung.n < 6 ? ` · rung ${rung.n + 1} is open` : ' · the ladder’s last rung'}`
    : `${marginLine(res, vp, opp)} · ${vp}–${opp} VP · try again, the same ${rung?.kind === 'hero' ? 'hero' : 'deal'}`
  return (
    <div role="status" data-dc="challengeEnd" style={{ flex: 'none', minHeight: 48, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 10, padding: '6px 10px 6px 8px',
      background: color.ink, color: color.card, borderRadius: radius.mini, boxShadow: shadow.tile, borderTop: '2.5px solid ' + (won ? color.gold : color.mutedOnInk) }}>
      {kind === 'ladder' && rung ? <RungBadge n={rung.n} state={won ? 'cleared' : 'open'} size={32} /> : <span aria-hidden style={{ fontFamily: font.display, fontSize: 26, color: won ? color.gold : color.mutedOnInk, width: 32, textAlign: 'center', flex: 'none' }}>{won ? '★' : '☆'}</span>}
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontFamily: font.display, fontSize: 19, letterSpacing: '.04em', lineHeight: 1, color: won ? color.gold : color.card, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{head}</div>
        <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.mutedOnInk, marginTop: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{line}</div>
      </div>
    </div>
  )
}
