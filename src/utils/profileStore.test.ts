import { describe, it, expect } from 'vitest'
import { nameWrite, newProfile, profileName, settingsWrite } from './profileStore'

/** Firebase refuses undefined anywhere in a write. */
const clean = (w: Record<string, unknown> | null) => w && Object.values(w).forEach(v => expect(v).not.toBe(undefined))

describe('profileStore: the writes', () => {
  it('a new profile has what the rules ask for (v, name, createdAt)', () => {
    expect(newProfile('  Sam  ', 5)).toEqual({ v: 1, name: 'Sam', createdAt: 5 })
    expect(newProfile('   ', 5)).toBeNull()
  })
  it('saving a name makes the profile, or changes the name without touching createdAt', () => {
    expect(nameWrite(null, 'Sam', 5)).toEqual({ v: 1, name: 'Sam', createdAt: 5 })
    const existing = { v: 1 as const, name: 'Sam', createdAt: 5 }
    expect(nameWrite(existing, 'Sam', 6)).toBeNull()
    expect(nameWrite(existing, ' ', 6)).toBeNull()
    const w = nameWrite(existing, 'A name far longer than twenty', 7)
    expect(w).toEqual({ name: 'A name far longer th', updatedAt: 7 })
    clean(w)
  })
  it('settings are written by path, only the ones given', () => {
    const w = settingsWrite({ mute: true, haptics: undefined }, 3)
    expect(w).toEqual({ 'settings/mute': true, updatedAt: 3 })
    clean(w)
    expect(settingsWrite({ mute: false, haptics: true }, 4)).toEqual({ 'settings/mute': false, 'settings/haptics': true, updatedAt: 4 })
    expect(settingsWrite({}, 4)).toBeNull()
  })
  it('profileName trims and cuts to 20', () => {
    expect(profileName('  Ann ')).toBe('Ann')
    expect(profileName('x'.repeat(30))).toHaveLength(20)
  })
})
