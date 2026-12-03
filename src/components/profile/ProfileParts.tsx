// The You sheet's three pieces, each dressed in the lamp of the game it's about: the player card (name, totals, form),
// the shelf of game cards (one per game played, with its rating) and the game history (a ticket per game).
import { useState } from 'react'
import { C, T, chalkA, inkA } from '../../design/tokens'
import { HOUSE_LAMP } from '../../design/tokens'
import { getGame } from '../../design/games'
import { Icon } from '../../design/icons'
import type { IconName } from '../../design/icons'
import { PrintedCardBack } from '../../design/components/PrintedCardBack'
import { SecondaryButton } from '../../design/components'
import { rate } from '../../utils/stats'
import { resultWord } from '../../utils/records/profileStats'
import type { GameLine } from '../../utils/records/profileStats'
import type { GameRecordV1 } from '../../utils/records/types'
import { ratingStatus } from '../../utils/board/rank'
import type { BoardEntry } from '../../utils/board/rank'
import { bigNumber, displayFor, gameName, useGrown } from './gameSkin'

const VARIANT: Record<string, string> = { troubleBrewing: 'Trouble Brewing', badMoonRising: 'Bad Moon Rising', prey: 'Prey' }
const variantName = (v?: string) => (v ? VARIANT[v] ?? v : '')
const ellipsis = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const

// ── The player card ──────────────────────────────────────────────────────────

/** One game as a pip: filled for a win, half for a draw, a ring for a loss, a dot for a game with no result. */
function Pip({ result }: { result: string }) {
  const size = 14
  const base = { width: size, height: size, borderRadius: '50%', boxSizing: 'border-box', flex: 'none' } as const
  if (result === 'win') return <span title="Won" style={{ ...base, background: C.ink }} />
  if (result === 'draw') return <span title="Drew" style={{ ...base, border: `2px solid ${C.ink}`, background: `linear-gradient(90deg, ${C.ink} 50%, transparent 50%)` }} />
  if (result === 'loss') return <span title="Lost" style={{ ...base, border: `2px solid ${inkA(0.55)}` }} />
  return <span title="Played" style={{ ...base, width: 6, height: 6, margin: 4, background: inkA(0.4) }} />
}

