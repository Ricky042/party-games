import { FAGameState, FAPlayer, FAStroke, FA_PLAYER_COLORS } from '../types/fakeArtist'

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function startFAGame(
  gs: FAGameState,
  category: string,
  word: string
): Record<string, unknown> {
  const playerIds = shuffle(gs.seatOrder.filter(id => gs.players[id]))
  const fakeIdx = Math.floor(Math.random() * playerIds.length)
  const fakeArtistId = playerIds[fakeIdx]

  return {
    phase: 'wordReveal',
    category,
    word,
    fakeArtistId,
    drawOrder: playerIds,
    drawTotalSteps: playerIds.length * 2,  // 2 full rounds
    drawStep: 0,
    strokes: {},
    votes: {},
    fakeArtistGuess: null,
    winner: null,
    winReason: null,
    drawTimerEndsAt: null,
    guessTimerEndsAt: null,
  }
}

export function startFADrawing(_gs: FAGameState): Record<string, unknown> {
  return {
    phase: 'drawing',
    drawStep: 0,
    drawTimerEndsAt: Date.now() + 20_000,
  }
}

export function submitFAStroke(
  gs: FAGameState,
  playerId: string,
  path: string
): Record<string, unknown> {
  const stroke: FAStroke = {
    playerId,
    color: gs.players[playerId]?.color ?? '#ffffff',
    path,
    stepIndex: gs.drawStep,
  }
  const nextStep = gs.drawStep + 1
  const totalSteps = gs.drawTotalSteps ?? gs.drawOrder.length
  const allDone = nextStep >= totalSteps

  const updates: Record<string, unknown> = {
    [`strokes/${gs.drawStep}`]: stroke,
    drawStep: nextStep,
    drawTimerEndsAt: null,
  }

  if (allDone) {
    updates['phase'] = 'reveal'
    updates['guessTimerEndsAt'] = Date.now() + 30_000
  } else {
    updates['drawTimerEndsAt'] = Date.now() + 20_000
  }

  return updates
}

export function submitFAGuess(gs: FAGameState, guess: string): Record<string, unknown> {
  const correct = guess.trim().toLowerCase() === gs.word.trim().toLowerCase()
  return {
    fakeArtistGuess: guess,
    guessTimerEndsAt: null,
    phase: correct ? 'ended' : 'voting',
    winner: correct ? 'fakeArtist' : null,
    winReason: correct
      ? `The Fake Artist guessed the word "${gs.word}" — Fake Artist wins!`
      : null,
  }
}

export function skipToFAVoting(_gs: FAGameState): Record<string, unknown> {
  return { phase: 'voting', guessTimerEndsAt: null }
}

export function endFAVoting(gs: FAGameState): Record<string, unknown> {
  const votes = gs.votes ?? {}
  const counts: Record<string, number> = {}
  for (const sid of Object.values(votes)) counts[sid] = (counts[sid] ?? 0) + 1
  const maxVotes = Object.values(counts).length > 0 ? Math.max(...Object.values(counts)) : 0
  const topId = Object.entries(counts).find(([, c]) => c === maxVotes)?.[0] ?? ''
  const correct = topId === gs.fakeArtistId
  const fakeName = gs.players[gs.fakeArtistId]?.name ?? '?'
  return {
    phase: 'ended',
    winner: correct ? 'artists' : 'fakeArtist',
    winReason: correct
      ? `The village identified ${fakeName} as the Fake Artist — artists win!`
      : `${fakeName} fooled the village — Fake Artist wins!`,
  }
}

export function submitFAVote(
  gs: FAGameState,
  voterId: string,
  suspectId: string
): Record<string, unknown> {
  const newVotes: Record<string, string> = { ...(gs.votes ?? {}), [voterId]: suspectId }
  const voterIds = Object.keys(gs.players)
  const allVoted = voterIds.every(id => id in newVotes)

  const updates: Record<string, unknown> = { [`votes/${voterId}`]: suspectId }

  if (allVoted) {
    const counts: Record<string, number> = {}
    for (const sid of Object.values(newVotes)) counts[sid] = (counts[sid] ?? 0) + 1
    const maxVotes = Math.max(...Object.values(counts))
    const topId = Object.entries(counts).find(([, c]) => c === maxVotes)?.[0] ?? ''
    const correct = topId === gs.fakeArtistId

    const fakeName = gs.players[gs.fakeArtistId]?.name ?? '?'
    updates['phase'] = 'ended'
    updates['winner'] = correct ? 'artists' : 'fakeArtist'
    updates['winReason'] = correct
      ? `The village identified ${fakeName} as the Fake Artist — artists win!`
      : `${fakeName} fooled the village — Fake Artist wins!`
  }

  return updates
}

export function returnToFALobby(gs: FAGameState): Record<string, unknown> {
  const updates: Record<string, unknown> = {
    phase: 'lobby',
    category: '',
    word: '',
    fakeArtistId: '',
    drawOrder: [],
    drawTotalSteps: 0,
    drawStep: 0,
    strokes: {},
    votes: {},
    fakeArtistGuess: null,
    winner: null,
    winReason: null,
    drawTimerEndsAt: null,
    guessTimerEndsAt: null,
  }

  if (gs.winner) {
    for (const [id, player] of Object.entries(gs.players)) {
      const isWinner = gs.winner === 'fakeArtist' ? id === gs.fakeArtistId : id !== gs.fakeArtistId
      if (isWinner) updates[`players/${id}/points`] = (player.points ?? 0) + 1
    }
  }

  return updates
}

export function buildFAPlayer(
  id: string, name: string, isHost: boolean, existingCount: number
): FAPlayer {
  return {
    id,
    name,
    color: FA_PLAYER_COLORS[existingCount % FA_PLAYER_COLORS.length],
    isHost,
    connected: true,
    seatIndex: existingCount,
  }
}
