// The room around a Crucible game (not its rules): Play again takes a finished table back to its lobby with the same
// seats, bots (at their levels) and settings, on a new seed.
import type { CrPlayer, CrState } from '../../types/crucible'
import { buildCrPlayer, buildInitialCrState } from './crucibleLogic'
import { seated } from './ops'

export function crPlayAgain(st: CrState, seed = Math.floor(Math.random() * 2 ** 31)): CrState | null {
  if (st.phase !== 'over') return null
  const fresh = buildInitialCrState(st.roomCode, st.hostId, st.players[st.hostId]?.name ?? '', seed)
  const players: Record<string, CrPlayer> = {}
  seated(st).forEach((p, i) => {
    players[p.id] = { ...buildCrPlayer(p.id, p.name, p.isHost, i), connected: p.connected, ...(p.bot ? { bot: p.bot } : {}) }
  })
  return { ...fresh, createdAt: st.createdAt, settings: { ...st.settings }, seatOrder: st.seatOrder.filter(id => players[id]), players }
}