export function PlayerCard({ name, since, lines, form, onRename, renaming }: {
  name: string
  since: number | null
  lines: GameLine[]
  /** results, newest first */
  form: string[]
  onRename: () => void
  renaming: boolean
}) {
  const games = lines.reduce((t, l) => t + l.games, 0)
  const wins = lines.reduce((t, l) => t + l.wins, 0)
  const decided = lines.reduce((t, l) => t + l.games - l.none, 0)
  const pct = rate(wins, decided)
  const stats: { label: string; value: string }[] = [
    { label: games === 1 ? 'game' : 'games', value: String(games) },
    { label: 'won', value: String(wins) },
    { label: 'win rate', value: pct ?? '–' },
  ]
  const lastTwelve = form.slice(0, 12).reverse() // oldest to newest, left to right
  return (
    <div style={{ background: C.bone, borderRadius: 18, boxShadow: `0 3px 0 ${C.boneEdge}`, overflow: 'hidden', color: C.ink }}>
      <div aria-hidden style={{ height: 38, position: 'relative', background: HOUSE_LAMP.deep }}>
        <PrintedCardBack id="lattice" lamp={HOUSE_LAMP} width={460} height={38} style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' }} />
      </div>
      <div style={{ padding: '12px 16px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ ...T.title, fontSize: 32, lineHeight: '36px', color: C.ink, ...ellipsis }}>{name || 'Player'}</div>
            <div style={{ ...T.small, color: inkA(0.72), marginTop: 2 }}>{since ? `Playing since ${new Date(since).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}` : 'No games yet'}</div>
          </div>
          <button type="button" className="pg-focus" onClick={onRename} aria-expanded={renaming}
            style={{ ...T.small, flex: 'none', minHeight: 36, padding: '0 12px', borderRadius: 999, border: `1.5px solid ${inkA(0.4)}`, background: 'transparent', color: C.ink, cursor: 'pointer' }}>
            {renaming ? 'Done' : 'Change name'}
          </button>
        </div>

        <div style={{ display: 'flex', margin: lastTwelve.length ? '14px 0 12px' : '14px 0 0', borderTop: `1.5px solid ${inkA(0.18)}`, borderBottom: lastTwelve.length ? `1.5px solid ${inkA(0.18)}` : 'none' }}>
          {stats.map((s, i) => (
            <div key={s.label} style={{ flex: 1, padding: '10px 0', textAlign: 'center', borderLeft: i ? `1.5px solid ${inkA(0.18)}` : 'none' }}>
              <div style={{ ...bigNumber(28), color: C.ink }}>{s.value}</div>
              <div style={{ ...T.small, color: inkA(0.72) }}>{s.label}</div>
            </div>
          ))}
        </div>

        {lastTwelve.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div role="img" aria-label={`Your last ${lastTwelve.length} games, oldest to newest`} style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center', flex: 1, minWidth: 0 }}>
              {lastTwelve.map((r, i) => <Pip key={i} result={r} />)}
            </div>
            <span style={{ ...T.small, color: inkA(0.72), flex: 'none' }}>latest games</span>
          </div>
        )}
      </div>
    </div>
  )
}

// ── The shelf of games ───────────────────────────────────────────────────────

function GameCard({ line, entry, grown }: { line: GameLine; entry?: BoardEntry; grown: boolean }) {
  const g = getGame(line.game)
  const lamp = g?.lamp
  const accent = lamp?.accent ?? C.chalk
  const total = Math.max(1, line.games)
  const parts = [
    { n: line.wins, color: accent },
    { n: line.draws, color: chalkA(0.55) },
    { n: line.losses, color: chalkA(0.16) },
  ]
  const decided = line.games - line.none
  const pct = rate(line.wins, decided)
  return (
    <div style={{ flex: 'none', width: 158, borderRadius: 16, overflow: 'hidden', background: lamp?.table ?? C.houseRaised, boxShadow: `0 0 0 1px ${chalkA(0.08)}, 0 3px 0 ${lamp?.wood ?? C.houseHud}` }}>
      <div aria-hidden style={{ position: 'relative', height: 54, background: lamp?.deep }}>
        {g && lamp && <PrintedCardBack id={g.cardBack} lamp={lamp} width={158} height={54} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />}
        {g && lamp && (
          <div style={{ position: 'absolute', left: 12, bottom: -18, width: 40, height: 40, borderRadius: '50%', background: lamp.table, display: 'grid', placeItems: 'center', boxShadow: `0 0 0 2px ${lamp.accent}` }}>
            <Icon name={g.emblem as IconName} size={24} color={lamp.accent} />
          </div>
        )}
      </div>
      <div style={{ padding: '24px 12px 12px' }}>
        <div style={{ ...(lamp ? displayFor(lamp) : {}), fontWeight: 700, fontSize: 18, lineHeight: '22px', color: accent, ...ellipsis }}>{gameName(line.game)}</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 6 }}>
          <span style={{ ...bigNumber(32), color: C.chalk }}>{entry ? entry.rating : line.wins}</span>
          <span style={{ ...T.small, color: chalkA(0.78) }}>{entry ? 'rating' : line.wins === 1 ? 'win' : 'wins'}</span>
        </div>
        <div style={{ ...T.small, color: chalkA(0.78), marginTop: 2, minHeight: 34 }}>{entry ? ratingStatus(entry.g) : ''}</div>
        <div aria-hidden style={{ display: 'flex', height: 6, borderRadius: 3, overflow: 'hidden', margin: '10px 0 6px', background: chalkA(0.08) }}>
          {parts.map((p, i) => <div key={i} style={{ width: grown ? `${(p.n / total) * 100}%` : '0%', background: p.color, transition: 'width 600ms cubic-bezier(.2,.8,.2,1)' }} />)}
        </div>
        <div style={{ ...T.small, color: chalkA(0.8) }}>
          {line.games} {line.games === 1 ? 'game' : 'games'}{pct ? `, ${pct} won` : line.wins ? `, ${line.wins} won` : ''}
        </div>
      </div>
    </div>
  )
}

export function GameShelf({ lines, ratings }: { lines: GameLine[]; ratings: Record<string, BoardEntry> }) {
  const grown = useGrown()
  return (
    <div style={{ display: 'flex', gap: 10, overflowX: 'auto', padding: '2px 2px 10px' }}>
      {lines.map(l => <GameCard key={l.game} line={l} entry={ratings[l.game]} grown={grown} />)}
    </div>
  )
}

// ── The game history ─────────────────────────────────────────────────────────

/** The result as a rubber stamp on the ticket: tilted, set in the game's own display face. */
function Stamp({ result, lampId }: { result: string; lampId: string }) {
  const lamp = getGame(lampId)?.lamp
  const font = lamp ? displayFor(lamp) : {}
  const style = (() => {
    if (result === 'win') return { color: C.ink, background: lamp?.accent ?? C.chalk, border: '2px solid transparent' }
    if (result === 'loss') return { color: C.evil, background: 'transparent', border: `2px solid ${C.evil}` }
    if (result === 'draw') return { color: C.chalk, background: 'transparent', border: `2px solid ${chalkA(0.7)}` }
    return { color: chalkA(0.8), background: 'transparent', border: `2px dashed ${chalkA(0.4)}` }
  })()
  return (
    <span style={{ ...font, flex: 'none', fontWeight: 700, fontSize: 17, lineHeight: '20px', padding: '4px 10px', borderRadius: 8, transform: 'rotate(-4deg)', ...style }}>
      {resultWord(result)}
    </span>
  )
}

