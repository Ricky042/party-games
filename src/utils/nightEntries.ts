// Structured night history (final_A/log/HANDOFF_LOG.md §3). Turns what a player was told at dawn (a NightInfoPayload)
// into a NightEntry the log can draw in symbols: player ids instead of names, RoleIds instead of role names. It reads
// the player's role and their choices for the night; it never adds anything the player wasn't told.
// If an entry can't be built (an unusual payload, two players with the same name), it returns undefined and the
// sheet shows the sentence instead.
import type { GameState, NightInfoPayload, NightEntry, NightAct, NightCount, RoleId, Player } from '../types/game'
import { ROLES } from '../data/roles'

type Choice = { t1: string | null; t2: string | null; t3?: string | null } | undefined

/** The one player with this name, or undefined (none, or more than one). */
export function idByName(players: Record<string, Player>, name: string | undefined): string | undefined {
  if (!name) return undefined
  const hits = Object.values(players).filter(p => p.name === name)
  return hits.length === 1 ? hits[0].id : undefined
}

/** A RoleId from a role's display name ("Fortune Teller" → fortuneTeller). */
export function roleByName(name: string | undefined): RoleId | undefined {
  if (!name) return undefined
  const hit = (Object.keys(ROLES) as RoleId[]).find(id => ROLES[id].name === name)
  return hit
}

function countOf(label: string): NightCount {
  if (/pairs of evil/.test(label)) return 'evilPairs'
  if (/evil alive neighbours|evil neighbours/.test(label)) return 'evilNeighbours'
  if (/woke/.test(label)) return 'woke'
  if (/targeted/.test(label)) return 'targeted'
  if (/evil players between/.test(label)) return 'evilBetween'
  if (/seats away/.test(label)) return 'seatsAway'
  return 'other'
}

const picks = (c: Choice): string[] => [c?.t1, c?.t2, c?.t3].filter((x): x is string => !!x)
/** `{ role }` when the choice names a real role, else nothing (no undefined keys). */
const roleOf = (v: string | null | undefined): { role?: RoleId } => (v && v in ROLES ? { role: v as RoleId } : {})

/** The act a role's night choice is, for the "You … X" results (activeResult). */
const ACT_BY_ROLE: Partial<Record<RoleId, NightAct>> = {
  poisoner: 'poison', phantom: 'poison', pukka: 'poison',
  monk: 'protect', innkeeper: 'protect', devilsAdvocate: 'protect', bulwark: 'protect', volunteer: 'protect',
  imp: 'attack', zombuul: 'attack', shabaloth: 'attack', po: 'attack', godfather: 'attack', assassin: 'attack', nightmare: 'attack', lunatic: 'attack',
  butler: 'master', sailor: 'drink', exorcist: 'exorcise', chambermaid: 'watch',
  gambler: 'guess', soothsayer: 'guess', courtier: 'drunk', distiller: 'drunk', professor: 'resurrect',
  overseer: 'lock', custodian: 'lock', nullwave: 'link', telepath: 'link', weaver: 'install', mimic: 'disguise',
}

/**
 * The structured entry for what `pid` was told tonight. `gs` is the game as it was resolved (players, and the night's
 * choices in `nightChoices`), `info` is the payload the dawn screen shows.
 */
