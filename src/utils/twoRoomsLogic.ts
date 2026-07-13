import { TRBPlayer, TRBGameState, TRBRoleId, TRBTeam, TRBRoom, TRB_COLORS } from '../types/twoRooms'

export const TRB_MIN_PLAYERS = 6
export const TRB_ROUND_DURATIONS = [180, 120, 60]   // seconds — Round 1/2/3

// Official Basic Game hostage chart, by total player count.
export function getTRBHostageCounts(playerCount: number): [number, number, number] {
  if (playerCount >= 22) return [3, 2, 1]
  if (playerCount >= 11) return [2, 1, 1]
  return [1, 1, 1]
}

export const TRB_ROLE_INFO: Record<TRBRoleId, { label: string; team: TRBTeam; summary: string; detail: string }> = {
  president: {
    label: 'The President', team: 'blue',
    summary: 'Blue Team leader',
    detail: 'Blue Team wins if you are NOT in the same room as the Bomber when time runs out. Stay hidden, or use your position to steer your room.',
  },
  bomber: {
    label: 'The Bomber', team: 'red',
    summary: 'Red Team leader',
    detail: 'Red Team wins if you end the game in the same room as the President. Figure out who they are and get into their room by the final round.',
  },
  blueTeam: {
    label: 'Blue Team', team: 'blue',
    summary: 'Loyal to the President',
    detail: "Help keep the President away from the Bomber. You don't know who either of them is — read the room.",
  },
  redTeam: {
    label: 'Red Team', team: 'red',
    summary: 'Loyal to the Bomber',
    detail: "Help get the Bomber into the President's room by the end of the game. You don't know who either of them is — read the room.",
  },
  gambler: {
    label: 'The Gambler', team: 'grey',
    summary: 'Plays for no one but themself',
    detail: "You're on no one's side. Right before anyone reveals their role at the end of the game, publicly announce which team you think won. Guess right and you win alone.",
  },
}

export const TRB_TEAM_COLORS: Record<TRBTeam, string> = {
  blue: '#4a90d9', red: '#ef4444', grey: '#a08cc0',
}

export const TRB_ROOM_COLORS: Record<TRBRoom, string> = {
  A: '#e2a83f', B: '#4aa3d9',
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function buildTRBPlayer(id: string, name: string, isHost: boolean, seatIndex: number): TRBPlayer {
  return {
    id, name, isHost, seatIndex, connected: true,
    color: TRB_COLORS[seatIndex % TRB_COLORS.length],
    room: null, team: null, role: null,
  }
}

export function buildInitialTRBState(roomCode: string, hostId: string, hostName: string): TRBGameState {
  const hostPlayer = buildTRBPlayer(hostId, hostName, true, 0)
  return {
    gameType: 'twoRooms',
    roomCode,
    phase: 'lobby',
    players: { [hostId]: hostPlayer },
    seatOrder: [hostId],
    hostId,
    createdAt: Date.now(),
    roundIndex: -1,
    roundTimerEndsAt: null,
  }
}

// Randomly splits every seated player into Room A / Room B and deals the Basic Game's role
// composition: 1 President (Blue), 1 Bomber (Red), a Gambler (Grey) only if the player count is
// odd, and the rest split evenly Blue/Red. Room assignment is independent of role assignment.
export function startTRBGame(gs: TRBGameState): Partial<TRBGameState> {
  const ids = [...gs.seatOrder]

  const roomShuffled = shuffle(ids)
  const roomASize = Math.ceil(ids.length / 2)
  const roomOf: Record<string, TRBRoom> = {}
  roomShuffled.forEach((id, i) => { roomOf[id] = i < roomASize ? 'A' : 'B' })

  const roleOf: Record<string, TRBRoleId> = {}
  const rest = shuffle(ids)
  const president = rest.shift()!
  const bomber = rest.shift()!
  roleOf[president] = 'president'
  roleOf[bomber] = 'bomber'
  if (rest.length % 2 === 1) {
    const gambler = rest.shift()!
    roleOf[gambler] = 'gambler'
  }
  rest.forEach((id, i) => { roleOf[id] = i % 2 === 0 ? 'blueTeam' : 'redTeam' })

  const players: Record<string, TRBPlayer> = {}
  for (const id of ids) {
    const role = roleOf[id]
    players[id] = { ...gs.players[id], room: roomOf[id], role, team: TRB_ROLE_INFO[role].team }
  }

  return { phase: 'playing', roundIndex: -1, roundTimerEndsAt: null, players }
}

// Starts the next round's timer, or — once Round 3's timer has run out — ends the game.
// Rounds never auto-advance into each other; the host calls this once the room has finished
// its (untimed) hostage swap and is ready to keep going.
export function advanceTRBRound(gs: TRBGameState): Partial<TRBGameState> {
  if (gs.roundIndex >= 2) {
    return { phase: 'ended', roundTimerEndsAt: null }
  }
  const nextIndex = gs.roundIndex + 1
  return { roundIndex: nextIndex, roundTimerEndsAt: Date.now() + TRB_ROUND_DURATIONS[nextIndex] * 1000 }
}

export function returnToTRBLobby(gs: TRBGameState): Partial<TRBGameState> {
  const players: Record<string, TRBPlayer> = {}
  for (const [id, p] of Object.entries(gs.players)) {
    players[id] = { ...p, room: null, team: null, role: null }
  }
  return { phase: 'lobby', roundIndex: -1, roundTimerEndsAt: null, players }
}
