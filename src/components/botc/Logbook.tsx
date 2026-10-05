// The logs in pictures (final_A/log/HANDOFF_LOG.md). The Game log (public) and your night history (private), drawn
// with the log symbols (design/logSymbols.ts), the players' tokens and the role medallions, a short caption under
// every line, and sticky Night / Day headings.
//
// Exports
//   GameLogView     the Game log sheet's content: filter chips, a player strip, Words on/off, the dead, then a page
//                   per Night / Day, newest first
//   NightHistory    the night history in My card: a page per night, newest first, a line per thing you did or learned
//   LogSymbol, LogToken, LogBadge, LogLine, PhaseHeading    the parts, for the end-of-game reveal later
import { useMemo, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { GameState, GameEvent, NightLogEntry, NightEntry, RoleId, Player } from '../../types/game'
import { ROLES } from '../../data/roles'
import { C, T, chalkA, CLOCKTOWER } from '../../design/tokens'
import { useGameTheme } from '../../design/theme'
import { Icon } from '../../design/icons'
import { Medallion } from '../../design/components'
import { initialsFor } from '../../design/utils'
import { LOG_SYMBOLS, logStroke } from '../../design/logSymbols'
import type { LogSymbolId, LogFamily } from '../../design/logSymbols'

// ── The parts ────────────────────────────────────────────────────────────────────────────────────

/** A log symbol at 16, 20 or 24 px (stroke from logStroke). Decorative: the line's caption and label say it. */
export function LogSymbol({ id, size = 20, color }: { id: LogSymbolId; size?: number; color?: string }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={logStroke(size)}
      strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', flex: 'none', color }}>
      <path d={LOG_SYMBOLS[id].d} />
    </svg>
  )
}

/**
 * The badge a line starts with. Its SHAPE is the kind (colour only helps): a dark disc for a death or an execution,
 * an outlined tile for the day's public acts (nominations, the Slayer, the Moonchild), a filled accent tile for
 * what you learned. Night acts have no badge: their symbol sits between the players.
 */
export function LogBadge({ id, family, size = 28, faded }: { id: LogSymbolId; family?: LogFamily; size?: number; faded?: boolean }) {
  const { lamp } = useGameTheme()
  const fam = family ?? LOG_SYMBOLS[id].family
  const box: CSSProperties = { width: size, height: size, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: faded ? 0.6 : 1 }
  if (fam === 'death') return <span aria-hidden style={{ ...box, borderRadius: '50%', background: '#0E0918', boxShadow: `inset 0 0 0 1px ${chalkA(0.22)}`, color: C.chalk }}><LogSymbol id={id} size={size - 10} /></span>
  if (fam === 'info') return <span aria-hidden style={{ ...box, borderRadius: 7, background: `color-mix(in srgb, ${lamp.accent} 16%, transparent)`, color: lamp.accent }}><LogSymbol id={id} size={size - 10} /></span>
  return <span aria-hidden style={{ ...box, borderRadius: 7, boxShadow: `inset 0 0 0 1.5px ${chalkA(0.35)}`, color: C.chalk }}><LogSymbol id={id} size={size - 10} /></span>
}

/**
 * A player, small: a wooden disc with their initials. Dead: dark, with a pale notch (the dead token's shape), and a
 * dot if their ghost vote is unspent. You: the gold double ring, as everywhere. `side`: their alignment, only where
 * you may know it (your evil team; the end-of-game reveal): a blue circle or a red horned pip, shape and colour.
 */
