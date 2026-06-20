import { GameState, NightInfoPayload, NightLogEntry, Player, RoleId } from '../types/game'
import { ROLES, TOWNSFOLK, OUTSIDERS, MINIONS } from '../data/roles'

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function playerList(gs: GameState): Player[] {
  return Object.values(gs.players)
}

function alivePlayers(gs: GameState): Player[] {
  return playerList(gs).filter(p => p.alive)
}

function getPlayerById(gs: GameState, id: string): Player {
  return gs.players[id]
}

function getSeatNeighbors(gs: GameState, playerId: string): [Player | null, Player | null] {
  const order = gs.seatOrder.filter(id => gs.players[id]?.alive)
  const idx = order.indexOf(playerId)
  if (idx === -1) return [null, null]
  const left  = order[(idx - 1 + order.length) % order.length]
  const right = order[(idx + 1) % order.length]
  return [
    left  !== playerId ? gs.players[left]  : null,
    right !== playerId ? gs.players[right] : null,
  ]
}

function isEvil(player: Player): boolean {
  return ROLES[player.role].alignment === 'evil'
}

// Recluse randomly registers as evil (50% chance each check)
function registersAsEvil(player: Player): boolean {
  if (player.role === 'recluse') return Math.random() < 0.5
  return isEvil(player)
}

function randomInt(max: number): number {
  return Math.floor(Math.random() * (max + 1))
}

// ── EVIL REVEAL ──────────────────────────────────────────────────────────────

export function computeEvilReveal(gs: GameState, forPlayerId: string): NightInfoPayload {
  const allPlayers = playerList(gs)
  const demon = allPlayers.find(p => p.role === 'imp' || (gs.impOwnerId && p.id === gs.impOwnerId))
  const minions = allPlayers.filter(p => MINIONS.includes(p.role as RoleId) && p.id !== forPlayerId)
  const iAmDemon = gs.players[forPlayerId]?.role === 'imp' || gs.impOwnerId === forPlayerId

  return {
    kind: 'evilReveal',
    minionEntries: minions.map(p => ({ name: p.name, role: ROLES[p.role].name })),
    demonName: demon?.name ?? '???',
    demonRole: demon ? ROLES[demon.role].name : 'Imp',
    bluffs: gs.demonBluffs.map(r => ROLES[r].name),
    iAmDemon,
  }
}

// ── WASHERWOMAN ───────────────────────────────────────────────────────────────

export function computeWasherwomanInfo(gs: GameState, player: Player): NightInfoPayload {
  const malfunctions = player.poisoned || player.role === 'drunk'
  const all = alivePlayers(gs).filter(p => p.id !== player.id)

  if (malfunctions) {
    // Give false info: 2 random players, random TF role (may not match anyone)
    const pair = shuffle(all).slice(0, 2)
    const fakeRole = shuffle(TOWNSFOLK)[0]
    return { kind: 'twoPlayer', player1Name: pair[0]?.name ?? '?', player2Name: pair[1]?.name ?? '?', roleName: ROLES[fakeRole].name, note: '' }
  }

  const townsfolkPlayers = all.filter(p => TOWNSFOLK.includes(p.displayRole as RoleId))
  if (townsfolkPlayers.length === 0) {
    // Fallback: give false info
    const pair = shuffle(all).slice(0, 2)
    return { kind: 'twoPlayer', player1Name: pair[0]?.name ?? '?', player2Name: pair[1]?.name ?? '?', roleName: 'Townsfolk', note: '' }
  }

  const target = shuffle(townsfolkPlayers)[0]
  const decoy  = shuffle(all.filter(p => p.id !== target.id))[0]
  const pair   = shuffle([target, decoy])

  return {
    kind: 'twoPlayer',
    player1Name: pair[0].name,
    player2Name: pair[1].name,
    roleName: ROLES[target.displayRole].name,
    note: '',
  }
}

// ── LIBRARIAN ────────────────────────────────────────────────────────────────

