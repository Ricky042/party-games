import { GameState, NightInfoPayload, NightLogEntry, Player, RoleId } from '../types/game'
import { ROLES, TOWNSFOLK, OUTSIDERS, MINIONS, DEMONS, BMR_TOWNSFOLK, BMR_OUTSIDERS, BMR_MINIONS, BMR_DEMONS } from '../data/roles'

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

// Recluse always registers as evil; Spy always registers as good (opposite alignment)

/**
 * The character a player shows to abilities that learn a character (Undertaker, Ravenkeeper): the Spy always
 * registers as good (a random Townsfolk), the Recluse always as evil (a random Minion). Everyone else: their own.
 */
export function registeredRole(player: Player, role: RoleId = player.role): RoleId {
  if (role === 'spy') return shuffle(TOWNSFOLK)[0]
  if (role === 'recluse') return shuffle(MINIONS.filter(m => m !== 'spy'))[0]
  return role
}

/** The Ravenkeeper's answer for a target: false (a different character) if the Ravenkeeper is drunk or
 *  poisoned, else what the target registers as. */
export function ravenkeeperInfo(gs: GameState, ravenkeeper: Player, target: Player): NightInfoPayload {
  if (isDrunk(ravenkeeper, gs)) {
    const wrong = [...TOWNSFOLK, ...OUTSIDERS, ...MINIONS, ...DEMONS].filter(r => r !== target.role)
    return { kind: 'ravenkeeper', targetName: target.name, roleName: ROLES[shuffle(wrong)[0]].name }
  }
  return { kind: 'ravenkeeper', targetName: target.name, roleName: ROLES[registeredRole(target)].name }
}
function registersAsEvil(player: Player): boolean {
  if (player.role === 'recluse') return true
  if (player.role === 'spy')     return false
  return isEvil(player)
}

function randomInt(max: number): number {
  return Math.floor(Math.random() * (max + 1))
}

// ── DRUNK CHECK ───────────────────────────────────────────────────────────────
// Returns true if player's ability is malfunctioning from any source.
export function isDrunk(player: Player, gs: GameState): boolean {
  if (player.poisoned) return true
  if (player.role === 'drunk') return true
  if (gs.goonDrunkedId === player.id) return true
  if (gs.sailorDrunkId === player.id) return true
  if (gs.innkeeperDrunkId === player.id) return true
  if (gs.minstrelDrunkActive ?? false) return true
  if (gs.courtierDrunkRole != null) {
    if (player.role === gs.courtierDrunkRole || player.displayRole === gs.courtierDrunkRole) return true
  }
  if (player.role === 'cannibal' && (gs.cannibalPoisoned ?? false)) return true
  // Prey
  if (player.role === 'malfunction') return true
  if (gs.distillerDrunkId === player.id) return true
  if (gs.phantomPoisonedId === player.id) return true
  return false
}

// ── EVIL REVEAL ──────────────────────────────────────────────────────────────

export function computeEvilReveal(gs: GameState, forPlayerId: string): NightInfoPayload {
  const allPlayers = playerList(gs)
  const demon = allPlayers.find(p => ROLES[p.role]?.type === 'demon' || p.id === gs.impOwnerId)
  const minions = allPlayers.filter(p => ROLES[p.role]?.type === 'minion' && p.id !== forPlayerId)
  const iAmDemon = ROLES[gs.players[forPlayerId]?.role]?.type === 'demon' || gs.impOwnerId === forPlayerId

  // Real demon also sees the Lunatic (so they know who the fake-demon is) — this is a distinct
  // reveal from teammate roles below, so the Lunatic's role is still shown.
  const lunaticEntries = iAmDemon
    ? allPlayers.filter(p => p.role === 'lunatic').map(p => ({ name: p.name, role: 'Lunatic' }))
    : []

  // Demon and Minions know WHO is on the evil team, but not WHAT character each other plays
  return {
    kind: 'evilReveal',
    minionEntries: [...minions.map(p => ({ name: p.name, role: '' })), ...lunaticEntries],
    demonName: demon?.name ?? '???',
    demonRole: '',
    bluffs: gs.demonBluffs.map(r => ROLES[r].name),
    iAmDemon,
  }
}

// ── WASHERWOMAN ───────────────────────────────────────────────────────────────

