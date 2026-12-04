// Age III: Recipes cost 4 to 6; the biggest orders.
import { A, C, R } from './make'
import type { CrCard } from './types'

export const CR_AGE3: CrCard[] = [
  // Recipes
  R(3, 'grand-tincture', 'Grand Tincture', ['brewer'], { gold: 4, any: 2 }, [{ make: { any: 2 } }, { if: { playedMin: 4 }, then: [{ make: { any: 2 } }] }]),
  R(3, 'quicksilver', 'Quicksilver', ['transmuter'], { gold: 3, tide: 1 }, [{ convert: { n: 'all' } }, { make: { gold: 1 } }]),
  R(3, 'rot-vial', 'Rot Vial', ['saboteur'], { gold: 3, bloom: 1 }, [{ make: { bloom: 2 } }, { spoil: { curdle: 2, sour: 1 } }]),
  R(3, 'phoenix-ash', 'Phoenix Ash', ['brewer'], { gold: 3, ember: 2 }, [{ make: { ember: 3 } }, { if: { chain: 'ember' }, then: [{ make: { ember: 1 } }] }], 'Swept from a hearth that has not gone out in a hundred years.'),
  R(3, 'abyssal-brine', 'Abyssal Brine', ['brewer'], { gold: 3, tide: 2 }, [{ make: { tide: 3 } }, { keep: 2 }]),
  R(3, 'midsummer-mash', 'Midsummer Mash', ['brewer'], { gold: 3, bloom: 2 }, [{ make: { bloom: 3 } }, { if: { playedMin: 3 }, then: [{ make: { bloom: 1 } }] }]),
  R(3, 'evergreen-elixir', 'Evergreen Elixir', ['core'], { gold: 3, bloom: 1 }, [{ make: { bloom: 2, any: 1 } }]),
  R(3, 'storm-glass', 'Storm Glass', ['core'], { gold: 3, tide: 1 }, [{ make: { tide: 2, ember: 1 } }], 'Cloudy means rain. Crystals mean worse.'),
  R(3, 'hearthfire-cordial', 'Hearthfire Cordial', ['core'], { gold: 3, ember: 1 }, [{ make: { ember: 2, bloom: 1 } }]),
  R(3, 'royal-warrant', 'Royal Warrant', ['shop'], { gold: 4 }, [{ make: { gold: 2, any: 1 } }, { ease: 1 }]),
  R(3, 'guild-dividend', 'Guild Dividend', ['shop'], { gold: 4, bloom: 1 }, [{ make: { gold: 1, bloom: 2 } }, { if: { deliveredLastTurn: true }, then: [{ make: { any: 1 } }] }]),
  R(3, 'closing-bell', 'Closing Bell', ['shop'], { gold: 4 }, [{ make: { ember: 1, tide: 1, gold: 1 } }, { ease: 2 }], 'Last orders, and the prices drop.'),
  R(3, 'secret-formulary', 'Secret Formulary', ['collector'], { gold: 3, bloom: 1 }, [{ make: { any: 2 } }, { if: { reservePrivate: true }, then: [{ make: { any: 2 } }] }]),
  R(3, 'masters-codex', "Master's Codex", ['collector'], { gold: 6 }, [{ draw: 3 }]),
  R(3, 'the-great-work', 'The Great Work', ['transmuter'], { gold: 4, any: 2 }, [{ make: { any: 2 } }, { convert: { n: 'all' } }], 'Every alchemist claims to be close.'),
  R(3, 'aqua-regia', 'Aqua Regia', ['transmuter'], { gold: 3, tide: 1 }, [{ make: { tide: 2 } }, { convert: { n: 2, ratio: [2, 3] } }]),
  R(3, 'wormwood-cloud', 'Wormwood Cloud', ['saboteur'], { gold: 3, ember: 1 }, [{ make: { ember: 2 } }, { spoil: { curdle: 1, sour: 2 } }]),
  R(3, 'black-tide', 'Black Tide', ['saboteur'], { gold: 4, tide: 1 }, [{ make: { tide: 2 } }, { spoil: { curdle: 2 } }]),
  // Apparatus
  A(3, 'silver-seal', 'Silver Seal', ['core'], { gold: 4 }, { start: [{ make: { gold: 1, any: 1 } }], ward: 2 }),
  A(3, 'athanor', 'Athanor', ['brewer'], { gold: 4, ember: 2 }, { start: [{ make: { ember: 1 } }], keep: 2, flavor: 'The furnace that tends itself.' }),
  A(3, 'tidal-mill', 'Tidal Mill', ['core'], { gold: 4, tide: 1 }, { start: [{ make: { tide: 1, any: 1 } }] }),
  A(3, 'hanging-gardens', 'Hanging Gardens', ['shop'], { gold: 4, bloom: 1 }, { start: [{ make: { bloom: 1 } }], after: { on: 'deliver', fx: [{ make: { gold: 1 } }] } }),
  A(3, 'assayers-vault', "Assayer's Vault", ['collector'], { gold: 5 }, { reserve: 2, ward: 1, start: [{ make: { gold: 1 } }] }),
  A(3, 'philosophers-furnace', "Philosopher's Furnace", ['transmuter'], { gold: 4, any: 1 }, { start: [{ make: { gold: 1 } }], tap: { fx: [{ convert: { n: 'all' } }] } }),
  A(3, 'plague-doctors-mask', "Plague Doctor's Mask", ['saboteur'], { gold: 4, bloom: 1 }, { after: { on: 'spoil', fx: [{ make: { any: 2 } }] } }),
  A(3, 'miasma-flue', 'Miasma Flue', ['saboteur'], { gold: 4, ember: 1 }, { tap: { pay: { ember: 1 }, fx: [{ spoil: { curdle: 1, sour: 1 } }] }, flavor: 'Pointed, by sheer coincidence, at the shop across the street.' }),
  // Private Commissions
  C(3, 'dukes-elixir', "The Duke's Elixir", ['brewer'], 'private', { ember: 4, tide: 4, bloom: 3, gold: 1 }),
  C(3, 'counterfeit-seal', 'Counterfeit Seal', ['saboteur'], 'private', { ember: 2, gold: 2 }, { cond: { spoiledThisTurn: true }, bonus: 1 }),
  C(3, 'kiln-masterwork', 'Kiln Masterwork', ['brewer'], 'private', { ember: 6, tide: 2 }),
  C(3, 'admiralty-contract', 'Admiralty Contract', ['brewer'], 'private', { tide: 6, ember: 3, gold: 1 }),
  C(3, 'elixir-of-spring', 'Elixir of Spring', ['brewer'], 'private', { bloom: 7, tide: 3, ember: 1, gold: 1 }, { flavor: 'One sip and the old orchard flowers twice.' }),
  C(3, 'merchant-princes-order', "Merchant Prince's Order", ['shop'], 'private', { gold: 4, ember: 2, bloom: 2 }),
  C(3, 'guild-provisioning', 'Guild Provisioning', ['shop'], 'private', { gold: 3, tide: 3, bloom: 2 }),
  C(3, 'heirloom-perfume', 'Heirloom Perfume', ['collector'], 'private', { bloom: 5, tide: 3 }),
  C(3, 'royal-apothecary-seal', "Royal Apothecary's Seal", ['collector'], 'private', { ember: 3, tide: 3, bloom: 3, gold: 1 }),
  C(3, 'twin-flame-tonic', 'Twin-Flame Tonic', ['collector'], 'private', { ember: 5, bloom: 4 }),
  C(3, 'universal-solvent', 'Universal Solvent', ['transmuter'], 'private', { ember: 2, tide: 2, bloom: 2, gold: 2 }, { flavor: 'The trouble is finding a flask to keep it in.' }),
  C(3, 'transmutation-thesis', 'Transmutation Thesis', ['transmuter'], 'private', { ember: 3, tide: 3, bloom: 3 }),
  C(3, 'poisoners-masterpiece', "Poisoner's Masterpiece", ['saboteur'], 'private', { bloom: 5, ember: 3 }, { cond: { spoiledThisTurn: true }, bonus: 1 }),
  C(3, 'forged-guild-ledger', 'Forged Guild Ledger', ['saboteur'], 'private', { tide: 4, ember: 3, gold: 2 }),
  C(3, 'coronation-banquet', 'Coronation Banquet', ['brewer', 'collector'], 'private', { ember: 3, tide: 3, bloom: 3, gold: 2 }),
  C(3, 'eternal-lamp', 'Eternal Lamp', ['core'], 'private', { ember: 4, tide: 4 }),
]