/** Who was there, from this player's side: "with Mara, Teo", or "Mara won". */
function withLine(rec: GameRecordV1): string {
  const others = Object.entries(rec.players ?? {}).filter(([id, p]) => id !== rec.me && !p.bot).map(([, p]) => ({ name: p.name, won: p.won }))
  if (!others.length) return rec.n === 1 ? 'On your own' : ''
  const list = (xs: { name: string }[]) => (xs.length > 3 ? `${xs.slice(0, 3).map(x => x.name).join(', ')} and ${xs.length - 3} more` : xs.map(x => x.name).join(', '))
  if (rec.result === 'loss') {
    const winners = others.filter(o => o.won)
    if (winners.length && winners.length <= 2) return `${list(winners)} won`
  }
  return `with ${list(others)}`
}

/** A game's ticket; with `onReview` (this phone kept the game's review and log) the whole ticket opens it. */
function Ticket({ rec, onReview }: { rec: GameRecordV1; onReview?: () => void }) {
  const g = getGame(rec.game)
  const lamp = g?.lamp
  const d = new Date(rec.at)
  const sub = [variantName(rec.variant), rec.by].filter(Boolean).join(', ')
  const who = withLine(rec)
  const Box = onReview ? 'button' : 'div'
  return (
    <Box {...(onReview ? { type: 'button' as const, onClick: onReview, className: 'pg-focus', 'aria-label': `${gameName(rec.game)}, ${d.toLocaleDateString()}: review and full log` } : {})}
      style={{ display: 'flex', alignItems: 'stretch', width: '100%', minHeight: 44, padding: 0, border: 0, font: 'inherit', textAlign: 'left', cursor: onReview ? 'pointer' : undefined, color: 'inherit',
        borderRadius: 14, overflow: 'hidden', marginBottom: 8, background: lamp?.table ?? C.houseRaised, boxShadow: `0 0 0 1px ${chalkA(0.07)}, 0 2px 0 ${lamp?.wood ?? C.houseHud}` }}>
      <div style={{ flex: 'none', width: 54, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: lamp?.deep ?? C.houseHud, borderRight: `2px dashed ${chalkA(0.22)}` }}>
        <span style={{ ...bigNumber(22), color: C.chalk }}>{d.getDate()}</span>
        <span style={{ ...T.small, color: chalkA(0.82) }}>{d.toLocaleDateString(undefined, { month: 'short' })}</span>
      </div>
      <div style={{ flex: 1, minWidth: 0, padding: '10px 12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {g && lamp && <Icon name={g.emblem as IconName} size={18} color={lamp.accent} />}
          <span style={{ ...(lamp ? displayFor(lamp) : {}), fontWeight: 700, fontSize: 17, lineHeight: '22px', color: lamp?.accent ?? C.chalk, ...ellipsis }}>{gameName(rec.game)}</span>
        </div>
        {sub && <div style={{ ...T.small, color: chalkA(0.8), ...ellipsis }}>{sub}</div>}
        <div style={{ ...T.small, color: chalkA(0.8), ...ellipsis }}>{who || `${rec.n} players`}</div>
        {onReview && <div style={{ ...T.small, fontWeight: 700, color: lamp?.accent ?? C.chalk, marginTop: 3, ...ellipsis }}>Review and full log ›</div>}
      </div>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', padding: '0 12px 0 0' }}>
        <Stamp result={rec.result} lampId={rec.game} />
      </div>
    </Box>
  )
}

/** A heading for a run of tickets from the same month. */
const monthOf = (at: number) => new Date(at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

export function GameHistory({ games, step = 8, reviewable, onReview }: { games: { id: string; rec: GameRecordV1 }[]; step?: number
  /** this phone kept the game's review and full log (DC: War of Light and the base set) */
  reviewable?: (id: string) => boolean
  onReview?: (id: string) => void }) {
  const [shown, setShown] = useState(step)
  const list = games.slice(0, shown)
  let last = ''
  return (
    <div>
      {list.map(({ id, rec }) => {
        const m = monthOf(rec.at)
        const head = m !== last
        last = m
        return (
          <div key={id}>
            {head && <div style={{ ...T.label, color: C.smoke, margin: '12px 0 6px' }}>{m}</div>}
            <Ticket rec={rec} {...(onReview && reviewable?.(id) ? { onReview: () => onReview(id) } : {})} />
          </div>
        )
      })}
      {games.length > shown && <div style={{ marginTop: 4 }}><SecondaryButton compact label={`Show ${Math.min(step, games.length - shown)} more`} onClick={() => setShown(n => n + step)} /></div>}
    </div>
  )
}