export function computeWasherwomanInfo(gs: GameState, player: Player): NightInfoPayload {
  const malfunctions = isDrunk(player, gs)
  const all = alivePlayers(gs).filter(p => p.id !== player.id)

  if (malfunctions) {
    // Give false info: 2 random players, random TF role (may not match anyone)
    const pair = shuffle(all).slice(0, 2)
    const fakeRole = shuffle(TOWNSFOLK)[0]
    return { kind: 'twoPlayer', player1Name: pair[0]?.name ?? '?', player2Name: pair[1]?.name ?? '?', roleName: ROLES[fakeRole].name, note: '' }
  }

  // Real Townsfolk (true role) — Drunk never registers, even though they believe
  // themselves to be a Townsfolk (displayRole only matters for the Drunk's own sheet)
  const realTownsfolk = all.filter(p => TOWNSFOLK.includes(p.role as RoleId))

  // Spy can register as a random Townsfolk to the Washerwoman
  const spy = all.find(p => p.role === 'spy')
  const candidates: { player: Player; roleId: RoleId }[] = realTownsfolk.map(p => ({ player: p, roleId: p.role as RoleId }))
  if (spy) candidates.push({ player: spy, roleId: shuffle(TOWNSFOLK)[0] })

  if (candidates.length === 0) {
    // Fallback: give false info
    const pair = shuffle(all).slice(0, 2)
    return { kind: 'twoPlayer', player1Name: pair[0]?.name ?? '?', player2Name: pair[1]?.name ?? '?', roleName: 'Townsfolk', note: '' }
  }

  const chosen = shuffle(candidates)[0]
  const decoy  = shuffle(all.filter(p => p.id !== chosen.player.id))[0]
  const pair   = shuffle([chosen.player, decoy])

  return {
    kind: 'twoPlayer',
    player1Name: pair[0].name,
    player2Name: pair[1].name,
    roleName: ROLES[chosen.roleId].name,
    note: '',
  }
}

// ── LIBRARIAN ────────────────────────────────────────────────────────────────

export function computeLibrarianInfo(gs: GameState, player: Player): NightInfoPayload {
  const malfunctions = isDrunk(player, gs)
  const all = alivePlayers(gs).filter(p => p.id !== player.id)

  if (malfunctions) {
    if (Math.random() < 0.4) return { kind: 'noOutsiders' }
    const pair = shuffle(all).slice(0, 2)
    const fakeRole = shuffle(OUTSIDERS.filter(r => r !== 'drunk'))[0]
    return { kind: 'twoPlayer', player1Name: pair[0]?.name ?? '?', player2Name: pair[1]?.name ?? '?', roleName: ROLES[fakeRole].name, note: '' }
  }

  // Real Outsiders (true role) — Librarian reads true roles, so the Drunk registers
  // as "Drunk" (not the fake Townsfolk role they believe themselves to be)
  const realOutsiders = all.filter(p => OUTSIDERS.includes(p.role as RoleId))

  // Spy can register as a random Outsider to the Librarian
  const spy = all.find(p => p.role === 'spy')
  const candidates: { player: Player; roleId: RoleId }[] = realOutsiders.map(p => ({ player: p, roleId: p.role as RoleId }))
  if (spy) candidates.push({ player: spy, roleId: shuffle(OUTSIDERS)[0] })

  if (candidates.length === 0) {
    return { kind: 'noOutsiders' }
  }

  const chosen = shuffle(candidates)[0]
  const decoy  = shuffle(all.filter(p => p.id !== chosen.player.id))[0]
  const pair   = shuffle([chosen.player, decoy])

  return {
    kind: 'twoPlayer',
    player1Name: pair[0].name,
    player2Name: pair[1].name,
    roleName: ROLES[chosen.roleId].name,
    note: '',
  }
}

// ── INVESTIGATOR ──────────────────────────────────────────────────────────────

