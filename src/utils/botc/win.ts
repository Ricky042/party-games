// Clocktower's rules engine. Win conditions, the Scarlet Woman, and who is evil.
import { GameState, Player, RoleId } from '../../types/game'

// Promotes Scarlet Woman to Imp if 5+ players were alive when the Demon died.
// Call AFTER the dying Imp is already marked dead in `players`.
export function tryScarletWoman(
  players: Record<string, Player>
): { players: Record<string, Player>; scarletWomanId: string | null } {
  const aliveAfterDeath = Object.values(players).filter(p => p.alive).length
  if (aliveAfterDeath + 1 < 5) return { players, scarletWomanId: null }  // +1 = was alive before
  const sw = Object.values(players).find(p => p.role === 'scarletWoman' && p.alive)
  if (!sw) return { players, scarletWomanId: null }
  return {
    players: { ...players, [sw.id]: { ...players[sw.id], role: 'imp' as RoleId, displayRole: 'imp' as RoleId } },
    scarletWomanId: sw.id,
  }
}

// ── WIN CONDITIONS ────────────────────────────────────────────────────────────

export function checkSaintExecution(executedId: string, gs: GameState): { winner: 'good' | 'evil'; reason: string } | null {
  const executed = gs.players[executedId]
  if (executed?.role === 'saint' && !executed.poisoned) {
    return { winner: 'evil', reason: 'The Saint was executed — evil wins!' }
  }
  return null
}

export function checkWinConditions(gs: GameState): { winner: 'good' | 'evil'; reason: string } | null {
  const alivePlayers = Object.values(gs.players).filter(p => p.alive)

  // Zombuul fake-death: publicly dead but still the active demon
  const zombuulIsActiveDemon = (gs.zombuulFakeDead ?? false) &&
    gs.impOwnerId != null &&
    gs.players[gs.impOwnerId]?.role === 'zombuul' &&
    !gs.players[gs.impOwnerId]?.alive

  // Is the Demon alive (or fake-dead as Zombuul)?
  const demonAlive = alivePlayers.some(p => p.id === gs.impOwnerId) || zombuulIsActiveDemon
  if (!demonAlive) {
    if (gs.mastermindActive ?? false) return null  // Grace night in progress — don't end yet
    return { winner: 'good', reason: 'The Demon has been slain — good wins!' }
  }

  // Evil wins when ≤2 effective players remain; fake-dead Zombuul counts toward evil's total
  const effectiveAliveCount = alivePlayers.length + (zombuulIsActiveDemon ? 1 : 0)
  if (effectiveAliveCount <= 2) {
    return { winner: 'evil', reason: 'Evil has taken over the village — only 2 remain!' }
  }

  return null
}

// ── HELPERS ───────────────────────────────────────────────────────────────────
