// Clocktower's rules engine. Prey's neuromod economy.
import { GameState, Player } from '../../types/game'
import { shuffle } from './shared'

// ── PREY — NEUROMOD ECONOMY ───────────────────────────────────────────────────
// Flat 1-neuromod-per-tier install cost (confirmed with the user — easy to rebalance later, but
// that would also mean rebalancing minting/player-count). Tally is computed, never stored, to
// avoid any desync risk: sum of every player's installed tier, living or dead.

const NEUROMOD_INSTALL_COST = 1

export function getNeuromodTally(gs: GameState): number {
  return Object.values(gs.players).reduce((sum, p) => sum + (p.installedTier ?? 0), 0)
}

// Strength band scales with the tally relative to starting supply (1 neuromod per player) —
// fractional thresholds, not fixed counts, so they auto-scale with player count.
export function getNightmareBand(gs: GameState): 0 | 1 | 2 | 3 {
  const tally = getNeuromodTally(gs)
  const supply = (gs.seatOrder ?? Object.keys(gs.players)).length
  if (supply <= 0) return 0
  if (tally >= supply) return 3
  if (tally >= (supply * 2) / 3) return 2
  if (tally >= supply / 3) return 1
  return 0
}

// Operator's passive: her own installed tier never counts as more than 1 for the Nightmare's
// targeting math, no matter how high she's actually upgraded.
export function effectiveTierForTargeting(player: Player): number {
  const tier = player.installedTier ?? 0
  return player.role === 'operator' ? Math.min(tier, 1) : tier
}

// Returns the living players tied for the highest effective tier — length > 1 means the
// Nightmare's kill needs a tie-break choice; length <= 1 means it's fully automatic.
export function getNightmareTieCandidates(gs: GameState): string[] {
  const living = Object.values(gs.players).filter(p => p.alive)
  if (living.length === 0) return []
  const maxTier = Math.max(0, ...living.map(effectiveTierForTargeting))
  const tied = living.filter(p => effectiveTierForTargeting(p) === maxTier)
  return tied.length > 1 ? tied.map(p => p.id) : []
}

export function installNeuromodTier(gs: GameState, playerId: string): Partial<GameState> {
  const player = gs.players[playerId]
  if (!player || !player.alive) return {}
  if ((gs.custodianLockedIds ?? []).includes(playerId)) return {}
  const tier = player.installedTier ?? 0
  if (tier >= 3) return {}
  const discounted = (gs.custodianDiscountIds ?? []).includes(playerId)
  const cost = discounted ? Math.max(0, NEUROMOD_INSTALL_COST - 1) : NEUROMOD_INSTALL_COST
  if ((player.neuromodCurrency ?? 0) < cost) return {}

  const players = { ...gs.players }
  players[playerId] = {
    ...player,
    neuromodCurrency: player.neuromodCurrency - cost,
    installedTier: (tier + 1) as 0 | 1 | 2 | 3,
  }
  const updates: Partial<GameState> = { players }
  if (discounted) {
    updates.custodianDiscountIds = (gs.custodianDiscountIds ?? []).filter(id => id !== playerId)
  }
  return updates
}

// Recycler: once per game, strip ALL of a player's installed tiers down to 0. No refund — the
// tally drops by the full amount removed (buffed from an earlier single-tier/refunded version).
export function recyclerStrip(gs: GameState, recyclerId: string, targetId: string): Partial<GameState> {
  if (gs.recyclerUsed) return {}
  const target = gs.players[targetId]
  if (!target) return {}
  void recyclerId
  const players = { ...gs.players }
  players[targetId] = { ...target, installedTier: 0 }
  return { players, recyclerUsed: true }
}

// Death-transfer: called once the dying player chooses an heir for their unspent neuromods
// (Ravenkeeper-style dawn-window prompt), or the host auto-picks a random living player if they
// don't respond in time.
export function resolveNeuromodHeir(gs: GameState, dyingId: string, heirId: string): Partial<GameState> {
  const dying = gs.players[dyingId]
  if (!dying || (dying.neuromodCurrency ?? 0) <= 0) return { neuromodHeirPromptId: null, neuromodHeirChoiceId: null }
  const heir = gs.players[heirId]
  if (!heir || !heir.alive) return { neuromodHeirPromptId: null, neuromodHeirChoiceId: null }
  const players = { ...gs.players }
  players[dyingId] = { ...dying, neuromodCurrency: 0 }
  players[heirId] = { ...heir, neuromodCurrency: (heir.neuromodCurrency ?? 0) + dying.neuromodCurrency }
  return { players, neuromodHeirPromptId: null, neuromodHeirChoiceId: heirId }
}

// Auto-fallback: picks a random living player (other than the deceased) to inherit unspent
// currency, used when a death-transfer prompt's dawn window closes with no response.
export function autoResolveNeuromodHeir(gs: GameState, dyingId: string): Partial<GameState> {
  const dying = gs.players[dyingId]
  if (!dying || (dying.neuromodCurrency ?? 0) <= 0) return { neuromodHeirPromptId: null }
  const candidates = Object.values(gs.players).filter(p => p.alive && p.id !== dyingId)
  if (candidates.length === 0) return { neuromodHeirPromptId: null }
  const heir = shuffle(candidates)[0]
  return resolveNeuromodHeir(gs, dyingId, heir.id)
}