export function computeInvestigatorInfo(gs: GameState, player: Player): NightInfoPayload {
  const malfunctions = isDrunk(player, gs)
  const all = alivePlayers(gs).filter(p => p.id !== player.id)

  if (malfunctions) {
    const pair = shuffle(all).slice(0, 2)
    const fakeRole = shuffle(MINIONS)[0]
    return { kind: 'twoPlayer', player1Name: pair[0]?.name ?? '?', player2Name: pair[1]?.name ?? '?', roleName: ROLES[fakeRole].name, note: '' }
  }

  let minionPlayers = all.filter(p => MINIONS.includes(p.role as RoleId))
  // Spy always registers as good — hidden from Investigator
  minionPlayers = minionPlayers.filter(p => p.role !== 'spy')
  // Recluse always registers as a Minion to the Investigator
  const recluse = all.find(p => p.role === 'recluse')
  if (recluse) minionPlayers.push(recluse)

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
  const malfunctions = isDrunk(player, gs)

  if (malfunctions) {
    return { kind: 'count', label: 'pairs of evil neighbours', count: randomInt(3) }
  }

  const order = gs.seatOrder.filter(id => gs.players[id]?.alive)
  let pairs = 0

  for (let i = 0; i < order.length; i++) {
    const a = gs.players[order[i]]
    const b = gs.players[order[(i + 1) % order.length]]
    if (a && b && registersAsEvil(a) && registersAsEvil(b)) pairs++
  }

  return { kind: 'count', label: 'pairs of evil neighbours', count: pairs }
}

// ── EMPATH ────────────────────────────────────────────────────────────────────

export function computeEmpathInfo(gs: GameState, player: Player): NightInfoPayload {
  const malfunctions = isDrunk(player, gs)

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
  const malfunctions = isDrunk(player, gs)

  if (malfunctions) {
    return { kind: 'yesno', question: 'Is either player the Demon?', answer: Math.random() < 0.2 }
  }

  const t1 = getPlayerById(gs, target1Id)
  const t2 = getPlayerById(gs, target2Id)
  const redHerringId = gs.fortuneTellerRedHerringId

  const isDemon = (p: Player) => p.role === 'imp' || p.id === gs.impOwnerId
  const isRedHerring = (p: Player) => p.id === redHerringId
  // Recluse always registers as Demon to the Fortune Teller
  const registersAsDemon = (p: Player) =>
    isDemon(p) || isRedHerring(p) || p.role === 'recluse'

  const answer = registersAsDemon(t1) || registersAsDemon(t2)
  return { kind: 'yesno', question: 'Is either player the Demon?', answer }
}

// ── UNDERTAKER ────────────────────────────────────────────────────────────────

export function computeUndertakerInfo(gs: GameState, player: Player): NightInfoPayload | null {
  if (!gs.executedTodayId || !gs.executedTodayRole) return null
  const malfunctions = isDrunk(player, gs)

  const executed = gs.players[gs.executedTodayId]
  if (!executed) return null

  if (malfunctions) {
    const fakeRoles = Object.keys(ROLES).filter(r => r !== gs.executedTodayRole) as RoleId[]
    const fakeRole  = shuffle(fakeRoles)[0]
    return { kind: 'undertaker', executedName: executed.name, roleName: ROLES[fakeRole].name }
  }

  return { kind: 'undertaker', executedName: executed.name, roleName: ROLES[registeredRole(executed, gs.executedTodayRole)].name }
}

// ── SPY ───────────────────────────────────────────────────────────────────────

export function computeSpyInfo(gs: GameState): NightInfoPayload {
  const ordered = (gs.seatOrder ?? Object.keys(gs.players)).map(id => gs.players[id]).filter(Boolean)
  const entries = ordered.map(p => ({
    name: p.name,
    role: ROLES[p.role].name,
    alive: p.alive,
    poisoned: p.poisoned,
    protected: p.protected,
  }))
  return { kind: 'grimoire', entries }
}

// ── CHAMBERMAID ───────────────────────────────────────────────────────────────

export function computeChamberMaidInfo(
  gs: GameState,
  player: Player,
  t1Id: string,
  t2Id: string
): NightInfoPayload {
  const names = [gs.players[t1Id]?.name ?? '?', gs.players[t2Id]?.name ?? '?']
  if (isDrunk(player, gs)) {
    return { kind: 'count', label: 'of your chosen players woke tonight', count: randomInt(2), names }
  }
  const nightActors = gs.nightActors ?? []
  let count = 0
  if (nightActors.includes(t1Id)) count++
  if (nightActors.includes(t2Id)) count++
  return { kind: 'count', label: 'of your chosen players woke tonight', count, names }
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
    case 'nightmare': return t1 ? `You chose to kill ${t1}.` : ''
    case 'weaver':   return t1 ? `You force-installed a neuromod into ${t1}.` : ''
    case 'distiller': return t1 ? `You chose ${t1}.` : ''
    case 'phantom':  return t1 ? `You poisoned ${t1}.` : ''
    case 'overseer': return t1 ? `You blocked ${t1} from being nominated.` : ''
    case 'custodian': return t1 ? `You locked ${t1} out of installing tomorrow.` : ''
    default:         return ''
  }
}