export function computeLibrarianInfo(gs: GameState, player: Player): NightInfoPayload {
  const malfunctions = player.poisoned || player.role === 'drunk'
  const all = alivePlayers(gs).filter(p => p.id !== player.id)

  if (malfunctions) {
    if (Math.random() < 0.4) return { kind: 'noOutsiders' }
    const pair = shuffle(all).slice(0, 2)
    const fakeRole = shuffle(OUTSIDERS.filter(r => r !== 'drunk'))[0]
    return { kind: 'twoPlayer', player1Name: pair[0]?.name ?? '?', player2Name: pair[1]?.name ?? '?', roleName: ROLES[fakeRole].name, note: '' }
  }

  // Check if any actual Outsiders are in play (excluding Drunk who disguises as TF)
  // Recluse is also an Outsider and stays an Outsider
  const visibleOutsiders = all.filter(p => {
    if (p.role === 'drunk') return false  // Drunk appears as their display TF role
    return OUTSIDERS.includes(p.role as RoleId)
  })

  if (visibleOutsiders.length === 0) {
    // Drunk is an outsider but shows as TF — if Drunk is only outsider, show "no outsiders" since Drunk hides it
    const hasDrunk = all.some(p => p.role === 'drunk')
    if (hasDrunk) {
      // Drunk registers as their Townsfolk display role — Librarian sees "no outsiders" (or Drunk player + fake TF role... either way is misleading)
      // Standard ruling: Librarian sees no outsiders if Drunk is the only one
      return { kind: 'noOutsiders' }
    }
    return { kind: 'noOutsiders' }
  }

  const target = shuffle(visibleOutsiders)[0]
  const decoy  = shuffle(all.filter(p => p.id !== target.id))[0]
  const pair   = shuffle([target, decoy])

  return {
    kind: 'twoPlayer',
    player1Name: pair[0].name,
    player2Name: pair[1].name,
    roleName: ROLES[target.role].name,
    note: '',
  }
}

// ── INVESTIGATOR ──────────────────────────────────────────────────────────────

export function computeInvestigatorInfo(gs: GameState, player: Player): NightInfoPayload {
  const malfunctions = player.poisoned || player.role === 'drunk'
  const all = alivePlayers(gs).filter(p => p.id !== player.id)

  if (malfunctions) {
    const pair = shuffle(all).slice(0, 2)
    const fakeRole = shuffle(MINIONS)[0]
    return { kind: 'twoPlayer', player1Name: pair[0]?.name ?? '?', player2Name: pair[1]?.name ?? '?', roleName: ROLES[fakeRole].name, note: '' }
  }

  let minionPlayers = all.filter(p => MINIONS.includes(p.role as RoleId))
  // Spy can register as TF/Outsider — 50% chance it hides from investigator
  minionPlayers = minionPlayers.filter(p => !(p.role === 'spy' && Math.random() < 0.5))
  // Recluse can register as a Minion — 50% chance
  const recluse = all.find(p => p.role === 'recluse')
  if (recluse && Math.random() < 0.5) minionPlayers.push(recluse)

  if (minionPlayers.length === 0) {
    // Fallback: give a false positive
    const pair = shuffle(all).slice(0, 2)
    return { kind: 'twoPlayer', player1Name: pair[0]?.name ?? '?', player2Name: pair[1]?.name ?? '?', roleName: ROLES[shuffle(MINIONS)[0]].name, note: '' }
  }

  const target = shuffle(minionPlayers)[0]
  const decoy  = shuffle(all.filter(p => p.id !== target.id))[0]
  const pair   = shuffle([target, decoy])
  const shownRole = target.role === 'recluse'
    ? shuffle(MINIONS)[0]  // Recluse registers as random minion type
    : target.role

  return {
    kind: 'twoPlayer',
    player1Name: pair[0].name,
    player2Name: pair[1].name,
    roleName: ROLES[shownRole].name,
    note: '',
  }
}

// ── CHEF ─────────────────────────────────────────────────────────────────────

export function computeChefInfo(gs: GameState, player: Player): NightInfoPayload {
  const malfunctions = player.poisoned || player.role === 'drunk'

  if (malfunctions) {
    return { kind: 'count', label: 'pairs of evil neighbours', count: randomInt(3) }
  }

  const order = gs.seatOrder.filter(id => gs.players[id]?.alive)
  let pairs = 0

  for (let i = 0; i < order.length; i++) {
    const a = gs.players[order[i]]
    const b = gs.players[order[(i + 1) % order.length]]
    if (a && b && isEvil(a) && isEvil(b)) pairs++
  }

  return { kind: 'count', label: 'pairs of evil neighbours', count: pairs }
}

// ── EMPATH ────────────────────────────────────────────────────────────────────