export function nightEntryFor(gs: Pick<GameState, 'players' | 'nightChoices'>, pid: string, info: NightInfoPayload): NightEntry | undefined {
  const me = gs.players[pid]
  if (!me) return undefined
  const choice: Choice = gs.nightChoices?.[pid]
  const byName = (n?: string) => idByName(gs.players, n)
  switch (info.kind) {
    case 'evilReveal': {
      const minionIds = info.minionEntries.map(m => byName(m.name)).filter((x): x is string => !!x)
      if (minionIds.length !== info.minionEntries.length) return undefined
      const minionRoles = info.minionEntries.map(m => roleByName(m.role)).filter((x): x is RoleId => !!x)
      const demonId = byName(info.demonName)
      return {
        k: 'team', youAreDemon: info.iAmDemon, ...(demonId ? { demonId } : {}), minionIds,
        ...(minionRoles.length === minionIds.length ? { minionRoles } : {}),
        bluffs: info.bluffs.map(roleByName).filter((x): x is RoleId => !!x),
      }
    }
    case 'twoPlayer': {
      const a = byName(info.player1Name), b = byName(info.player2Name)
      if (!a || !b) return undefined
      const role = roleByName(info.roleName)
      const type = !role && /^(Townsfolk|Outsider|Minion)$/.test(info.roleName) ? info.roleName.toLowerCase() as 'townsfolk' | 'outsider' | 'minion' : undefined
      if (!role && !type) return undefined
      return { k: 'oneOf', ids: [a, b], ...(role ? { role } : {}), ...(type ? { type } : {}) }
    }
    case 'count': {
      const of = countOf(info.label)
      const ids = (info.names ?? []).map(byName).filter((x): x is string => !!x)
      const chosen = of === 'woke' ? picks(choice) : ids
      return { k: 'count', n: info.count, of, ...(chosen.length ? { ids: chosen } : {}), ...(of === 'other' && info.label ? { label: info.label } : {}) }
    }
    case 'yesno':
      return { k: 'yesNo', ids: picks(choice), yes: info.answer, q: /alignment/.test(info.question) ? 'sameAlignment' : 'demon' }
    case 'undertaker': {
      const id = byName(info.executedName), role = roleByName(info.roleName)
      return id && role ? { k: 'roleOf', id, role, via: 'undertaker' } : undefined
    }
    case 'ravenkeeper': {
      const id = byName(info.targetName), role = roleByName(info.roleName)
      return id && role ? { k: 'roleOf', id, role, via: 'ravenkeeper' } : undefined
    }
    case 'grimoire': {
      const rows = info.entries.map(e => ({ id: byName(e.name), role: roleByName(e.role), alive: e.alive, ...(e.poisoned ? { poisoned: true } : {}), ...(e.protected ? { protected: true } : {}) }))
      if (rows.some(r => !r.id || !r.role)) return undefined
      return { k: 'grimoire', rows: rows as { id: string; role: RoleId; alive: boolean; poisoned?: boolean; protected?: boolean }[] }
    }
    case 'roleList':
      return { k: 'roles', title: info.title, roles: info.roles.map(roleByName).filter((x): x is RoleId => !!x) }
    case 'noOutsiders':
      return { k: 'roles', title: 'Outsiders in Play', roles: [] }
    case 'becameDemon':
      return { k: 'became', role: 'imp' }
    case 'activeResult':
      return fromResult(me, choice, info.headline, info.detail)
    default:
      return undefined // the choose… prompts aren't history
  }
}

/** activeResult lines: the fixed sentences in gameLogic.ts, read by the player's role and choices. */
function fromResult(me: Player, choice: Choice, headline: string, detail?: string): NightEntry | undefined {
  const h = headline
  // things that happened to you (any role)
  if (/fool ability saved you/i.test(h)) return { k: 'saved', by: 'fool' }
  if (/^Bulwark saved you/.test(h)) return { k: 'saved', by: 'bulwark' }
  if (/^You were blocked by the Exorcist/.test(h)) return { k: 'blocked', by: 'exorcist' }
  if (/^You are now (evil|good)\.$/.test(h)) return { k: 'became', evil: /evil/.test(h) }
  const nowRole = /^You are now the (.+)\.$/.exec(h)
  if (nowRole) { const role = roleByName(nowRole[1]); return role ? { k: 'became', role } : undefined }
  const role = me.role
  // the Imp's starpass, the Po's wait, the Zombuul's rest
  if (/^You killed yourself/.test(h)) return { k: 'act', act: 'killSelf', targets: [me.id], role }
  if (/^You chose to wait/.test(h)) return { k: 'act', act: 'wait', targets: [], role }
  if (/^Someone died today/.test(h)) return { k: 'result', ok: false }
  // results that are a yes or no about yourself (the Gambler waking, the Moonchild's curse landing)
  if (role === 'gambler') return { k: 'act', act: 'guess', targets: picks(choice).slice(0, 1), ...roleOf(choice?.t2), ok: /alive/.test(h) }
  if (role === 'soothsayer') return { k: 'act', act: 'guess', targets: picks(choice).slice(0, 1), ...roleOf(choice?.t2) }
  if (role === 'fortuneTeller' && /^You divined/.test(h)) return { k: 'yesNo', ids: picks(choice), yes: /^Yes/.test(detail ?? ''), q: 'demon' }
  if (role === 'professor') return { k: 'act', act: 'resurrect', targets: picks(choice), ok: / was resurrected$/.test(h) }
  if (role === 'courtier') return { k: 'act', act: 'drunk', targets: [], ...roleOf(choice?.t1) }
  if (role === 'mimic') return { k: 'act', act: 'disguise', targets: [], ...roleOf(choice?.t1) }
  if (role === 'technician') return { k: 'act', act: /tier/.test(h) ? 'audit' : 'mint', targets: picks(choice) }
  if (role === 'moonchild') return { k: 'result', ok: / died from your curse/.test(h) }
  const act = ACT_BY_ROLE[role]
  if (act) return { k: 'act', act, targets: role === 'volunteer' ? [me.id] : picks(choice) }
  return undefined
}

/** Everyone's line for the Moonchild's curse (said aloud in the day, so everyone has it). */
export function curseEntry(moonchildId: string | undefined, targetId: string): NightEntry {
  return { k: 'act', act: 'curse', targets: [targetId], role: 'moonchild', ...(moonchildId ? { by: moonchildId } : {}) }
}
