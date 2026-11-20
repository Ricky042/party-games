import { useCallback, useEffect, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import type { Card } from '../types/duel'
import { MilitaryWin, ScienceWin, countMark } from '../components/duel/Views'
import { NileEnd } from '../components/duel/nile/screens'
import { Cinema, wasWatched } from '../components/duel/nile/Cinema'
import type { CinemaKey } from '../components/duel/nile/Cinema'
import type { CountRow } from '../components/duel/Views'
import { CityView } from '../components/duel/CityView'
import { ProgressMini, WonderMini } from '../components/duel/glyphs'
import { useSkin } from '../components/duel/Scene'
import { ConfirmRoomExit } from '../components/shared'
import { CARDS, PROGRESS, WONDERS } from '../data/duelCards'
import { citySummary, duelPatch, opponentOf, playAgain, scoreFor, shortName, symbolsOf, wonderOpen } from '../utils/duelLogic'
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
export function DuelEndScreen({ game }: { game: GameHook }) {
  const { duelGameState: gs, myPlayerId, duelAmHost, updateRoomPaths, leaveGame } = game
  const [shown, setShown] = useState(0)
  const [city, setCity] = useState<'you' | 'them' | null>(null)
  const [menu, setMenu] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const rowsCount = 8
  // the ending's cinematic plays once, only for a game this phone watched (never on a reload), and not for a shared win
  const [cinDone, setCinDone] = useState(false)
  const endCinema = useCallback(() => setCinDone(true), [])
  const cin = !cinDone && gs?.winner?.id && wasWatched(gs.roomCode) ? gs.winner : null
  useEffect(() => {
    if (shown >= rowsCount || cin) return
    const t = window.setTimeout(() => setShown(n => n + 1), ROW_MS)
    return () => window.clearTimeout(t)
  }, [shown, cin])
  if (!gs?.winner || !gs.players[myPlayerId]) return null

  const themId = opponentOf(gs, myPlayerId)
  const me = gs.players[myPlayerId], them = gs.players[themId]
  const cards = (ids: string[]) => ids.map(id => CARDS[id]).filter(Boolean) as Card[]
  const host = gs.players[gs.hostId] ?? me
  const w = gs.winner
  const winnerName = w.id === myPlayerId ? 'You' : w.id && gs.players[w.id] ? shortName(gs.players[w.id].name) : w.id ? 'They' : ''

  let title = '', line = ''
  let hero: ReactNode = null
  let rows: CountRow[] | undefined
  if (w.by === 'military') {
    title = w.id === myPlayerId ? 'You take their capital' : `${winnerName} takes your capital`
    line = 'A military victory.'
    hero = <MilitaryWin pawn={(myPlayerId === gs.seatOrder[0] ? 1 : -1) * gs.pawn} theirName={shortName(them.name)} />
  } else if (w.by === 'science') {
    title = w.id === myPlayerId ? 'Six symbols: you win' : `${winnerName} has six symbols`
    line = 'A scientific victory.'
    hero = <ScienceWin science={symbolsOf(gs.players[w.id ?? myPlayerId])} />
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
        rowClass={() => 'pg-7w-count'} heroClass="pg-7w-win"
        onSkip={() => setShown(rowsCount)} onPlayAgain={again} onCities={() => setCity('you')}
        onLeave={() => setLeaving(true)}
      >
        {hero}
      </NileEnd>
      {cin && <Cinema cinema={endCinemaKey(cin.by, cin.id === myPlayerId)} text={{ you: shortName(me.name), them: shortName(them.name), ...(cin.by === 'civilian' || cin.by === 'politics' ? { winner: Math.max(scoreFor(gs, myPlayerId).total, scoreFor(gs, themId).total), loser: Math.min(scoreFor(gs, myPlayerId).total, scoreFor(gs, themId).total) } : {}) }} onDone={endCinema} />}
      {city && <CitiesOverlay>{cityOf(city === 'you' ? myPlayerId : themId, city)}<Switch city={city} theirName={shortName(them.name)} onSwitch={setCity} /></CitiesOverlay>}
      <DuelMenu game={game} open={menu} setOpen={setMenu} />
      {leaving && (
        <ConfirmRoomExit kind="leave" onCancel={() => setLeaving(false)}
          onConfirm={async () => { setLeaving(false); await leaveGame() }} />
      )}
    </>
  )
}

const endCinemaKey = (by: 'military' | 'science' | 'politics' | 'civilian', won: boolean): CinemaKey =>
  by === 'military' ? (won ? 'warW' : 'warL') : by === 'science' ? (won ? 'sciW' : 'sciL') : won ? 'civW' : 'civL'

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
      <button type="button" style={tab('you')} aria-pressed={city === 'you'} onClick={() => onSwitch('you')}>Your city</button>
      <button type="button" style={tab('them')} aria-pressed={city === 'them'} onClick={() => onSwitch('them')}>{theirName}’s city</button>
    </div>
  )
}
