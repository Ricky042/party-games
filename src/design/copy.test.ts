import { describe, it, expect } from 'vitest'
import { joinErrorCopy, parsePlayers, fitsPlayers, NAME_RULE } from './copy'
import { validateName } from '../utils/roomCode'

describe('join error copy', () => {
  it('names the room code when the room does not exist', () => {
    expect(joinErrorCopy('Game not found. Check the room code.', 'K7QM2X'))
      .toBe('There’s no room K7Q M2X right now. Check the code with your host, then try again.')
  })

  it('maps every validateName message to interface copy', () => {
    expect(joinErrorCopy(validateName('🎉', [], 'ABCDEF')!, 'ABCDEF')).toBe(NAME_RULE)
    expect(joinErrorCopy(validateName('alice', ['Alice'], 'ABCDEF')!, 'ABCDEF')).toContain('already has that name')
    expect(joinErrorCopy(validateName('abcdef', [], 'ABCDEF')!, 'ABCDEF')).toContain('can’t be the room code')
  })

  it('passes unknown errors through', () => {
    expect(joinErrorCopy('Network down', 'ABCDEF')).toBe('Network down')
  })
})

describe('player ranges', () => {
  it('parses closed and open-ended ranges', () => {
    expect(parsePlayers('5–15')).toEqual([5, 15])
    expect(parsePlayers('4–8+')).toEqual([4, Infinity])
    expect(parsePlayers('6+')).toEqual([6, Infinity])
  })

  it('filters by group size', () => {
    expect(fitsPlayers('2–6', 3)).toBe(true)
    expect(fitsPlayers('2–6', 8)).toBe(false)
    expect(fitsPlayers('5–15', '10+')).toBe(true)
    expect(fitsPlayers('2–6', '10+')).toBe(false)
  })
})
