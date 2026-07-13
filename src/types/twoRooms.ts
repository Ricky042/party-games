export const TRB_COLORS = [
  '#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7',
  '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16',
]

export type TRBPhase = 'lobby' | 'playing' | 'ended'
export type TRBTeam = 'blue' | 'red' | 'grey'
export type TRBRoom = 'A' | 'B'
export type TRBRoleId = 'president' | 'bomber' | 'blueTeam' | 'redTeam' | 'gambler'

export interface TRBPlayer {
  id: string
  name: string
  color: string
  isHost: boolean
  connected: boolean
  seatIndex: number
  room: TRBRoom | null
  team: TRBTeam | null
  role: TRBRoleId | null
}

export interface TRBGameState {
  gameType: 'twoRooms'
  roomCode: string
  phase: TRBPhase
  players: Record<string, TRBPlayer>
  seatOrder: string[]
  hostId: string
  createdAt: number

  // -1 = lobby just ended, roles/rooms assigned but Round 1 hasn't started yet.
  // 0/1/2 = Round 1/2/3. A round's timer running out doesn't auto-advance — the group needs
  // untimed real-world time to swap hostages between rooms before the host starts the next one.
  roundIndex: number
  roundTimerEndsAt: number | null
}
