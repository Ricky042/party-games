// Prey's part: you mint Priya a neuromod, she installs a tier, the Nightmare takes her, she names you her heir, and you
// install a tier of your own.
import { describe, expect, it } from 'vitest'
import { replay } from './replay'
import { PREY_RULES, PREY_SEED, PREY_TUTORIAL } from './botcPrey'
import { botcDeal } from './botcCore'

describe('the Prey tutorial', () => {
  const r = replay(PREY_TUTORIAL, PREY_RULES)
  it('deals the pinned table, with you as the Technician', () => {
    const st = botcDeal(PREY_SEED, 'prey')
    expect(st.players.sam.role).toBe('technician')
    expect(st.players.marcus.role).toBe('nightmare')
  })
  it('mints, installs, audits, and the Nightmare hunts the highest tier', () => {
    expect(r.at.dawn5.players.priya.neuromodCurrency).toBe(2)
    expect(r.at.band5.players.priya.installedTier).toBe(1)
    expect(r.at.dawn5b.nightInfoMap.sam).toMatchObject({ headline: 'Priya is at tier 1' })
    expect(r.at.dawn5b.players.priya.alive).toBe(false)
    expect(r.at.dawn5b.players.sam.alive).toBe(true)
  })
  it('leaves you her last neuromod, and you install a tier', () => {
    expect(r.at.day5b.players.sam.neuromodCurrency).toBe(2)
    expect(r.st.players.sam.installedTier).toBe(1)
  })
})