// ── NIGHT LOG SUMMARY ─────────────────────────────────────────────────────────

export function summarizeNightInfo(info: NightInfoPayload): string {
  switch (info.kind) {
    case 'evilReveal':
      if (info.iAmDemon) {
        const minions = info.minionEntries.map(m => m.role ? `${m.name} (${m.role})` : m.name).join(', ')
        return `You are the Demon. Minions: ${minions || 'none'}. Bluffs to claim: ${info.bluffs.join(', ')}.`
      }
      return `You are a Minion. Demon: ${info.demonName}.`
    case 'twoPlayer':
      return `One of ${info.player1Name} or ${info.player2Name} is the ${info.roleName}.`
    case 'count':
      return info.names
        ? `${info.count} ${info.label} (chose ${info.names.join(' & ')}).`
        : `${info.count} ${info.label}.`
    case 'yesno':
      return `${info.question} ${info.answer ? 'Yes' : 'No'}.`
    case 'undertaker':
      return `${info.executedName} was the ${info.roleName}.`
    case 'grimoire':
      return `Grimoire: ${info.entries.map(e => `${e.name} = ${e.role}${e.alive ? '' : ' (dead)'}`).join(', ')}.`
    case 'roleList':
      return `${info.title}: ${info.roles.join(', ')}.`
    case 'noOutsiders':
      return 'No Outsiders are in play.'
    case 'ravenkeeper':
      return `${info.targetName} is the ${info.roleName}.`
    case 'becameDemon':
      return info.note
    case 'chooseTarget':
    case 'chooseTwoTargets':
    case 'chooseThreeTargets':
    case 'chooseRole':
    case 'chooseTargetAndRole':
    case 'chooseTargetAndOption':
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

// ── MASTER BUILDER: compute initial night info (evil reveals + active choice prompts only) ──
// Passive info (Washerwoman, Empath, Undertaker, etc.) is computed during resolveAllNightChoices
// in proper BotC order — after Poisoner, Monk, and Imp have acted.

export function computeAllNightInfo(
  gs: GameState,
  isFirstNight: boolean
): Record<string, NightInfoPayload> {
  const map: Record<string, NightInfoPayload> = {}

  for (const player of Object.values(gs.players)) {
    const isFakeDeadZombuul = !player.alive &&
      (gs.zombuulFakeDead ?? false) &&
      player.id === gs.impOwnerId &&
      player.role === 'zombuul'
    if (!player.alive && !isFakeDeadZombuul) continue

    // Evil reveal on night 1 only — minions/demon already know each other after that
    if (isFirstNight && ROLES[player.role].alignment === 'evil') {
      map[`evil_${player.id}`] = computeEvilReveal(gs, player.id)
    }

    // Lunatic: gets a fake evil reveal (thinks they're the demon). Shown a set of fake "minions"
    // (random players, names only — matching the real minion count so the reveal looks the same
    // shape as a real demon's) and fake "bluffs" (random roles) — entirely independent of the
    // real demon's actual minions/bluffs, since none of this is real information.
    if (isFirstNight && player.role === 'lunatic' && gs.script === 'badMoonRising') {
      const realMinionCount = Object.values(gs.players).filter(p => ROLES[p.role]?.type === 'minion').length
      const fakeMinions = shuffle(Object.values(gs.players).filter(p => p.id !== player.id)).slice(0, realMinionCount)
      const fakeBluffPool = [...BMR_TOWNSFOLK, ...BMR_OUTSIDERS]
      const fakeBluffs = shuffle(fakeBluffPool).slice(0, 3)
      map[`evil_${player.id}`] = {
        kind: 'evilReveal',
        minionEntries: fakeMinions.map(p => ({ name: p.name, role: '' })),
        demonName: player.name,
        demonRole: ROLES[player.displayRole]?.name ?? 'Demon',
        bluffs: fakeBluffs.map(r => ROLES[r]?.name ?? r),
        iAmDemon: true,
      }
    }

    // Spy sees grimoire immediately when night starts (exception to passive-at-dawn rule)
    if (player.role === 'spy') map[player.id] = computeSpyInfo(gs)

    // Active choice prompts only — other passive roles see nothing until dawn
    if (isFirstNight) {
      switch (player.displayRole) {
        case 'fortuneTeller': map[player.id] = { kind: 'chooseTwoTargets', prompt: 'Choose 2 players to divine.' }; break
        case 'butler':        map[player.id] = { kind: 'chooseTarget', prompt: 'Choose your Master for tonight.' }; break
      }
      if (player.role === 'poisoner') {
        map[player.id] = { kind: 'chooseTarget', prompt: 'Choose a player to poison tonight.' }
      }
      // Pukka wakes on first night
      if (player.id === gs.impOwnerId && player.role === 'pukka') {
        map[player.id] = { kind: 'chooseTarget', prompt: 'Choose a player to poison tonight.' }
      }
      if (gs.script === 'badMoonRising') {
        // Godfather: learn which outsider roles are in play (info only — no choice needed)
        if (player.role === 'godfather') {
          const outsiderRoles = Object.values(gs.players)
            .filter(p => p.alive && ROLES[p.role]?.type === 'outsider').map(p => p.role)
          map[player.id] = outsiderRoles.length > 0
            ? { kind: 'roleList', title: 'Outsiders in Play', roles: outsiderRoles.map(r => ROLES[r].name) }
            : { kind: 'noOutsiders' }
        }
        // Devil's Advocate: choose protection target
        if (player.role === 'devilsAdvocate') {
          map[player.id] = { kind: 'chooseTarget', prompt: 'Choose a player to protect from execution tomorrow.' }
        }
        // Grandmother: passively learns grandchild (info only, no choice)
        if (player.role === 'grandmother' && gs.grandmotherGrandchildId) {
          const gc = gs.players[gs.grandmotherGrandchildId]
          if (gc) {
            if (isDrunk(player, gs)) {
              const others = playerList(gs).filter(p => p.alive && p.id !== player.id)
              const fakePlayer = shuffle(others)[0]
              const fakeRole = shuffle(TOWNSFOLK)[0]
              map[player.id] = { kind: 'activeResult', headline: `${fakePlayer?.name ?? '?'} is your Grandchild`, detail: `They are the ${ROLES[fakeRole]?.name ?? fakeRole}.` }
            } else {
              map[player.id] = { kind: 'activeResult', headline: `${gc.name} is your Grandchild`, detail: `They are the ${ROLES[gc.role]?.name ?? gc.role}.` }
            }
          }
        }
        // Sailor: choose drunk target
        if (player.role === 'sailor') {
          map[player.id] = { kind: 'chooseTarget', prompt: 'Choose an alive player: one of you is drunk tonight, neither can die.' }
        }
        // Chambermaid: choose 2 players to count wakers
        if (player.role === 'chambermaid') {
          map[player.id] = { kind: 'chooseTwoTargets', prompt: 'Choose 2 players (not yourself): learn how many woke tonight for their ability.' }
        }
        // Courtier: once per game, drunk a role for 3 nights
        if (player.role === 'soothsayer') {
          const guessed = new Set(gs.soothsayerGuessedIds ?? [])
          const anyLeft = Object.values(gs.players).some(p => p.alive && p.id !== player.id && !guessed.has(p.id))
          if (anyLeft) {
            const allRoles: { id: RoleId; name: string }[] = [...BMR_TOWNSFOLK, ...BMR_OUTSIDERS, ...BMR_MINIONS, ...BMR_DEMONS]
              .map(r => ({ id: r as RoleId, name: ROLES[r as RoleId]?.name ?? r }))
            map[player.id] = { kind: 'chooseTargetAndRole', prompt: "If you like, choose a player and guess their character. If you're right, a random Townsfolk or Outsider dies tonight.", roles: allRoles }
          }
        }
        if (player.role === 'courtier' && !(gs.courtierUsed ?? false)) {
          const allRoles: { id: RoleId; name: string }[] = [...BMR_TOWNSFOLK, ...BMR_OUTSIDERS, ...BMR_MINIONS, ...BMR_DEMONS]
            .filter(r => r !== 'courtier')
            .map(r => ({ id: r as RoleId, name: ROLES[r as RoleId]?.name ?? r }))
          map[player.id] = { kind: 'chooseRole', prompt: 'Once per game: choose a character to make drunk for 3 nights.', roles: allRoles }
        }
      }
    } else {
      switch (player.displayRole) {
        case 'monk':          map[player.id] = { kind: 'chooseTarget', prompt: 'Choose a player to protect from the Demon tonight.' }; break
        case 'fortuneTeller': map[player.id] = { kind: 'chooseTwoTargets', prompt: 'Choose 2 players to divine.' }; break
        case 'butler':        map[player.id] = { kind: 'chooseTarget', prompt: 'Choose your Master for tonight.' }; break
      }
      if (player.role === 'poisoner') {
        map[player.id] = { kind: 'chooseTarget', prompt: 'Choose a player to poison tonight.' }
      }
      // TB Imp
      if (player.id === gs.impOwnerId && (!gs.script || gs.script === 'troubleBrewing')) {
        map[player.id] = { kind: 'chooseTarget', prompt: 'Choose a player to kill tonight. (Choose yourself to pass the Imp to a Minion.)' }
      }
      // BMR minions
      if (gs.script === 'badMoonRising') {
        if (player.role === 'godfather') {
          const executedIsOutsider = gs.executedTodayId
            ? ROLES[gs.players[gs.executedTodayId]?.role]?.type === 'outsider'
            : false
          if ((gs.outsiderKilledLastNight ?? false) || executedIsOutsider) {
            map[player.id] = { kind: 'chooseTarget', prompt: 'An Outsider died — choose a player to kill tonight.' }
          }
        }
        if (player.role === 'devilsAdvocate') {
          const lastId = gs.devilsAdvocateProtectedId
          const lastName = lastId ? gs.players[lastId]?.name : null
          map[player.id] = { kind: 'chooseTarget', prompt: lastName
            ? `Choose a player to protect from execution. (Not ${lastName} again.)`
            : 'Choose a player to protect from execution tomorrow.' }
        }
        if (player.role === 'assassin' && !(gs.assassinUsed ?? false)) {
          map[player.id] = { kind: 'chooseTarget', prompt: 'Choose a player to kill (bypasses all protection). Once per game.' }
        }
      }
      // BMR Townsfolk active roles
      if (gs.script === 'badMoonRising') {
        if (player.role === 'sailor') {
          map[player.id] = { kind: 'chooseTarget', prompt: 'Choose an alive player: one of you is drunk tonight, neither can die.' }
        }
        if (player.role === 'chambermaid') {
          map[player.id] = { kind: 'chooseTwoTargets', prompt: 'Choose 2 players (not yourself): learn how many woke tonight for their ability.' }
        }
        if (player.role === 'exorcist') {
          const lastName = gs.exorcistLastTargetId ? gs.players[gs.exorcistLastTargetId]?.name : null
          map[player.id] = { kind: 'chooseTarget', prompt: lastName
            ? `Choose a player to exorcise (not ${lastName} again).`
            : 'Choose a player to exorcise: if the Demon, they cannot act tonight.' }
        }
        if (player.role === 'innkeeper') {
          map[player.id] = { kind: 'chooseTwoTargets', prompt: 'Choose 2 players: they cannot die tonight, but one will be drunk.' }
        }
        if (player.role === 'gambler') {
          const allRoles: { id: RoleId; name: string }[] = [...BMR_TOWNSFOLK, ...BMR_OUTSIDERS, ...BMR_MINIONS, ...BMR_DEMONS]
            .map(r => ({ id: r as RoleId, name: ROLES[r as RoleId]?.name ?? r }))
          map[player.id] = { kind: 'chooseTargetAndRole', prompt: 'Choose a player and guess their character. Wrong = you die.', roles: allRoles }
        }
        if (player.role === 'courtier' && !(gs.courtierUsed ?? false)) {
          const allRoles: { id: RoleId; name: string }[] = [...BMR_TOWNSFOLK, ...BMR_OUTSIDERS, ...BMR_MINIONS, ...BMR_DEMONS]
            .filter(r => r !== 'courtier')
            .map(r => ({ id: r as RoleId, name: ROLES[r as RoleId]?.name ?? r }))
          map[player.id] = { kind: 'chooseRole', prompt: 'Once per game: choose a character to make drunk for 3 nights.', roles: allRoles }
        }
        if (player.role === 'professor' && !(gs.professorUsed ?? false)) {
          const deadPlayers = Object.values(gs.players).filter(p => !p.alive)
          if (deadPlayers.length > 0) {
            map[player.id] = { kind: 'chooseTarget', prompt: 'Once per game: choose a dead player. If they are a Townsfolk, they are resurrected.' }
          }
        }
        // Cannibal: prompted with only the SHAPE of their gained ability (how many players or
        // characters to pick) — never which ability it is, matching real BOTC. Shown even while
        // poisoned (they don't know their ability is malfunctioning); the fake/random outcome is
        // built in resolveAllNightChoices.
        if (player.role === 'cannibal' && gs.cannibalRoleId) {
          switch (gs.cannibalRoleId) {
            case 'sailor':
            case 'monk':
            case 'exorcist':
              map[player.id] = { kind: 'chooseTarget', prompt: 'Choose 1 player.' }
              break
            case 'professor':
              if (!(gs.cannibalOnceUsed ?? false)) {
                const deadPlayers = Object.values(gs.players).filter(p => !p.alive)
                if (deadPlayers.length > 0) map[player.id] = { kind: 'chooseTarget', prompt: 'Choose 1 player.' }
              }
              break
            case 'chambermaid':
            case 'innkeeper':
              map[player.id] = { kind: 'chooseTwoTargets', prompt: 'Choose 2 players.' }
              break
            case 'gambler': {
              const allRoles: { id: RoleId; name: string }[] = [...BMR_TOWNSFOLK, ...BMR_OUTSIDERS, ...BMR_MINIONS, ...BMR_DEMONS]
                .map(r => ({ id: r as RoleId, name: ROLES[r as RoleId]?.name ?? r }))
              map[player.id] = { kind: 'chooseTargetAndRole', prompt: 'Choose 1 player and 1 character.', roles: allRoles }
              break
            }
            case 'courtier':
              if (!(gs.cannibalOnceUsed ?? false)) {
                const allRoles: { id: RoleId; name: string }[] = [...BMR_TOWNSFOLK, ...BMR_OUTSIDERS, ...BMR_MINIONS, ...BMR_DEMONS]
                  .filter(r => r !== 'courtier')
                  .map(r => ({ id: r as RoleId, name: ROLES[r as RoleId]?.name ?? r }))
                map[player.id] = { kind: 'chooseRole', prompt: 'Choose 1 character.', roles: allRoles }
              }
              break
          }
        }
      }
      // Lunatic: mimics the demon they think they are (same prompts, kills are ignored in resolution)
      if (player.role === 'lunatic' && gs.script === 'badMoonRising') {
        switch (player.displayRole) {
          case 'zombuul':
            if (!gs.executedTodayId) map[player.id] = { kind: 'chooseTarget', prompt: 'Choose a player to kill tonight.' }
            break
          case 'pukka': {
            const prevName = gs.pukkaVictimId ? gs.players[gs.pukkaVictimId]?.name : null
            map[player.id] = { kind: 'chooseTarget', prompt: prevName
              ? `Choose a player to poison. ${prevName} will die tonight.`
              : 'Choose a player to poison tonight.' }
            break
          }
          case 'shabaloth':
            map[player.id] = { kind: 'chooseTwoTargets', prompt: 'Choose 2 players to kill tonight.' }
            break
          case 'po':
            map[player.id] = gs.lunaticPoSkippedLastNight
              ? { kind: 'chooseThreeTargets', prompt: 'You waited last night — choose 3 players to kill.' }
              : { kind: 'chooseTarget', prompt: 'Choose a player to kill, or pass to charge 3 kills next night.' }
            break
        }
      }
      // BMR demons
      if (player.id === gs.impOwnerId && gs.script === 'badMoonRising') {
        switch (player.role) {
          case 'zombuul':
            if (!gs.executedTodayId) {
              map[player.id] = { kind: 'chooseTarget', prompt: 'Choose a player to kill tonight.' }
            }
            break
          case 'pukka': {
            const prevName = gs.pukkaVictimId ? gs.players[gs.pukkaVictimId]?.name : null
            map[player.id] = { kind: 'chooseTarget', prompt: prevName
              ? `Choose a player to poison. ${prevName} will die tonight.`
              : 'Choose a player to poison tonight.' }
            break
          }
          case 'shabaloth':
            map[player.id] = { kind: 'chooseTwoTargets', prompt: 'Choose 2 players to kill tonight.' }
            break
          case 'po':
            map[player.id] = gs.poSkippedLastNight
              ? { kind: 'chooseThreeTargets', prompt: 'You waited last night — choose 3 players to kill.' }
              : { kind: 'chooseTarget', prompt: 'Choose a player to kill, or pass to charge 3 kills next night.' }
            break
        }
      }
    }

    // Prey — unified block (not split by first/other night; each role's own firstNight/
    // otherNights flags in roles.ts already gate whether it applies tonight).
    if (gs.script === 'prey' && player.alive) {
      const active = isFirstNight ? ROLES[player.role]?.firstNight : ROLES[player.role]?.otherNights
      if (active) {
        switch (player.role) {
          case 'technician':
            map[player.id] = { kind: 'chooseTargetAndOption', prompt: 'Choose a player, then mint them a neuromod or audit their tier.', options: [{ id: 'mint', label: 'Mint a neuromod' }, { id: 'audit', label: 'Audit their tier' }] }
            break
          case 'psychologist':
            map[player.id] = { kind: 'chooseTwoTargets', prompt: 'Choose 2 players: learn if they share the same alignment.' }
            break
          case 'overseer':
            map[player.id] = { kind: 'chooseTarget', prompt: 'Choose a player: they cannot be nominated tomorrow.' }
            break
          case 'volunteer':
            if (!(gs.volunteerUsed ?? false)) {
              map[player.id] = { kind: 'chooseTarget', prompt: 'Once per game: offer yourself as tonight\'s Nightmare target instead of whoever it would naturally kill.' }
            }
            break
          case 'surveyor':
            map[player.id] = { kind: 'chooseTarget', prompt: 'Choose a player: learn how many evil players are seated between you (shorter arc).' }
            break
          case 'nullwave':
            map[player.id] = { kind: 'chooseTwoTargets', prompt: 'Choose 2 players: any ability aimed at one hits the other instead tonight.' }
            break
          case 'uplink':
            map[player.id] = { kind: 'chooseTarget', prompt: 'Choose a player: learn who targeted them tonight.' }
            break
          case 'bulwark':
            if (!(gs.bulwarkUsed ?? false)) {
              map[player.id] = { kind: 'chooseTarget', prompt: 'Once per game: the next time this player would die, they survive instead but lose all installed tier progress.' }
            }
            break
          case 'custodian':
            map[player.id] = { kind: 'chooseTarget', prompt: "Choose a player: they can't install tomorrow, but their next install costs 1 less." }
            break
          case 'distiller':
            map[player.id] = { kind: 'chooseTarget', prompt: 'Choose a player: they become drunk until dusk.' }
            break
          case 'cryptographer':
            if (!(gs.cryptographerUsed ?? false)) {
              map[player.id] = { kind: 'chooseTarget', prompt: 'Once per game: guess who was secretly marked at the start of the game. Correct reveals the Nightmare; wrong gives you a false identity.' }
            }
            break
          case 'recoded':
            if (!(gs.recodedUsed ?? false) && Object.values(gs.players).some(p => !p.alive)) {
              map[player.id] = { kind: 'chooseTarget', prompt: 'Once per game: choose a dead player. You become their role and alignment.' }
            }
            break
          case 'weaver':
            map[player.id] = { kind: 'chooseTarget', prompt: 'Choose a player: force-install a neuromod into them (raises the tally).' }
            break
          case 'mimic': {
            const townsfolkInPlay: { id: RoleId; name: string }[] = Object.values(gs.players)
              .filter(p => ROLES[p.role]?.type === 'townsfolk')
              .map(p => ({ id: p.role, name: ROLES[p.role]?.name ?? p.role }))
            map[player.id] = { kind: 'chooseRole', prompt: 'Choose a Townsfolk role currently in play to disguise as.', roles: townsfolkInPlay }
            break
          }
          case 'telepath': {
            const controllable = Object.values(gs.players).filter(p => p.alive && p.id !== player.id && ROLES[p.role]?.hasNightChoice)
            if (controllable.length > 0) {
              map[player.id] = { kind: 'chooseTwoTargets', prompt: 'Choose a player to control, then choose the target you force onto them.' }
            }
            break
          }
          case 'phantom':
            if (Object.values(gs.players).some(p => p.alive && p.id !== player.id && (p.installedTier ?? 0) === 0)) {
              map[player.id] = { kind: 'chooseTarget', prompt: 'Choose a player still at tier 0: poison them for the night.' }
            }
            break
          case 'nightmare':
            if ((gs.nightmareTieCandidateIds ?? []).length > 0) {
              map[player.id] = { kind: 'chooseTarget', prompt: 'Multiple players are tied for the highest tier — choose who to kill tonight.' }
            }
            // Otherwise fully automatic — no prompt shown at all.
            break
        }
      }
    }
  }

  return map
}
