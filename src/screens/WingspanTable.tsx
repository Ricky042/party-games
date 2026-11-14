// The Wingspan Pocket local table at /#/wingspan-table: the real lobby, game and end screens on three seats, driven by
// local state (no Firebase). Pass-the-phone: the seat follows whoever has to act; the floating chip switches by hand.
//   /#/wingspan-table            the lobby      /#/wingspan-table/play   dealt, simple game
//   Add ?look=notebook|menu|holo|pokedex to the hash to pick a look (the floating button at the right edge switches live); /#/wingspan-looks compares them.
//   /#/wingspan-table/adv        dealt, advanced (goals, pick two starting Pokémon)      /#/wingspan-table/end   a finished game
import { useEffect, useMemo, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { WingspanState } from '../types/wingspan'
import { GameThemeProvider } from '../design/theme'
import { getGame } from '../design/games'
import { WsSoloBar, SOLO_BAR } from '../components/wingspan/ui'
import { LookBar } from '../components/wingspan/LookBar'
import { isPreview, useWsLook } from '../components/wingspan/looks'
import { ALL_CARD_IDS } from '../utils/wingspan/cards'
import {
  anyoneStarting, buildInitialWingspanState, buildWingspanPlayer, setWingspanGoals, shuffled, startWingspan,
} from '../utils/wingspan/wingspanLogic'
import { WingspanLobbyScreen } from './WingspanLobbyScreen'
import { WingspanGameScreen } from './WingspanGameScreen'
import { WingspanEndScreen } from './WingspanEndScreen'

type GameHook = ReturnType<typeof useGame>

const SEATS = [{ id: 'sam', name: 'Sam' }, { id: 'priya', name: 'Priya' }, { id: 'dela', name: 'Dela' }]

function lobby(): WingspanState {
  const st = buildInitialWingspanState('K7QM2X', 'sam', 'Sam')
  SEATS.slice(1).forEach((s, i) => { st.players[s.id] = buildWingspanPlayer(s.id, s.name, false, i + 1); st.seatOrder.push(s.id) })
  return st
}

/** A finished game: parties filled from the deck, some eggs, for looking at the end screen. */
function finished(goals: boolean): WingspanState {
  let st = lobby()
  if (goals) st = setWingspanGoals(st, true)!
  const dealt = startWingspan(st, () => 0.37, 0)!
  const deck = shuffled(ALL_CARD_IDS, () => 0.61)
  dealt.seatOrder.forEach((id, k) => {
    const p = dealt.players[id]
    delete p.starting
    p.bag = deck.splice(0, 3 + k).map((card, i) => ({ card, side: i % 2 ? 'food' : 'bird' }))
    p.party = deck.splice(0, 5 + (k % 2)).map((card, i) => ({ card, eggs: i % 3, xp: i % 2 ? [deck[0]] : [] }))
    p.dayCareEggs = k + 1
  })
  dealt.phase = 'ended'
  delete dealt.turn
  return dealt
}

function initialFor(hash: string): WingspanState {
  if (hash.includes('/end')) return finished(hash.includes('adv'))
  if (hash.includes('/adv') || hash.includes('/play')) {
    let st = lobby()
    if (hash.includes('/adv')) st = setWingspanGoals(st, true)!
    return startWingspan(st, () => 0.42, 0)!
  }
  return lobby()
}

export default function WingspanTable() {
  const [st, setSt] = useState<WingspanState>(() => initialFor(window.location.hash))
  const stRef = useRef(st)
  stRef.current = st
  const [me, setMe] = useState('sam')
  const look = useWsLook()

  // the seat follows whoever has to act
  const actor = st.phase !== 'playing' ? null
    : anyoneStarting(st) ? st.seatOrder.find(id => st.players[id]?.starting?.length) ?? null
      : st.turn?.pending?.who ?? st.turn?.player ?? null
  useEffect(() => { if (actor) setMe(actor) }, [actor])
  useEffect(() => { if (st.phase === 'lobby') setMe('sam') }, [st.phase])

  const game = useMemo(() => ({
    wingspanGameState: st, myPlayerId: me, wingspanAmHost: me === 'sam', isSoloMode: true,
    wingspanMove: async (fn: (s: WingspanState) => WingspanState | null) => {
      const next = fn(stRef.current)
      if (!next) return false
      stRef.current = next
      setSt(next)
      return true
    },
    leaveGame: async () => { const l = lobby(); stRef.current = l; setSt(l) },
    closeRoom: async () => { const l = lobby(); stRef.current = l; setSt(l) },
  }) as unknown as GameHook, [st, me])

  return (
    <GameThemeProvider flavor={getGame('wingspan') ?? null}>
      <div key={look.id} style={{ '--pg-solo-top': `${SOLO_BAR}px` } as React.CSSProperties}>
      {st.phase === 'lobby' ? <WingspanLobbyScreen game={game} />
        : st.phase === 'ended' ? <WingspanEndScreen key={me} game={game} />
          : <WingspanGameScreen key={me} game={game} />}
      <WsSoloBar trailing={isPreview() ? undefined : <LookBar />} players={SEATS} activeId={me} onSelect={setMe} onExit={() => { const l = lobby(); stRef.current = l; setSt(l) }} />
      </div>
    </GameThemeProvider>
  )
}
