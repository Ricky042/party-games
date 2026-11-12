import { describe, it, expect } from 'vitest'
import { everyoneSummary, recapText, recentGames, resultWord, shortDate, summarizeByGame } from './profileStats'
import type { GameRecordV1 } from './types'

const rec = (game: GameRecordV1['game'], result: GameRecordV1['result'], at: number): GameRecordV1 => ({
  v: 1, game, at, room: 'ABCDEF', n: 2, me: 'a', result, players: { a: { name: 'A', won: result === 'win' } },
})

describe('profile stats', () => {
  const mine = { x1: rec('skull', 'win', 3), x2: rec('skull', 'loss', 5), x3: rec('botc', 'draw', 4), x4: rec('twoRooms', 'none', 1) }
  it('counts each game, most played first', () => {
    const l = summarizeByGame(mine)
    expect(l.map(x => x.game)).toEqual(['skull', 'botc', 'twoRooms'])
    expect(l[0]).toMatchObject({ games: 2, wins: 1, losses: 1, last: 5 })
    expect(l[1].draws).toBe(1)
    expect(l[2].none).toBe(1)
    expect(summarizeByGame(null)).toEqual([])
  })
  it('lists the latest first, capped', () => {
    expect(recentGames(mine, 2).map(x => x.id)).toEqual(['x2', 'x3'])
  })
  it('everyone: a game two players hold counts once', () => {
    const s = everyoneSummary({ u1: { g1: rec('skull', 'win', 9), g2: rec('botc', 'win', 8) }, u2: { g1: rec('skull', 'loss', 9) }, u3: {} })
    expect(s).toMatchObject({ players: 2, games: 2 })
    expect(s.perGame).toEqual([{ game: 'skull', games: 1 }, { game: 'botc', games: 1 }])
    expect(s.recent[0].id).toBe('g1')
  })
  it('words and dates', () => {
    expect(resultWord('win')).toBe('Won')
    expect(resultWord('weird')).toBe('Played')
    const now = new Date(2026, 10, 13).getTime()
    expect(shortDate(new Date(2026, 10, 3).getTime(), now)).toBe('3 Nov')
    expect(shortDate(new Date(2025, 10, 3).getTime(), now)).toBe('3 Nov 2025')
  })
  it('the recap says what was saved and the running record', () => {
    const l = summarizeByGame(mine)[0]
    expect(recapText('Skull', l, 'win')).toEqual({ message: 'Saved: you won', detail: 'Skull: 2 games, 1 won' })
    expect(recapText('Skull', undefined, 'none')).toEqual({ message: 'Saved to your record', detail: 'Skull' })
    expect(recapText('Skull', { ...l, games: 1, wins: 0 }, 'loss').detail).toBe('Skull: 1 game')
  })
})