export function computeEmpathInfo(gs: GameState, player: Player): NightInfoPayload {
  const malfunctions = player.poisoned || player.role === 'drunk'

  if (malfunctions) {
    return { kind: 'count', label: 'evil alive neighbours', count: randomInt(2) }
  }

  const [left, right] = getSeatNeighbors(gs, player.id)
  let count = 0
  if (left  && registersAsEvil(left))  count++
  if (right && registersAsEvil(right)) count++

  return { kind: 'count', label: 'evil alive neighbours', count }
}

// ── FORTUNE TELLER ────────────────────────────────────────────────────────────
// FT picks two players themselves — we just compute the answer when they submit

export function computeFortuneTellerResult(
  gs: GameState,
  player: Player,
  target1Id: string,
  target2Id: string
): NightInfoPayload {
  const malfunctions = player.poisoned || player.role === 'drunk'

  if (malfunctions) {
    return { kind: 'yesno', question: 'Is either player the Demon?', answer: Math.random() < 0.2 }
  }

  const t1 = getPlayerById(gs, target1Id)
  const t2 = getPlayerById(gs, target2Id)
  const redHerringId = gs.fortuneTellerRedHerringId

  const isDemon = (p: Player) => p.role === 'imp' || p.id === gs.impOwnerId
  const isRedHerring = (p: Player) => p.id === redHerringId
  // Recluse might register as Demon
  const registersAsDemon = (p: Player) =>
    isDemon(p) || isRedHerring(p) || (p.role === 'recluse' && Math.random() < 0.5)

  const answer = registersAsDemon(t1) || registersAsDemon(t2)
  return { kind: 'yesno', question: 'Is either player the Demon?', answer }
}

// ── UNDERTAKER ────────────────────────────────────────────────────────────────

export function computeUndertakerInfo(gs: GameState, player: Player): NightInfoPayload | null {
  if (!gs.executedTodayId || !gs.executedTodayRole) return null
  const malfunctions = player.poisoned || player.role === 'drunk'

  const executed = gs.players[gs.executedTodayId]
  if (!executed) return null

  if (malfunctions) {
    const fakeRoles = Object.keys(ROLES).filter(r => r !== gs.executedTodayRole) as RoleId[]
    const fakeRole  = shuffle(fakeRoles)[0]
    return { kind: 'undertaker', executedName: executed.name, roleName: ROLES[fakeRole].name }
  }

  return { kind: 'undertaker', executedName: executed.name, roleName: ROLES[gs.executedTodayRole].name }
}

// ── SPY ───────────────────────────────────────────────────────────────────────

export function computeSpyInfo(gs: GameState): NightInfoPayload {
  const entries = Object.values(gs.players).map(p => ({
    name: p.name,
    role: ROLES[p.role].name,
    alive: p.alive,
  }))
  return { kind: 'grimoire', entries }
}

// ── NIGHT LOG: choice summaries for active roles ──────────────────────────────

export function buildChoiceLogSummary(
  role: RoleId,
  choice: { t1: string | null; t2: string | null },
  players: Record<string, Player>
): string {
  const t1 = choice.t1 ? (players[choice.t1]?.name ?? '?') : null
  switch (role) {
    case 'poisoner': return t1 ? `You poisoned ${t1}.` : ''
    case 'monk':     return t1 ? `You protected ${t1} from the Demon.` : ''
    case 'butler':   return t1 ? `You chose ${t1} as your Master.` : ''
    case 'imp':      return t1 ? `You chose to kill ${t1}.` : ''
    default:         return ''
  }
}

// ── NIGHT LOG SUMMARY ─────────────────────────────────────────────────────────

export function summarizeNightInfo(info: NightInfoPayload): string {
  switch (info.kind) {
    case 'evilReveal':
      if (info.iAmDemon) {
        const minions = info.minionEntries.map(m => `${m.name} (${m.role})`).join(', ')
        return `You are the Demon. Minions: ${minions || 'none'}. Bluffs to claim: ${info.bluffs.join(', ')}.`
      }
      return `You are a Minion. Demon: ${info.demonName} (${info.demonRole}). Bluffs: ${info.bluffs.join(', ')}.`
    case 'twoPlayer':
      return `One of ${info.player1Name} or ${info.player2Name} is the ${info.roleName}.`
    case 'count':
      return `${info.count} ${info.label}.`
    case 'yesno':
      return `${info.question} → ${info.answer ? 'Yes' : 'No'}.`
    case 'undertaker':
      return `${info.executedName} was the ${info.roleName}.`
    case 'grimoire':
      return `Grimoire: ${info.entries.map(e => `${e.name} = ${e.role}${e.alive ? '' : ' (dead)'}`).join(', ')}.`
    case 'noOutsiders':
      return 'No Outsiders are in play.'
    case 'ravenkeeper':
      return `${info.targetName} is the ${info.roleName}.`
    case 'becameDemon':
      return info.note
    case 'chooseTarget':
    case 'chooseTwoTargets':
      return ''  // Action prompts aren't informational — skip
    case 'activeResult':
      return info.detail ? `${info.headline} — ${info.detail}` : `${info.headline}.`
  }
}

