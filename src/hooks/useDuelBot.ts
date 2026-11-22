import { useEffect, useRef } from 'react'
import type { useGame } from './useGame'
import { duelPatch } from '../utils/duelLogic'
import { duelBotStep, seatToAct } from '../utils/duelBot'
import type { DuelState } from '../types/duel'

type GameHook = ReturnType<typeof useGame>

/**
 * A bot's moves in 7 Wonders Duel are played here, on the host's phone (in solo test mode the one tab is every seat, so it
 * runs them whoever is showing). One move per change of what the room is waiting for: the draft pick, the turn, or a
 * choice a move called for. Each is saved through `duelPatch` like a person's move, so the other phone sees it the
 * same way (shows, cinematics, sounds) and a host that reloads mid-turn carries on from the saved state. The pause
 * lets the last move's animation play out before the bot answers; it is longer after a Wonder, a new Age or a choice
 * that has a cinematic.
 */
export function useDuelBot(game: GameHook) {
  const gs = game.duelGameState
  const runsBots = game.duelAmHost || game.isSoloMode
  const latest = useRef<DuelState | null>(gs)
  latest.current = gs
  const writeRef = useRef(game.updateRoomPaths)
  writeRef.current = game.updateRoomPaths
  const fired = useRef('')
  const seat = gs ? seatToAct(gs) : null
  const botSeat = gs && seat && gs.players[seat]?.bot ? seat : null
  // what the room is waiting for: changes with every move
  const key = gs && botSeat
    ? [gs.roomCode, gs.createdAt, botSeat, gs.phase, gs.age, gs.turn, gs.pending?.kind ?? '', gs.draft ? `${gs.draft.round}:${gs.draft.offer.length}` : '',
      gs.structure.filter(t => t.taken).length, Object.values(gs.players).map(p => `${p.city.length}${p.wonders.filter(w => w.builtWith).length}${p.progress.length}`).join('.')].join('|')
    : ''

  useEffect(() => {
    if (!key || !runsBots) return
    const now0 = latest.current
    if (!now0) return
    const freshAge = now0.phase === 'playing' && now0.structure.length > 0 && now0.structure.every(t => !t.taken)
    const heavy = now0.last?.what === 'wonder' || now0.pending?.kind === 'progress' || now0.pending?.kind === 'chooseStarter'
    const wait = 1200 + Math.random() * 1000 + (heavy ? 2200 : 0) + (freshAge ? 3200 : 0) + (now0.phase === 'draft' ? 700 : 0)
    const t = window.setTimeout(() => {
      const now = latest.current
      if (!now || fired.current === key) return
      const who = seatToAct(now)
      if (!who || !now.players[who]?.bot) return
      const next = duelBotStep(now, who, Math.random)
      if (!next) return
      fired.current = key
      latest.current = next
      Promise.resolve(writeRef.current(duelPatch(now, next))).catch(() => { fired.current = '' })
    }, wait)
    return () => window.clearTimeout(t)
  }, [key, runsBots])
}