export const CR_PUBLIC3: CrCard[] = [
  C(3, 'cathedral-glass', 'Cathedral Glass', ['core'], 'public', { ember: 4, tide: 3, bloom: 3, gold: 2 }),
  C(3, 'harvest-festival', 'Harvest Festival', ['core'], 'public', { bloom: 5, gold: 3, tide: 1 }),
  C(3, 'breakwater-caulking', 'Breakwater Caulking', ['core'], 'public', { tide: 5, ember: 2, gold: 1 }),
  C(3, 'plague-year-stores', 'Plague-Year Stores', ['collector'], 'public', { bloom: 4, tide: 3, gold: 2 }, { flavor: 'Bought in the good years, opened in the bad.' }),
  C(3, 'bell-foundry-contract', 'Bell Foundry Contract', ['brewer'], 'public', { ember: 5, tide: 2, gold: 2 }),
  C(3, 'university-endowment', 'University Endowment', ['core'], 'public', { ember: 3, tide: 3, bloom: 3, gold: 1 }),
  C(3, 'market-day-glut', 'Market-Day Glut', ['shop'], 'public', { bloom: 3, ember: 2, gold: 3 }),
  C(3, 'canal-lock-sealant', 'Canal Lock Sealant', ['transmuter'], 'public', { ember: 3, tide: 4, gold: 1 }),
  C(3, 'midwinter-fair', 'Midwinter Fair', ['shop'], 'public', { ember: 3, bloom: 4, gold: 2 }),
  C(3, 'grand-exposition', 'Grand Exposition', ['brewer'], 'public', { ember: 3, tide: 3, bloom: 4, gold: 2 }),
]
