import { describe, it, expect } from 'vitest'
import { historyPath, loadMyHistory, saveRecord } from './historyStore'
import { recId } from './records/adapters'
import type { GameRecordV1 } from './records/types'

const rec = { v: 1, game: 'skull', at: 1, room: 'ABCDEF', n: 2, me: 'a', result: 'win', players: { a: { name: 'A', won: true } } } as GameRecordV1

describe('historyStore', () => {
  it('files a record under the player and the game id', () => {
    expect(historyPath('u1', recId('ABCDEF', 1))).toBe('history/u1/ABCDEF-1')
    expect(historyPath('u1')).toBe('history/u1')
  })
  it('does nothing without a uid or an id (no sign-in yet)', async () => {
    await expect(saveRecord('', 'ABCDEF-1', rec)).resolves.toBeUndefined()
    await expect(saveRecord('u1', '', rec)).resolves.toBeUndefined()
    await expect(loadMyHistory('')).resolves.toEqual({})
  })
})