export function buildNightLogEntries(
  gs: GameState,
  nightNumber: number
): Record<string, NightLogEntry[]> {
  const entries: Record<string, NightLogEntry[]> = {}
  for (const player of Object.values(gs.players)) {
    const playerEntries: NightLogEntry[] = []
    const evilInfo = gs.nightInfoMap[`evil_${player.id}`]
    if (evilInfo) {
      const s = summarizeNightInfo(evilInfo)
      if (s) playerEntries.push({ night: nightNumber, summary: s })
    }
    const ownInfo = gs.nightInfoMap[player.id]
    if (ownInfo) {
      const s = summarizeNightInfo(ownInfo)
      if (s) playerEntries.push({ night: nightNumber, summary: s })
    }
    if (playerEntries.length > 0) entries[player.id] = playerEntries
  }
  return entries
}

// ── MASTER BUILDER: compute all precomputed info for a night ──────────────────

export function computeAllNightInfo(
  gs: GameState,
  isFirstNight: boolean
): Record<string, NightInfoPayload> {
  const map: Record<string, NightInfoPayload> = {}

  for (const player of Object.values(gs.players)) {
    if (!player.alive) continue

    const effectiveRole = player.displayRole  // Drunk acts on their fake role

    if (isFirstNight) {
      // Evil reveal for all evil players (done at EVIL_REVEAL step, stored under their ID)
      if (ROLES[player.role].alignment === 'evil') {
        map[`evil_${player.id}`] = computeEvilReveal(gs, player.id)
      }

      switch (effectiveRole) {
        case 'washerwoman':  map[player.id] = computeWasherwomanInfo(gs, player); break
        case 'librarian':    map[player.id] = computeLibrarianInfo(gs, player);   break
        case 'investigator': map[player.id] = computeInvestigatorInfo(gs, player);break
        case 'chef':         map[player.id] = computeChefInfo(gs, player);        break
        case 'empath':       map[player.id] = computeEmpathInfo(gs, player);      break
        case 'fortuneTeller': map[player.id] = { kind: 'chooseTwoTargets', prompt: 'Choose 2 players to divine.' }; break
        case 'butler':       map[player.id] = { kind: 'chooseTarget', prompt: 'Choose your Master for tonight.' }; break
        case 'poisoner':     map[player.id] = { kind: 'chooseTarget', prompt: 'Choose a player to poison tonight.' }; break
        case 'spy':          map[player.id] = computeSpyInfo(gs); break
      }
    } else {
      // Other nights
      switch (effectiveRole) {
        case 'monk':         map[player.id] = { kind: 'chooseTarget', prompt: 'Choose a player to protect from the Demon tonight.' }; break
        case 'fortuneTeller': map[player.id] = { kind: 'chooseTwoTargets', prompt: 'Choose 2 players to divine.' }; break
        case 'butler':       map[player.id] = { kind: 'chooseTarget', prompt: 'Choose your Master for tonight.' }; break
        case 'empath':       map[player.id] = computeEmpathInfo(gs, player); break
        case 'undertaker': {
          const ut = computeUndertakerInfo(gs, player)
          if (ut) map[player.id] = ut
          break
        }
        case 'spy': map[player.id] = computeSpyInfo(gs); break
      }

      // Imp and Poisoner — choice prompts; actual resolution happens when they submit
      if (player.role === 'imp' || gs.impOwnerId === player.id) {
        map[player.id] = { kind: 'chooseTarget', prompt: 'Choose a player to kill tonight. (Choose yourself to pass the Imp to a Minion.)' }
      }
      if (player.role === 'poisoner') {
        map[player.id] = { kind: 'chooseTarget', prompt: 'Choose a player to poison tonight.' }
      }
    }
  }

  return map
}