export function LogToken({ p, initials, you, size = 24, side }: { p?: Player; initials: string; you?: boolean; size?: number; side?: 'good' | 'evil' }) {
  const { lamp } = useGameTheme()
  const dead = p ? !p.alive : false
  const ct = lamp.display === 'cinzel'
  const ring = you ? `0 0 0 1.5px ${lamp.you}, 0 0 0 3px ${CLOCKTOWER.raised}, 0 0 0 4.5px ${lamp.you}` : `inset 0 0 0 1px ${chalkA(dead ? 0.22 : 0.4)}, 0 1.5px 0 ${CLOCKTOWER.woodEdge}`
  return (
    <span aria-hidden style={{ position: 'relative', width: size, height: size, flex: 'none', display: 'inline-flex' }}>
      <span style={{
        width: size, height: size, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        background: dead ? '#140C26' : ct ? `${CLOCKTOWER.woodGrain}, ${CLOCKTOWER.wood}` : lamp.raised, boxShadow: ring,
        ...T.label, fontWeight: 650, fontSize: size >= 24 ? 10 : 9, lineHeight: 1, color: dead ? C.smoke : C.chalk,
      }}>{initials}</span>
      {dead && <span style={{ position: 'absolute', left: '50%', top: -3, width: 8, height: 5, marginLeft: -4, background: chalkA(0.8), clipPath: 'polygon(0 0,100% 0,100% 45%,50% 100%,0 45%)' }} />}
      {dead && p && !p.ghostVoteUsed && <span style={{ position: 'absolute', right: -2, bottom: -2, width: 7, height: 7, borderRadius: '50%', background: chalkA(0.9), boxShadow: `0 0 0 1.5px ${CLOCKTOWER.raised}` }} />}
      {side && (
        <span style={{ position: 'absolute', right: -3, bottom: -3, display: 'flex', color: side === 'good' ? C.good : C.evil, background: CLOCKTOWER.raised, borderRadius: '50%' }}>
          <Icon name={side} size={11} strokeWidth={2.4} />
        </span>
      )}
    </span>
  )
}

