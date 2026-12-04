// Age I: the cards drafted in the first Age, and the public orders on the board then.
// Recipes cost 1 to 3 and make 1.5 to 2. Apparatus cost 3 to 5 and make about 1 a turn, or a perk.
import { A, C, R } from './make'
import type { CrCard } from './types'

export const CR_AGE1: CrCard[] = [
  // Recipes
  R(1, 'bellows', 'Bellows', ['brewer'], { gold: 2 }, [{ make: { ember: 2 } }]),
  R(1, 'brine-still', 'Brine Still', ['core'], { gold: 1, tide: 1 }, [{ make: { tide: 1 } }, { if: { chain: 'tide' }, then: [{ make: { tide: 1 } }] }]),
  R(1, 'apprentice-notes', "Apprentice's Notes", ['core'], { gold: 2 }, [{ draw: 2 }]),
  R(1, 'hedge-clipping', 'Hedge Clipping', ['shop'], { gold: 1 }, [{ make: { bloom: 1 } }, { ease: 1 }]),
  R(1, 'sour-milk', 'Sour Milk', ['saboteur'], { gold: 1, bloom: 1 }, [{ make: { bloom: 1 } }, { spoil: { curdle: 1 } }]),
  R(1, 'alembic-drip', 'Alembic Drip', ['transmuter'], { gold: 2 }, [{ make: { gold: 1 } }, { convert: { n: 2 } }]),
  R(1, 'kindling', 'Kindling', ['brewer'], { gold: 1, ember: 1 }, [{ make: { ember: 1 } }, { if: { chain: 'ember' }, then: [{ draw: 1 }] }]),
  R(1, 'shop-tally', 'Shop Tally', ['shop'], { gold: 1, tide: 1 }, [{ make: { gold: 1, any: 1 } }, { if: { deliveredLastTurn: true }, then: [{ draw: 1 }] }]),
  R(1, 'tallow-taper', 'Tallow Taper', ['core'], { gold: 1, ember: 1 }, [{ make: { ember: 2 } }], 'Cheap light, cheaper smoke.'),
  R(1, 'wellspring-cup', 'Wellspring Cup', ['core'], { gold: 2 }, [{ make: { tide: 2 } }]),
  R(1, 'moss-poultice', 'Moss Poultice', ['shop'], { gold: 1, bloom: 1 }, [{ make: { bloom: 1, gold: 1 } }], 'Sold by the handful at the north gate.'),
  R(1, 'steeping-jar', 'Steeping Jar', ['brewer'], { gold: 1, tide: 1 }, [{ make: { tide: 1 } }, { keep: 1 }]),
  R(1, 'nettle-mash', 'Nettle Mash', ['brewer'], { gold: 2, bloom: 1 }, [{ make: { bloom: 1 } }, { if: { chain: 'bloom' }, then: [{ make: { bloom: 1 } }] }]),
  R(1, 'banked-coals', 'Banked Coals', ['brewer'], { gold: 1, ember: 1 }, [{ make: { ember: 1 } }, { if: { crucibleMin: 2 }, then: [{ make: { ember: 1 } }] }]),
  R(1, 'penny-tonic', 'Penny Tonic', ['shop'], { gold: 2 }, [{ make: { gold: 1, ember: 1 } }]),
  R(1, 'dockside-stall', 'Dockside Stall', ['shop'], { gold: 1, tide: 1 }, [{ make: { tide: 1, gold: 1 } }]),
  R(1, 'errand-runner', 'Errand Runner', ['shop'], { gold: 2 }, [{ draw: 1 }, { ease: 1 }], 'Knows every back door in the Guild Quarter.'),
  R(1, 'ledger-of-favours', 'Ledger of Favours', ['collector'], { gold: 2 }, [{ make: { any: 1 } }, { if: { reservePrivate: true }, then: [{ make: { gold: 1 } }] }]),
  R(1, 'pressed-specimen', 'Pressed Specimen', ['collector'], { gold: 1, bloom: 1 }, [{ make: { bloom: 1 } }, { if: { reservePrivate: true }, then: [{ make: { bloom: 1 } }] }]),
  R(1, 'litmus-strip', 'Litmus Strip', ['transmuter'], { gold: 1, tide: 1 }, [{ make: { tide: 1 } }, { convert: { n: 1 } }]),
  R(1, 'cinder-sieve', 'Cinder Sieve', ['transmuter'], { gold: 1, ember: 1 }, [{ make: { ember: 1 } }, { convert: { n: 1, ratio: [1, 2] } }], 'Shake it right and the ash comes out as something else.'),
  R(1, 'soot-pouch', 'Soot Pouch', ['saboteur'], { gold: 1, ember: 1 }, [{ make: { ember: 1 } }, { spoil: { sour: 1 } }]),
  R(1, 'brackish-splash', 'Brackish Splash', ['saboteur'], { gold: 2 }, [{ make: { tide: 1 } }, { spoil: { curdle: 1 } }]),
  R(1, 'mortar-and-pestle', 'Mortar and Pestle', ['core'], { gold: 1, any: 1 }, [{ make: { any: 1 } }, { if: { playedMin: 2 }, then: [{ make: { any: 1 } }] }]),
  // Apparatus
  A(1, 'copper-kettle', 'Copper Kettle', ['core'], { gold: 2, ember: 1 }, { start: [{ make: { ember: 1 } }] }),
  A(1, 'rain-barrel', 'Rain Barrel', ['brewer'], { gold: 2, tide: 1 }, { keep: 2 }),
  A(1, 'tasting-counter', 'Tasting Counter', ['shop'], { gold: 3 }, { after: { on: 'deliver', maxSize: 5, fx: [{ make: { gold: 2 } }] } }),
  A(1, 'wardstone-censer', 'Wardstone Censer', ['core'], { gold: 2, bloom: 1 }, { start: [{ make: { bloom: 1 } }], ward: 1 }),
  A(1, 'tide-wheel', 'Tide Wheel', ['core'], { gold: 2, tide: 1 }, { start: [{ make: { tide: 1 } }] }),
  A(1, 'clay-oven', 'Clay Oven', ['brewer'], { gold: 3, ember: 1 }, { start: [{ make: { ember: 1 } }], flavor: 'Never quite cold, even at dawn.' }),
  A(1, 'mash-tun', 'Mash Tun', ['brewer'], { gold: 3, tide: 1 }, { keep: 1, start: [{ if: { crucibleMin: 2 }, then: [{ make: { tide: 1 } }] }] }),
  A(1, 'herb-drying-rack', 'Herb Drying Rack', ['shop'], { gold: 3, bloom: 1 }, { tap: { pay: { gold: 1 }, fx: [{ make: { bloom: 2 } }] } }),
  A(1, 'pawnbrokers-till', "Pawnbroker's Till", ['shop'], { gold: 3 }, { start: [{ make: { gold: 1 } }], flavor: 'Every coin in it once belonged to someone else.' }),
  A(1, 'iron-lockbox', 'Iron Lockbox', ['collector'], { gold: 3 }, { reserve: 1, tap: { pay: { gold: 2 }, fx: [{ draw: 1 }] } }),
  A(1, 'sieve-tray', 'Sieve Tray', ['transmuter'], { gold: 3 }, { tap: { fx: [{ convert: { n: 2 } }] } }),
  A(1, 'blight-jar', 'Blight Jar', ['saboteur'], { gold: 2, bloom: 1 }, { after: { on: 'spoil', fx: [{ make: { bloom: 1 } }] } }),
  // Private Commissions
  C(1, 'apothecary-salve', "Apothecary's Salve", ['collector'], 'private', { ember: 2, bloom: 2 }),
  C(1, 'night-market-cordials', 'Night-Market Cordials', ['shop'], 'private', { ember: 1, tide: 1, bloom: 1 }),
  C(1, 'ferry-lanterns', 'Ferry Lanterns', ['brewer'], 'private', { ember: 2, tide: 2 }, { flavor: 'For the ferrymen who work the fog.' }),
  C(1, 'midwifes-tea', "Midwife's Tea", ['collector'], 'private', { bloom: 3, tide: 1 }),
  C(1, 'tinkers-solder', "Tinker's Solder", ['transmuter'], 'private', { ember: 1, tide: 1, bloom: 1, gold: 1 }),
  C(1, 'pickling-brine', 'Pickling Brine', ['shop'], 'private', { tide: 2, gold: 1 }),
  C(1, 'smugglers-tincture', "Smuggler's Tincture", ['saboteur'], 'private', { ember: 2, bloom: 1 }, { cond: { spoiledThisTurn: true }, bonus: 1 }),
  C(1, 'herbalists-sampler', "Herbalist's Sampler", ['collector'], 'private', { tide: 2, bloom: 2, ember: 1 }),
]

