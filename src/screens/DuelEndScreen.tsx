import { useCallback, useEffect, useRef, useState } from 'react'
import { cue as playCue } from '../audio/useSound'
import type { CSSProperties, ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import type { Card, DuelState } from '../types/duel'
import { countMark } from '../components/duel/Views'
import { NileEnd } from '../components/duel/nile/screens'
import { NileWin } from '../components/duel/nile/WinPanels'
import type { WinSide } from '../components/duel/nile/WinPanels'
import { Cinema, wasWatched } from '../components/duel/nile/Cinema'
import { endingCinema, lastSymbol } from './duelMoments'
import type { CountRow } from '../components/duel/Views'
import { CityView } from '../components/duel/CityView'
import { ProgressMini, WonderMini } from '../components/duel/glyphs'
import { useSkin } from '../components/duel/Scene'
import { ConfirmRoomExit } from '../components/shared'
import { CARDS, PROGRESS, WONDERS } from '../data/duelCards'
import { citySummary, duelPatch, opponentOf, playAgain, scoreFor, shortName, wonderOpen } from '../utils/duelLogic'
import { DuelMenu } from './DuelMenu'

type GameHook = ReturnType<typeof useGame>

/** The count's rows land one after another (pg-7w-count, 340 ms each). */
const ROW_MS = 340

/**
 * 7 Wonders Duel's end (HANDOFF_SEVENWONDERS.md §4 E1–E4, §5.7, §9 step 9). A civilian win counts each category row
 * by row for both sides (a tap skips to the whole table), with the tie-break line when blue points decided it. A
 * military or scientific win comes in big, with the front or the six symbols, and no count. Then the host's Play
 * again (a new draft, same seats), Both cities, and Leave.
 */
export function DuelEndScreen({ game, noCinema }: { game: GameHook; /** the ending's cinematic has been played over the table already (it is fading out over this screen): start the rows at once */ noCinema?: boolean }) {
  const { duelGameState: gs, myPlayerId, duelAmHost, updateRoomPaths, leaveGame } = game
  const [shown, setShown] = useState(0)
  const [city, setCity] = useState<'you' | 'them' | null>(null)
  const [menu, setMenu] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const rowsCount = 8
  // the ending's cinematic plays once, only for a game this phone watched (never on a reload), and not for a shared win
  const [cinDone, setCinDone] = useState(false)
  const endCinema = useCallback(() => setCinDone(true), [])
  // the scene fades out over the end screen, which starts its rows as the fade begins
  const [cinLeaving, setCinLeaving] = useState(false)
  const leaveCinema = useCallback(() => setCinLeaving(true), [])
  const cin = !noCinema && !cinDone && gs?.winner && wasWatched(gs.roomCode) ? gs.winner : null
  useEffect(() => {
    if (shown >= rowsCount || (cin && !cinLeaving)) return
    const t = window.setTimeout(() => setShown(n => n + 1), ROW_MS)
    return () => window.clearTimeout(t)
  }, [shown, cin, cinLeaving])
  // sound: the ending's panel arrives with its rows (only for a game this phone watched, never a reload), and each row of the count lands as it counts in
  const rowsStart = !(cin && !cinLeaving)
  const panelHeard = useRef(false)
  const counts = !!gs?.winner && gs.winner.by !== 'military' && gs.winner.by !== 'science'
  const room = gs?.roomCode
  useEffect(() => {
    if (!rowsStart || panelHeard.current || !gs?.winner) return
    panelHeard.current = true
    if (room && wasWatched(room)) playCue('duel', 'winPanel')
  }, [rowsStart, room, gs?.winner])
  const prevShown = useRef(shown)
  useEffect(() => {
    const was = prevShown.current
    prevShown.current = shown
    if (counts && shown === was + 1 && shown <= rowsCount) playCue('duel', 'countRow')
  }, [shown, counts])
  if (!gs?.winner || !gs.players[myPlayerId]) return null

  const themId = opponentOf(gs, myPlayerId)
  const me = gs.players[myPlayerId], them = gs.players[themId]
  const cards = (ids: string[]) => ids.map(id => CARDS[id]).filter(Boolean) as Card[]
  const host = gs.players[gs.hostId] ?? me
  const w = gs.winner
  const winnerName = w.id === myPlayerId ? 'You' : w.id && gs.players[w.id] ? shortName(gs.players[w.id].name) : w.id ? 'They' : ''

  let title = '', line = ''
  let hero: ReactNode = null
  let heroIcon = 'vp'
  let rows: CountRow[] | undefined
  if (w.by === 'military') {
    const dir = myPlayerId === gs.seatOrder[0] ? 1 : -1
    title = w.id === myPlayerId ? 'Conquest' : 'Overrun'
    line = w.id === myPlayerId ? `You take ${shortName(them.name)}’s capital` : `${winnerName} takes your capital`
    heroIcon = 'shield'
    hero = <NileWin kind="military" won={w.id === myPlayerId} you={sideOf(gs, myPlayerId, 'You')} them={sideOf(gs, themId)} pawn={dir * gs.pawn} tokens={gs.militaryTokens.map(x => ({ at: dir * x.at, coins: x.coins }))} />
  } else if (w.by === 'science') {
    title = 'Science victory'
    line = w.id === myPlayerId ? 'Six symbols: you win' : `${winnerName} has six symbols`
    heroIcon = 'compass'
    hero = <NileWin kind="science" won={w.id === myPlayerId} you={sideOf(gs, myPlayerId, 'You')} them={sideOf(gs, themId)} pawn={0} tokens={[]} last={lastSymbol(gs)} />
  } else {
    const a = scoreFor(gs, myPlayerId), b = scoreFor(gs, themId)
    title = w.id === null ? 'A shared win' : w.id === myPlayerId ? 'You win' : `${winnerName} wins`
    line = w.tieBreak
      ? (w.id === null ? `Level on points and on blue cards: ${a.total} each.` : `Level on points (${a.total} each): blue cards decide it.`)
      : `${Math.max(a.total, b.total)} to ${Math.min(a.total, b.total)}.`
    rows = [
      { key: 'blue', label: 'Blue cards', you: a.blue, them: b.blue, mark: countMark.blue },
      { key: 'green', label: 'Green cards', you: a.green, them: b.green, mark: countMark.green },
      { key: 'yellow', label: 'Yellow cards', you: a.yellow, them: b.yellow, mark: countMark.yellow },
      { key: 'purple', label: 'Guilds', you: a.purple, them: b.purple, mark: countMark.purple },
      { key: 'wonders', label: 'Wonders', you: a.wonders, them: b.wonders, mark: <WonderMini size={22} /> },
      { key: 'progress', label: 'Progress tokens', you: a.progress, them: b.progress, mark: <ProgressMini size={22} /> },
      { key: 'military', label: 'The front', you: a.military, them: b.military, mark: countMark.military },
      { key: 'coins', label: 'Coins', you: a.coins, them: b.coins, mark: countMark.coins },
    ]
  }

  async function again() {
    if (!gs) return
    const next = playAgain(gs, Math.random)
    if (next) await updateRoomPaths(duelPatch(gs, next))
  }

  const cityOf = (pid: string, side: 'you' | 'them') => {
    const p = gs.players[pid]
    const sum = citySummary(gs, pid, myPlayerId)
    const score = scoreFor(gs, pid)
    return (
      <CityView city={sum} side={side} cards={cards(p.city)} progress={p.progress.map(id => PROGRESS[id]).filter(Boolean)}
        wonders={p.wonders.filter(x => WONDERS[x.wonderId]).map(x => ({ wonder: WONDERS[x.wonderId], state: x.builtWith ? 'built' : wonderOpen(gs, pid, x.wonderId) ? 'open' : 'out' }))}
        points={[['Points', score.total], ['Blue', score.blue], ['Shields', sum.shields], ['Coins', p.coins]]}
        onBack={() => setCity(null)} backLabel="Back to the end" />
    )
  }

  return (
    <>
      <NileEnd
        won={w.id === null ? undefined : w.id === myPlayerId} title={title} line={line} rows={rows} shown={rows ? shown : undefined}
        themName={shortName(them.name)}
        isHost={duelAmHost} hostName={shortName(host.name)}
        rowClass={() => 'pg-7w-count'} heroClass="pg-7w-win" heroIcon={heroIcon}
        onSkip={() => setShown(rowsCount)} onPlayAgain={again} onCities={() => setCity('you')}
        onLeave={() => setLeaving(true)}
      >
        {hero}
      </NileEnd>
      {cin && <EndingCinema game={game} onDone={endCinema} onLeave={leaveCinema} />}
      {city && <CitiesOverlay>{cityOf(city === 'you' ? myPlayerId : themId, city)}<Switch city={city} theirName={shortName(them.name)} onSwitch={setCity} /></CitiesOverlay>}
      <DuelMenu game={game} open={menu} setOpen={setMenu} />
      {leaving && (
        <ConfirmRoomExit kind="leave" onCancel={() => setLeaving(false)}
          onConfirm={async () => { setLeaving(false); await leaveGame() }} />
      )}
    </>
  )
}

/** Both final cities, over the end screen: one at a time, with a switch between them. */
function CitiesOverlay({ children }: { children: ReactNode }) {
  const skin = useSkin()
  const box: CSSProperties = { position: 'fixed', left: 0, right: 0, top: 'var(--pg-solo-top, 0px)', height: 'calc(var(--pg-app-h, 100dvh) - var(--pg-solo-top, 0px))', zIndex: 45, background: skin.plate, display: 'flex', flexDirection: 'column', paddingTop: 'var(--pg-safe-top, env(safe-area-inset-top, 0px))' }
  return <div role="dialog" aria-modal="true" aria-label="The final cities" style={box}>{children}</div>
}
function Switch({ city, theirName, onSwitch }: { city: 'you' | 'them'; theirName: string; onSwitch: (c: 'you' | 'them') => void }) {
  const skin = useSkin()
  const tab = (c: 'you' | 'them'): CSSProperties => ({ flex: 1, height: 44, borderRadius: 12, border: 'none', fontWeight: 700, fontSize: 16,
    background: city === c ? skin.plateInk : 'transparent', color: city === c ? skin.plate : skin.plateInk, boxShadow: `inset 0 0 0 1px ${skin.plateEdge}`, cursor: 'pointer' })
  return (
    <div style={{ display: 'flex', gap: 8, padding: '8px 16px calc(8px + var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))', flex: 'none' }}>
      <button type="button" data-sfx="tab" style={tab('you')} aria-pressed={city === 'you'} onClick={() => onSwitch('you')}>Your city</button>
      <button type="button" data-sfx="tab" style={tab('them')} aria-pressed={city === 'them'} onClick={() => onSwitch('them')}>{theirName}’s city</button>
    </div>
  )
}

/** One side of the ending for the win panels: the numbers from the city summary. */
function sideOf(gs: DuelState, pid: string, name?: string): WinSide {
  const c = citySummary(gs, pid, pid)
  return { name: name ?? shortName(gs.players[pid].name), shields: c.shields, coins: c.coins, points: scoreFor(gs, pid).total, wonders: c.wonders.filter(x => x.built).length, progress: c.progress.length, science: c.science, colours: c.colours }
}

/** The ending's cinematic for this game, from this phone's seat. */
export function EndingCinema({ game, onDone, onLeave }: { game: GameHook; onDone: () => void; onLeave?: () => void }) {
  const { duelGameState: gs, myPlayerId } = game
  if (!gs?.winner || !gs.players[myPlayerId]) return null
  const themId = opponentOf(gs, myPlayerId)
  const ending = endingCinema(gs.winner, myPlayerId, scoreFor(gs, myPlayerId).total, scoreFor(gs, themId).total)
  return <Cinema cinema={ending.cinema} text={{ you: shortName(gs.players[myPlayerId].name), them: shortName(gs.players[themId].name), winner: ending.winner, loser: ending.loser, draw: ending.draw }} onDone={onDone} onLeave={onLeave} />
}
