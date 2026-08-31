import { describe, it, expect } from 'vitest'
import { generateRoomCode, validateName } from './roomCode'

describe('generateRoomCode', () => {
  it('generates a 6-character code using only the unambiguous alphabet', () => {
    // Run it a good few times — this is randomised, so one lucky pass proves nothing.
    for (let i = 0; i < 200; i++) {
      const code = generateRoomCode()
      expect(code).toHaveLength(6)
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]+$/) // excludes 0/O and 1/I, matching database.rules.json
    }
  })
})

describe('validateName', () => {
  it('accepts a clean, unique name', () => {
    expect(validateName('Alice', ['Bob'], 'ABCDEF')).toBeNull()
  })

  it('rejects an empty or symbols-only name', () => {
    expect(validateName('   ', [], 'ABCDEF')).not.toBeNull()
    expect(validateName('🎉🎉🎉', [], 'ABCDEF')).not.toBeNull()
  })

  it('rejects a name matching the room code, case-insensitively', () => {
    expect(validateName('abcdef', [], 'ABCDEF')).not.toBeNull()
  })

  it('rejects a duplicate name already in the room, case-insensitively', () => {
    expect(validateName('alice', ['Alice'], 'ABCDEF')).not.toBeNull()
  })

  it('lets a player keep their own current name unchanged', () => {
    expect(validateName('Alice', ['Alice'], 'ABCDEF', 'Alice')).toBeNull()
  })
})