export const CR_PUBLIC1: CrCard[] = [
  C(1, 'bakery-ovens', 'Bakery Ovens', ['core'], 'public', { ember: 3, gold: 1 }),
  C(1, 'fountain-flush', 'Fountain Flush', ['core'], 'public', { tide: 2, bloom: 2, gold: 1 }),
  C(1, 'chandlers-wax', "Chandler's Wax", ['core'], 'public', { ember: 2, tide: 1, gold: 1 }),
  C(1, 'well-sweetening', 'Well Sweetening', ['shop'], 'public', { tide: 3, gold: 1 }, { flavor: 'The whole lane drinks from it, so the whole lane pays.' }),
  C(1, 'garden-tonic', 'Garden Tonic', ['shop'], 'public', { bloom: 3, gold: 2 }),
  C(1, 'smithy-quench', 'Smithy Quench', ['brewer'], 'public', { ember: 2, tide: 2, gold: 1 }),
  C(1, 'mourning-incense', 'Mourning Incense', ['collector'], 'public', { ember: 1, bloom: 2, gold: 1 }, { flavor: 'Burned for three nights, never two.' }),
  C(1, 'criers-throat-balm', "Crier's Throat Balm", ['transmuter'], 'public', { tide: 1, bloom: 2, gold: 2 }),
  C(1, 'tannery-dye', 'Tannery Dye', ['core'], 'public', { ember: 1, tide: 1, bloom: 1, gold: 1 }),
  C(1, 'lamplighters-ration', "Lamplighter's Ration", ['saboteur'], 'public', { ember: 2, bloom: 2, gold: 1 }),
]