/** A Night / Day heading that stays at the top of the sheet while its page scrolls under it. */
export function PhaseHeading({ phase, n, note }: { phase: 'night' | 'day'; n: number; note?: string }) {
  const { lamp } = useGameTheme()
  return (
    <h3 style={{ position: 'sticky', top: 0, zIndex: 1, margin: 0, padding: '12px 0 6px', display: 'flex', alignItems: 'center', gap: 8, background: lamp.display === 'cinzel' ? CLOCKTOWER.raised : lamp.raised }}>
      <span aria-hidden style={{ display: 'flex', color: phase === 'night' ? '#C9D3FF' : '#E9D7A6' }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {phase === 'night'
            ? <path d="M15.5 3.5A8.5 8.5 0 1 0 20.5 15 7 7 0 0 1 15.5 3.5z" />
            : <path d="M7.5 12a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />}
        </svg>
      </span>
      <span style={{ ...T.label, color: C.chalk }}>{phase === 'night' ? 'Night' : 'Day'} {n}</span>
      {note && <span style={{ ...T.small, color: C.smoke }}>{note}</span>}
      <span aria-hidden style={{ flex: 1, height: 1, background: chalkA(0.12) }} />
    </h3>
  )
}

/**
 * One line: [badge] the picture (players, symbols, medallions) … [meta], and under it the caption in words. The whole
 * line is one target: its accessible name is the caption. `compact` hides the caption (the picture keeps the line).
 */
export function LogLine({ badge, children, meta, caption, compact, onTap, open, more }: {
  badge?: ReactNode; children: ReactNode; meta?: ReactNode; caption: string; compact?: boolean
  onTap?: () => void; open?: boolean; more?: ReactNode
}) {
  const body = (
    <>
      <span style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%' }}>
        {badge ?? <span style={{ width: 28, flex: 'none' }} />}
        <span aria-hidden style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', flex: 1, minWidth: 0 }}>{children}</span>
        {meta}
      </span>
      {!compact && <span aria-hidden style={{ display: 'block', ...T.small, color: C.smoke, margin: '3px 0 0 38px' }}>{caption}</span>}
      {open && more}
    </>
  )
  const style: CSSProperties = { display: 'block', width: '100%', textAlign: 'left', padding: compact ? '6px 0' : '8px 0', minHeight: onTap ? 44 : undefined, boxSizing: 'border-box', borderBottom: `1px solid ${chalkA(0.06)}` }
  if (onTap) return <button type="button" className="pg-focus" onClick={onTap} aria-expanded={open} aria-label={caption} style={{ ...style, background: 'transparent', color: 'inherit' }}>{body}</button>
  return <div role="group" aria-label={caption} style={style}>{body}</div>
}

/** Names and initials for a room, and the bits every line needs. */
export function useRoom(gs: GameState, myPlayerId: string) {
  return useMemo(() => {
    const order = (gs.seatOrder ?? Object.keys(gs.players)).filter(id => gs.players[id])
    const inits = initialsFor(order.map(id => gs.players[id].name))
    const name = (id?: string | null) => (id === myPlayerId ? 'You' : (id && gs.players[id]?.name) || 'Someone')
    /** The name where it isn't the start of a sentence ("Lena nominated you"). */
    const obj = (id?: string | null) => (id === myPlayerId ? 'you' : name(id))
    /** "was", or "were" after "You". */
    const was = (id?: string | null) => (id === myPlayerId ? 'were' : 'was')
    const tok = (id?: string | null, size = 24, side?: 'good' | 'evil') => id
      ? <LogToken key={id} p={gs.players[id]} initials={inits[order.indexOf(id)] ?? gs.players[id]?.name.charAt(0) ?? '?'} you={id === myPlayerId} size={size} side={side} />
      : null
    const med = (r?: RoleId, size = 24) => r && ROLES[r] ? <Medallion key={r} roleId={r} size={size} surface={gs.script === 'prey' ? 'prey' : 'day'} /> : null
    return { order, name, obj, was, tok, med }
  }, [gs.players, gs.seatOrder, gs.script, myPlayerId])
}

const list = (names: string[]) => names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

// ── The Game log ─────────────────────────────────────────────────────────────────────────────────
type Kind = 'all' | 'deaths' | 'votes'
const KIND_OF: Record<GameEvent['t'], Kind[]> = {
  nightDeaths: ['deaths'], execution: ['deaths', 'votes'], noExecution: ['votes'], nomination: ['votes'],
  slayer: ['deaths'], virgin: ['deaths', 'votes'], moonchild: ['deaths'],
}
const who = (ev: GameEvent): string[] => {
  switch (ev.t) {
    case 'nightDeaths': return ev.deaths
    case 'nomination': return [ev.nominatorId, ev.nomineeId, ...ev.votes]
    case 'execution': return [ev.id]
    case 'noExecution': return []
    case 'slayer': return [ev.shooterId, ev.targetId]
    case 'virgin': return [ev.nominatorId, ev.virginId]
    case 'moonchild': return [ev.moonchildId ?? '', ev.targetId]
  }
}

export function GameLogView({ gameState, myPlayerId }: { gameState: GameState; myPlayerId: string }) {
  const { lamp } = useGameTheme()
  const room = useRoom(gameState, myPlayerId)
  const [kind, setKind] = useState<Kind>('all')
  const [player, setPlayer] = useState<string | null>(null)
  const [words, setWords] = useState(true)
  const events = gameState.eventLog ?? []
  const dead = room.order.filter(id => !gameState.players[id].alive)

  const shown = events.filter(ev => (kind === 'all' || KIND_OF[ev.t].includes(kind)) && (!player || who(ev).includes(player)))
  const groups: { key: string; phase: 'night' | 'day'; n: number; events: GameEvent[] }[] = []
  for (const ev of shown) {
    const key = `${ev.phase}${ev.n}`
    const last = groups[groups.length - 1]
    if (last?.key === key) last.events.push(ev)
    else groups.push({ key, phase: ev.phase, n: ev.n, events: [ev] })
  }
  groups.reverse()

  const chip = (k: Kind, label: string) => (
    <button key={k} type="button" className="pg-focus" aria-pressed={kind === k} onClick={() => setKind(k)} style={{
      minHeight: 44, padding: '0 4px', background: 'transparent', display: 'flex', alignItems: 'center',
    }}>
      <span style={{ ...T.label, fontSize: 13, padding: '5px 12px', borderRadius: 999, color: kind === k ? C.ink : C.chalk, background: kind === k ? C.chalk : 'transparent', boxShadow: kind === k ? 'none' : `inset 0 0 0 1px ${chalkA(0.3)}` }}>{label}</span>
    </button>
  )

  if (events.length === 0 && dead.length === 0) return <p style={{ ...T.small, color: C.smoke, margin: '8px 0 0' }}>Nothing has happened yet.</p>
  // the sheet keeps its height while you filter (it would otherwise shrink and jump under your thumb)
  return (
    <div style={{ minHeight: 'calc(var(--pg-app-h, 100dvh) * 0.85 - 120px)' }}>
      {/* filters: a kind, a player, words on or off */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        {chip('all', 'All')}{chip('deaths', 'Deaths')}{chip('votes', 'Votes')}
        <span style={{ flex: 1 }} />
        <button type="button" className="pg-focus" role="switch" aria-checked={words} onClick={() => setWords(w => !w)}
          style={{ minHeight: 44, display: 'flex', alignItems: 'center', gap: 8, background: 'transparent', ...T.label, fontSize: 13, color: C.chalk }}>
          Words
          <span aria-hidden style={{ width: 34, height: 20, borderRadius: 999, background: words ? lamp.accent : chalkA(0.2), position: 'relative' }}>
            <span style={{ position: 'absolute', top: 2, left: words ? 16 : 2, width: 16, height: 16, borderRadius: '50%', background: words ? C.ink : C.chalk }} />
          </span>
        </button>
      </div>
      <div role="group" aria-label="Show one player" style={{ display: 'flex', gap: 0, overflowX: 'auto', margin: '0 -4px', paddingBottom: 2 }}>
        {room.order.map(id => (
          <button key={id} type="button" className="pg-focus" aria-pressed={player === id} aria-label={`Only ${room.obj(id)}`}
            onClick={() => setPlayer(player === id ? null : id)}
            style={{ width: 44, height: 44, flex: 'none', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: player && player !== id ? 0.6 : 1 }}>
            <span style={{ borderRadius: '50%', boxShadow: player === id ? `0 0 0 2px ${CLOCKTOWER.raised}, 0 0 0 4px ${C.chalk}` : 'none', display: 'flex' }}>{room.tok(id, 28)}</span>
          </button>
        ))}
      </div>
      {player && <p style={{ ...T.small, color: C.smoke, margin: '2px 0 0' }}>Showing only {room.obj(player)}. Tap again for everyone.</p>}

      {dead.length > 0 && kind !== 'votes' && !player && (
        <div style={{ margin: '10px 0 2px', padding: '8px 10px', borderRadius: 10, background: 'rgba(10,6,22,.3)' }}>
          <div style={{ ...T.small, color: C.smoke }}>The dead, {dead.length}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 12px', marginTop: 6 }}>
            {dead.map(id => (
              <span key={id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {room.tok(id)}<span style={{ ...T.small, color: C.chalk }}>{room.name(id)}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {groups.length === 0 && <p style={{ ...T.small, color: C.smoke, margin: '12px 0 0' }}>Nothing here yet.</p>}
      {groups.map(g => (
        <section key={g.key} aria-label={`${g.phase === 'night' ? 'Night' : 'Day'} ${g.n}`}>
          <PhaseHeading phase={g.phase} n={g.n} />
          {g.events.map((ev, i) => <EventLine key={i} ev={ev} room={room} compact={!words} />)}
        </section>
      ))}
    </div>
  )
}

export type Room = ReturnType<typeof useRoom>

export function EventLine({ ev, room, compact }: { ev: GameEvent; room: Room; compact: boolean }) {
  const [open, setOpen] = useState(false)
  const { name, obj, was, tok, med } = room
  const sym = (id: LogSymbolId) => <LogSymbol id={id} size={20} color={chalkA(0.85)} />
  switch (ev.t) {
    case 'nightDeaths':
      return ev.deaths.length === 0
        ? <LogLine badge={<LogBadge id="died" faded />} caption="No one died." compact={compact}><LogSymbol id="none" size={20} color={C.smoke} /></LogLine>
        : <LogLine badge={<LogBadge id="died" />} caption={`${list(ev.deaths.map((id, i) => (i ? obj(id) : name(id))))} died in the night.`} compact={compact}>{ev.deaths.map(id => tok(id))}</LogLine>
    case 'nomination': {
      const n = ev.votes.length
      return (
        <LogLine badge={<LogBadge id="nominate" />} compact={compact} onTap={() => setOpen(o => !o)} open={open}
          caption={`${name(ev.nominatorId)} nominated ${obj(ev.nomineeId)}. ${n} ${n === 1 ? 'vote' : 'votes'}, ${ev.needed} needed${ev.passed ? ', enough' : ''}.`}
          meta={
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flex: 'none', ...T.label, fontSize: 13, padding: '2px 8px 2px 6px', borderRadius: 999,
              color: ev.passed ? C.ink : C.chalk, background: ev.passed ? C.chalk : 'transparent', boxShadow: ev.passed ? 'none' : `inset 0 0 0 1px ${chalkA(0.3)}` }}>
              <LogSymbol id="vote" size={16} />{n}/{ev.needed}
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden style={{ transform: open ? 'rotate(180deg)' : 'none' }}><path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            </span>
          }
          more={
            <span style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap', margin: '8px 0 2px 38px' }}>
              <LogSymbol id="vote" size={16} color={C.smoke} />
              {n === 0 ? <span style={{ ...T.small, color: C.smoke }}>No one voted.</span> : ev.votes.map(id => tok(id, 20))}
              {n > 0 && <span style={{ ...T.small, color: C.smoke, marginLeft: 4 }}>{list(ev.votes.map((id, i) => (i ? obj(id) : name(id))))}</span>}
            </span>
          }>
          {tok(ev.nominatorId)}{sym('nominate')}{tok(ev.nomineeId)}
        </LogLine>
      )
    }
    case 'execution':
      return (
        <LogLine badge={<LogBadge id="executed" />} compact={compact}
          caption={ev.survived ? `${name(ev.id)} ${was(ev.id)} executed but didn’t die.` : ev.alreadyDead ? `${name(ev.id)} ${was(ev.id)} executed, but ${was(ev.id)} already dead.` : `${name(ev.id)} ${was(ev.id)} executed.`}>
          {tok(ev.id)}{ev.survived && <LogSymbol id="protect" size={18} color={C.chalk} />}{ev.survived && <span style={{ ...T.small, color: C.chalk }}>lived</span>}
        </LogLine>
      )
    case 'noExecution':
      return <LogLine badge={<LogBadge id="executed" faded />} caption="No one was executed." compact={compact}><LogSymbol id="none" size={20} color={C.smoke} /></LogLine>
    case 'slayer':
      return (
        <LogLine badge={<LogBadge id="shot" />} compact={compact}
          caption={`${name(ev.shooterId)} used the Slayer’s shot on ${obj(ev.targetId)}${ev.killed ? `, and ${obj(ev.targetId)} died.` : '. Nothing happened.'}`}>
          {tok(ev.shooterId)}{med('slayer', 20)}{sym('shot')}{tok(ev.targetId)}
          {ev.killed ? <LogSymbol id="died" size={18} color={C.chalk} /> : <LogSymbol id="none" size={18} color={C.smoke} />}
        </LogLine>
      )
    case 'virgin':
      return (
        <LogLine badge={<LogBadge id="executed" />} compact={compact}
          caption={`${name(ev.nominatorId)} nominated the Virgin, ${obj(ev.virginId)}, and ${was(ev.nominatorId)} executed on the spot.`}>
          {tok(ev.nominatorId)}{sym('nominate')}{tok(ev.virginId)}{med('virgin', 20)}<LogSymbol id="is" size={16} color={C.smoke} />{sym('executed')}{tok(ev.nominatorId)}
        </LogLine>
      )
    case 'moonchild':
      return (
        <LogLine badge={<LogBadge id="curse" />} compact={compact}
          caption={`${name(ev.moonchildId)}, the Moonchild, chose ${obj(ev.targetId)} for their curse.`}>
          {tok(ev.moonchildId)}{med('moonchild', 20)}{sym('curse')}{tok(ev.targetId)}
        </LogLine>
      )
  }
}

// ── Your night history ───────────────────────────────────────────────────────────────────────────
const ACT_SYMBOL: Record<string, LogSymbolId> = {
  poison: 'poison', protect: 'protect', attack: 'attack', killSelf: 'attack', master: 'master', drink: 'drink', exorcise: 'block',
  watch: 'watch', guess: 'guess', drunk: 'drunk', resurrect: 'resurrect', curse: 'curse', wait: 'wait', choose: 'is',
  install: 'install', mint: 'mint', audit: 'audit', link: 'link', lock: 'lock', disguise: 'mask',
}
const COUNT_WORDS: Record<string, string> = {
  evilPairs: 'evil pairs', evilNeighbours: 'evil neighbours', woke: 'woke', targeted: 'targeted them', evilBetween: 'evil between', seatsAway: 'seats away',
}

/** Your night history: a page per night, newest first; each line drawn from its entry, or its sentence for older games. */
export function NightHistory({ gameState, myPlayerId, entries }: { gameState: GameState; myPlayerId: string; entries: NightLogEntry[] }) {
  const room = useRoom(gameState, myPlayerId)
  const nights: { n: number; lines: NightLogEntry[] }[] = []
  for (const e of entries) {
    const last = nights[nights.length - 1]
    if (last?.n === e.night) last.lines.push(e)
    else nights.push({ n: e.night, lines: [e] })
  }
  nights.reverse()
  return (
    <div>
      {nights.map((ng, i) => (
        <section key={`${ng.n}-${i}`} aria-label={`Night ${ng.n}`}>
          <PhaseHeading phase="night" n={ng.n} note={i === 0 ? 'latest' : undefined} />
          {ng.lines.map((line, j) => <NightLine key={j} line={line} room={room} me={myPlayerId} />)}
        </section>
      ))}
    </div>
  )
}

/** One night line. `me` is whose line it is (their token starts an act); the gold "you" follows the viewer in `room`. */
export function NightLine({ line, room, me }: { line: NightLogEntry; room: Room; me: string }) {
  const { tok, med } = room
  const e: NightEntry | undefined = line.e
  const cap = line.summary
  const accent = useGameTheme().lamp.accent
  const sym = (id: LogSymbolId, c: string = C.chalk) => <LogSymbol id={id} size={20} color={c} />
  const mark = (yes: boolean) => <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, ...T.label, fontSize: 13, color: C.chalk }}><LogSymbol id={yes ? 'yes' : 'no'} size={20} />{yes ? 'Yes' : 'No'}</span>
  const is = <LogSymbol id="is" size={16} color={C.smoke} />
  if (!e) return <LogLine caption={cap} compact><span style={{ ...T.body, color: C.chalk }}>{cap}</span></LogLine>
  switch (e.k) {
    case 'act': {
      const actor = e.by ?? me
      return (
        <LogLine caption={cap}>
          {tok(actor)}{e.by && med(e.role, 20)}{sym(ACT_SYMBOL[e.act] ?? 'is')}
          {e.targets.map(t => tok(t))}{!e.by && e.role && med(e.role, 20)}
          {e.ok !== undefined && mark(e.ok)}
        </LogLine>
      )
    }
    case 'oneOf':
      return (
        <LogLine badge={<LogBadge id="is" family="info" />} caption={cap}>
          {tok(e.ids[0])}<span style={{ ...T.small, color: C.smoke }}>or</span>{tok(e.ids[1])}{is}
          {e.role ? med(e.role) : <span style={{ ...T.label, fontSize: 13, color: C.chalk }}>a {e.type}</span>}
        </LogLine>
      )
    case 'count':
      return (
        <LogLine badge={<LogBadge id={e.of === 'woke' ? 'watch' : 'is'} family="info" />} caption={cap}>
          {e.ids?.map(id => tok(id))}{e.ids?.length ? is : null}
          <span style={{ minWidth: 26, height: 26, padding: '0 6px', boxSizing: 'border-box', borderRadius: 7, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: C.chalk, color: C.ink, ...T.tally, fontSize: 16, lineHeight: 1 }}>{e.n}</span>
          <span style={{ ...T.small, color: C.chalk }}>{e.label ?? COUNT_WORDS[e.of] ?? ''}</span>
        </LogLine>
      )
    case 'yesNo':
      return (
        <LogLine badge={<LogBadge id={e.yes ? 'yes' : 'no'} family="info" />} caption={cap}>
          {e.ids.map(id => tok(id))}{is}{e.q === 'demon' ? med('imp', 20) : <span style={{ ...T.small, color: C.smoke }}>same side?</span>}{mark(e.yes)}
        </LogLine>
      )
    case 'roleOf':
      return <LogLine badge={<LogBadge id="is" family="info" />} caption={cap}>{tok(e.id)}{is}{med(e.role)}</LogLine>
    case 'team':
      return (
        <LogLine badge={<LogBadge id="team" family="info" />} caption={cap}>
          {e.demonId && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>{tok(e.demonId, 24, 'evil')}{e.youAreDemon && med('imp', 20)}</span>}
          {e.minionIds.map((id, k) => <span key={id} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>{tok(id, 24, 'evil')}{e.minionRoles?.[k] && med(e.minionRoles[k], 20)}</span>)}
          {e.bluffs.length > 0 && <><LogSymbol id="mask" size={20} color={accent} />{e.bluffs.map(r => med(r, 20))}</>}
        </LogLine>
      )
    case 'grimoire':
      return (
        <LogLine badge={<LogBadge id="grimoire" family="info" />} caption={cap}>
          {e.rows.map(r => <span key={r.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 2, opacity: r.alive ? 1 : 0.7 }}>{tok(r.id, 20)}{med(r.role, 20)}</span>)}
        </LogLine>
      )
    case 'roles':
      return <LogLine badge={<LogBadge id="is" family="info" />} caption={cap}>{e.roles.length ? e.roles.map(r => med(r)) : <LogSymbol id="none" size={20} color={C.smoke} />}</LogLine>
    case 'became':
      return (
        <LogLine badge={<LogBadge id="become" family="info" />} caption={cap}>
          {tok(me)}<LogSymbol id="is" size={16} color={C.smoke} />
          {e.role ? med(e.role) : <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, ...T.label, fontSize: 13, color: e.evil ? C.evil : C.good }}><Icon name={e.evil ? 'evil' : 'good'} size={16} />{e.evil ? 'Evil' : 'Good'}</span>}
        </LogLine>
      )
    case 'died':
      return <LogLine badge={<LogBadge id="died" />} caption={cap}>{tok(me)}</LogLine>
    case 'saved':
      return <LogLine caption={cap}>{tok(me)}{sym('protect')}{med(e.by, 20)}</LogLine>
    case 'blocked':
      return <LogLine caption={cap}>{tok(me)}{sym('block')}{med(e.by, 20)}</LogLine>
    case 'result':
      return <LogLine caption={cap}>{tok(me)}{mark(e.ok)}</LogLine>
  }
}
