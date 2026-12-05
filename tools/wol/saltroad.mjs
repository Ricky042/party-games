// The War of Light artifact's Saltroad tab (docs/games/dc-saltroad.md "The central document"): the set's lines, the
// Houses and their ring, the pairs, the keywords, the Caravan, the Masters with their Vows and Boons, the Calamities,
// every card, and the latest balance numbers (tools/wol/saltroadBalance.json, written by the sim, when there are any).
//   saltroadData(s, art): s is build.mjs's vite server (still open), art its picture lookup.
/* global URL */
import { existsSync, readFileSync } from 'node:fs'

export const SR_KEYWORDS = [
  ['Align N', 'If you have played this turn N or more cards of this card’s House (this one included), this also happens. Cards of a neighbouring House count half; round down. A pair card counts for both its Houses.', 'Every House'],
  ['Hitch', 'You may put this into your Caravan instead of playing it for its effect. Its Caravan line then works every turn it stays there.', 'Every Caravan card'],
  ['Caravan only', 'This can only be hitched, never played.', 'Every House'],
  ['Trail', 'If the card you played just before this one this turn is a Dunerunner card, this also happens.', 'Dunerunners'],
  ['Mirage N', 'Put N Mirages from the stack into your hand (cost 0, Dunerunner, +1 Water; back to the stack at the end of the turn).', 'Dunerunners'],
  ['Offer N', 'You may destroy a card from your hand or discard pile into your Tomb. If it cost N or more, this happens. “When you Offer” lines fire whatever it cost.', 'Embers'],
  ['Cache N', 'Move N of your Water onto one of your Caravan cards (at most 6 on a card). It keeps it until you Unearth.', 'Ledgers'],
  ['Unearth', 'Gain all the Water Cached on your Caravan cards. The cards stay in your Caravan.', 'Ledgers'],
  ['Raid / Ward', 'A Raid hits only foes with as much Legend as you or more, once each, and costs them one card at most: a Thirst, or a card from hand put on top of their deck. A Ward is discarded to stop it, and feeds your House.', 'Every House'],
]

export const SR_RULES_TEXT = [
  ['The Caravan.', 'Five camels in front of you. Hitch a Caravan card instead of playing it: it gives nothing now, and its Caravan line works every turn. A full Caravan sends one card away to your discard pile. Wardens get more camels (7 at most).'],
  ['Omens and Legend.', 'Omens come from Align lines, Caravan lines, a Vow kept and once-a-turn lines, never from draw. Once a turn, Inscribe 3 / 5 / 7 Omens for 1 / 2 / 3 Legend. Water never buys Legend, and Water left at the end of a turn is lost.'],
  ['Calamities.', 'Each costs Water plus an Omen toll. Beat one and keep it as a trophy (its printed Legend) or a weapon (1 Legend, into your deck).'],
  ['Less luck.', 'Stash one card from your hand for next turn. Reserve a Bazaar card (at most 2) and buy it later. The Road’s next card and the next Calamity are face up.'],
  ['The Sands Hold.', 'An empty deck draws nothing until your clean-up: no reshuffle in the middle of a turn.'],
  ['Masters.', 'Each Caravan Master has a Vow on their House’s engine. Keep it and their Boon unlocks for good, with +1 Omen.'],
]

export async function saltroadData(s, art) {
  const C = await s.ssrLoadModule('/src/data/dcSaltroadCards.ts')
  const houseName = h => C.SR_HOUSES[h]?.name ?? h
  const keywordsOf = c => {
    const t = c.text, k = []
    if (c.wl?.caravanOnly) k.push('Caravan only'); else if (c.wl?.caravan) k.push('Hitch')
    for (const [re, w] of [[/Align \d/, 'Align'], [/Trail —/, 'Trail'], [/Mirage \d/, 'Mirage'], [/Offer( \d)?/, 'Offer'], [/Cache \d/, 'Cache'], [/Unearth/, 'Unearth'], [/Raid:/, 'Raid'], [/Ward —/, 'Ward'], [/Omen/, 'Omens']]) if (re.test(t)) k.push(w)
    return k
  }
  const card = c => ({
    id: c.id, name: c.name, type: c.type, cost: c.cost, vp: c.vp ?? 0, copies: c.copies ?? 1, text: c.text,
    house: c.wl?.colour ?? '', pair: c.wl?.pair ?? '', keywords: keywordsOf(c), art: art(c.id),
  })
  const balancePath = new URL('./saltroadBalance.json', import.meta.url)
  const balance = existsSync(balancePath) ? JSON.parse(readFileSync(balancePath, 'utf8')) : null
  const deck = C.SR_MAIN_DECK
  return {
    title: 'Saltroad',
    lede: 'Our own world on the War of Light engine: mythic desert caravans. Build a Caravan of cards that work every turn, gather Omens, Inscribe them into Legend, and beat the Calamities as they rise. A prototype: the whole Road below, 180 designs; the Calamities’ passives come next.',
    rules: SR_RULES_TEXT,
    keywords: SR_KEYWORDS,
    ring: C.SR_RING.map(h => ({ id: h, name: houseName(h), short: C.SR_HOUSES[h].short, people: C.SR_HOUSES[h].people })),
    cards: deck.map(card),
    stacks: [C.SR_RATION, C.SR_DUST, C.SR_THIRST, C.SR_WATERSKIN, C.SR_MIRAGE].map(card),
    masters: C.SR_MASTERS.map(m => ({ id: m.id, name: m.name, house: m.wl.colour, vow: m.vow.text, boon: m.boon, art: art(m.id) || art(m.cmd) })),
    calamities: C.SR_CALAMITIES.map(c => ({ ...card(c), toll: c.wl?.toll ?? 0, rising: c.firstAppearance ?? '', risen: c.wl?.risen ?? '' })),
    stats: { designs: deck.length, copies: deck.reduce((n, c) => n + (c.copies ?? 1), 0), calamitiesInGame: C.SR_CALAMITIES_IN_GAME },
    balance,
  }
}
