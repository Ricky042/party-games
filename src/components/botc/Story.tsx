// The end-of-game story: the whole truth, night by night, drawn with the log's symbols (final_A/log §7).
// Opened by each player from the game-over screen once the roles have been turned over. It shows what was
// hidden during play: what every player did and was told each night (their private night histories, side by
// side), who was poisoned or drunk (GameState.nightTruth), and the public events of each day.
import type { ReactNode } from 'react'
import type { GameEvent, GameState, NightLogEntry, NightTruth } from '../../types/game'
import { ROLES } from '../../data/roles'
import { C, T, chalkA } from '../../design/tokens'
import { Medallion } from '../../design/components'
import { EventLine, LogBadge, LogLine, LogSymbol, NightLine, PhaseHeading, useRoom } from './Logbook'
import type { Room } from './Logbook'

/** The kinds of entry that are information a player was given (so it may have been false if they were drunk or poisoned). */
const INFO_KINDS = new Set(['oneOf', 'count', 'yesNo', 'roleOf', 'grimoire', 'roles'])

const listNames = (names: string[]) => names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

export function GameStory({ gameState, myPlayerId }: { gameState: GameState; myPlayerId: string }) {
  const room = useRoom(gameState, myPlayerId)
  const nightLog = gameState.nightLog ?? {}
  const events = gameState.eventLog ?? []
  const truth = gameState.nightTruth ?? {}

  // Every night and day that has anything to tell, in the order they happened
  const lastNight = Math.max(0, ...Object.values(nightLog).flat().map(l => l.night), ...events.filter(e => e.phase === 'night').map(e => e.n))
  const lastDay = Math.max(0, ...events.filter(e => e.phase === 'day').map(e => e.n))
  const phases: { phase: 'night' | 'day'; n: number }[] = []
  for (let n = 1; n <= Math.max(lastNight, lastDay); n++) {
    if (n <= lastNight) phases.push({ phase: 'night', n })
    if (n <= lastDay) phases.push({ phase: 'day', n })
  }

  if (phases.length === 0) {
    return <p style={{ ...T.small, color: C.smoke, margin: 0 }}>Nothing happened in this game.</p>
  }
  return (
    <div>
      <p style={{ ...T.small, color: C.smoke, margin: '0 0 4px' }}>
        Everything that was hidden: what each player did and was told, and who was poisoned or drunk.
      </p>
      {phases.map(ph => ph.phase === 'night'
        ? <StoryNight key={`n${ph.n}`} n={ph.n} gameState={gameState} room={room} nightLog={nightLog} truth={truth[`n${ph.n}`]} events={events} />
        : <StoryDay key={`d${ph.n}`} n={ph.n} room={room} events={events} />)}
    </div>
  )
}

function StoryDay({ n, room, events }: { n: number; room: Room; events: GameEvent[] }) {
  const today = events.filter(e => e.phase === 'day' && e.n === n)
  return (
    <section aria-label={`Day ${n}`}>
      <PhaseHeading phase="day" n={n} />
      {today.map((ev, i) => <EventLine key={i} ev={ev} room={room} compact={false} />)}
    </section>
  )
}

function StoryNight({ n, gameState, room, nightLog, truth, events }: {
  n: number; gameState: GameState; room: Room; nightLog: Record<string, NightLogEntry[]>; truth?: NightTruth; events: GameEvent[]
}) {
  const poisoned = truth?.poisoned ?? []
  const drunk = truth?.drunk ?? []
  const names = (ids: string[]) => listNames(ids.map(id => room.name(id)))
  const were = (ids: string[]) => (ids.length === 1 && room.name(ids[0]) !== 'You' ? 'was' : 'were')
  // each player's lines for this night, in seat order; their own death is told once, by the night's public line
  const pages = room.order
    .map(id => ({ id, lines: (nightLog[id] ?? []).filter(l => l.night === n && l.e?.k !== 'died') }))
    .filter(pg => pg.lines.length > 0)
  const public_ = events.filter(e => e.phase === 'night' && e.n === n)

  return (
    <section aria-label={`Night ${n}`}>
      <PhaseHeading phase="night" n={n} />
      {poisoned.length > 0 && (
        <LogLine badge={<LogBadge id="poison" family="act" />} caption={`${names(poisoned)} ${were(poisoned)} poisoned tonight.`}>
          {poisoned.map(id => room.tok(id))}
        </LogLine>
      )}
      {drunk.length > 0 && (
        <LogLine badge={<LogBadge id="drunk" family="act" />} caption={`${names(drunk)} ${were(drunk)} drunk tonight.`}>
          {drunk.map(id => room.tok(id))}
        </LogLine>
      )}
      {pages.map(pg => {
        const p = gameState.players[pg.id]
        const off = poisoned.includes(pg.id) ? 'poisoned' : drunk.includes(pg.id) ? 'drunk' : null
        return (
          <div key={pg.id}>
            <PlayerRow room={room} id={pg.id}>{p && ROLES[p.role] ? <Medallion roleId={p.role} size={20} surface={gameState.script === 'prey' ? 'prey' : 'day'} /> : null}</PlayerRow>
            <div style={{ paddingLeft: 12, borderLeft: `2px solid ${chalkA(0.1)}`, marginLeft: 11 }}>
              {pg.lines.map((line, j) => (
                <div key={j}>
                  {/* the sentence is what that player's phone told them: say whose it was */}
                  <NightLine line={room.name(pg.id) === 'You' ? line : { ...line, summary: `${room.name(pg.id)}’s phone: “${line.summary}”` }} room={room} me={pg.id} />
                  {off && line.e && INFO_KINDS.has(line.e.k) && (
                    <p style={{ display: 'flex', alignItems: 'center', gap: 6, ...T.small, color: C.evil, margin: '2px 0 6px 38px' }}>
                      <LogSymbol id="false" size={16} color={C.evil} />
                      {room.name(pg.id) === 'You' ? 'You were' : `${room.name(pg.id)} was`} {off}, so this may be false.
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )
      })}
      {public_.map((ev, i) => <EventLine key={i} ev={ev} room={room} compact={false} />)}
      {pages.length === 0 && public_.length === 0 && poisoned.length === 0 && drunk.length === 0 && (
        <p style={{ ...T.small, color: C.smoke, margin: '6px 0' }}>A quiet night.</p>
      )}
    </section>
  )
}

/** A player's name with their token (and their true character), heading their lines for a night. */
function PlayerRow({ room, id, children }: { room: Room; id: string; children?: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 0 2px' }}>
      {room.tok(id)}
      <span style={{ ...T.label, color: C.chalk }}>{room.name(id)}</span>
      {children}
    </div>
  )
}
