/* global console */
// Justice League Dark (DC Deck-Building Game): write src/data/dcJldCards.ts from the card text in docs/data/jld/.
// Run from the repo root: `node tools/dc-jld/cards.mjs`. The output is generated: change this script, not the file.
// Ids are the name in camelCase; a Nemesis or character whose name is also a card's gets its kind on the end
// (`zatannaZataraNemesis`, `deadmanCharacter`), and an id the base set already uses (a card's or a hero's, read from
// src/data/dcCards.ts) gets `Jld` (`punchJld`), so one lookup and one art folder serve both sets.

import { readFileSync, writeFileSync } from 'node:fs'

const IN = 'docs/data/jld'
const OUT = 'src/data/dcJldCards.ts'
const read = name => JSON.parse(readFileSync(`${IN}/${name}.json`, 'utf8'))
const cards = read('cards'), nemeses = read('nemeses'), characters = read('characters')

const camel = name => name
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’.!]/g, '')
  .split(/[^A-Za-z0-9]+/).filter(Boolean)
  .map((w, i) => i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase()).join('')
const TYPES = { Hero: 'hero', Villain: 'villain', 'Super Power': 'superPower', Equipment: 'equipment', Location: 'location', Starter: 'starter', Typeless: 'none' }
const typeOf = c => c.type === null ? 'weakness' : TYPES[c.type] ?? fail(`unknown type ${c.type} (${c.name})`)
function fail(msg) { throw new Error(msg) }
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const names = (text, list) => list.filter(n => new RegExp(`(^|[^A-Za-z])${escape(n)}(?![A-Za-z,])`).test(text))
const line = (text, re) => text.split('\n').find(l => re.test(l))

const BASE_IDS = new Set([...readFileSync('src/data/dcCards.ts', 'utf8').matchAll(/\b(?:c|sv|h)\('(\w+)'/g)].map(m => m[1]))
const cardIds = new Set(cards.map(c => camel(c.name)))
const unique = id => (BASE_IDS.has(id) ? id + 'Jld' : id)
const nemesisIds = new Set(nemeses.map(c => camel(c.name)))
// a character also gets its kind where a Nemesis has its name (John Constantine, Man-Bat)
const idOf = (name, kind) => unique(camel(name) + (kind && (cardIds.has(camel(name)) || (kind === 'Character' && nemesisIds.has(camel(name)))) ? kind : ''))

const transformedNames = cards.filter(c => c.subtype === 'Transformed').map(c => c.name)
const plainNames = cards.filter(c => c.subtype !== 'Transformed').map(c => c.name)
const characterNames = characters.map(c => c.name)

function card(c) {
  const text = c.text.split('\n').filter(l => !/^\(\w+ in Starter deck\.?\)$/.test(l)).join('\n')
  const out = { id: idOf(c.name), name: c.name, type: typeOf(c), cost: c.cost, vp: c.vp, copies: c.copies, text, edition: c.edition }
  if (/(^|\n)Defense:|Ongoing: Defense:/.test(text)) out.defense = true
  if (/Attack:/.test(text)) out.attack = true
  if (/(^|\n)Ongoing:/.test(text)) out.ongoing = true
  if (c.subtype === 'Transformed') out.transformed = true
  const tf = line(text, /Transform:/)
  if (tf && !out.transformed) {
    // Into a Transformed card, or Incantation's Mystic Ritual, or Vestments of Fate's Doctor Fate (a character)
    const found = [...names(tf, transformedNames), ...names(tf, ['Mystic Ritual']), ...names(tf, characterNames)]
    // Not the card itself, nor a name inside a longer one ("Wonder Woman" in "Witchmarked Wonder Woman")
    const into = found.filter(n => n !== c.name && !found.some(m => m !== n && m.includes(n)))
    if (!into.length) fail(`${c.name}: Transform names nothing`)
    out.transformsInto = into.map(n => characterNames.includes(n) && !cardIds.has(camel(n)) ? idOf(n, 'Character') : idOf(n))
  }
  const rv = line(text, /^Revert:/)
  if (rv) {
    const back = names(rv, plainNames)
    if (back.length !== 1) fail(`${c.name}: Revert names ${back.length} cards`)
    out.revertsTo = idOf(back[0])
  }
  const banner = line(text, /^(After|If) you (destroy|discard|Seal)[^.]*this card from any zone/)
  if (banner) out.afterBanner = banner
  return out
}

function nemesis(c) {
  const out = { ...card({ ...c, copies: 1 }), id: idOf(c.name, 'Nemesis'), superVillain: true, level: c.level }
  const fa = /First Appearance — Attack: (.*)/.exec(c.text)
  if (fa) out.firstAppearance = fa[1]
  const rw = /Reward: (.*)/.exec(c.text)
  if (rw) out.reward = rw[1]
  if (/^UNAVOIDABLE /.test(c.text)) out.unavoidable = true
  delete out.attack // the First Appearance is the attack; it isn't played as a card's Attack
  return out
}

const character = c => ({ id: idOf(c.name, 'Character'), name: c.name, text: c.text, edition: c.edition })

const STARTERS = ['Punch', 'Vulnerability', 'Incantation', 'Sealed Defense']
const main = cards.filter(c => c.subtype !== 'Transformed' && !['Starter', 'Typeless'].includes(c.type) && c.type !== null).map(card)
const transformed = cards.filter(c => c.subtype === 'Transformed').map(card)
const starters = STARTERS.map(n => card(cards.find(c => c.name === n) ?? fail(`no ${n}`)))
const ritual = card(cards.find(c => c.name === 'Mystic Ritual'))
const weakness = card(cards.find(c => c.type === null))
const villains = nemeses.map(nemesis).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
const chars = characters.map(character)

const all = [...main, ...transformed, ...starters, ritual, weakness, ...villains]
const dupes = all.map(c => c.id).filter((id, i, ids) => ids.indexOf(id) !== i)
if (dupes.length) fail('repeated ids: ' + dupes.join(', '))

const lit = v => typeof v === 'string' ? `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`
  : Array.isArray(v) ? `[${v.map(lit).join(', ')}]` : String(v)
const obj = o => `{ ${Object.entries(o).map(([k, v]) => `${k}: ${lit(v)}`).join(', ')} }`
const list = arr => arr.map(o => `  ${obj(o)},`).join('\n')

const ts = `// DC Deck-Building Game: Justice League Dark, every card as printed: the retail box, the Kickstarter cards and the
// promos. GENERATED by \`node tools/dc-jld/cards.mjs\` from docs/data/jld/*.json: change the script, not this file.
// Effects are code, in the rules (src/utils/dc/jldCards.ts), keyed by id. No id is also one of the base set's.

import type { JldCard, JldCharacter } from '../types/dc'

/** The main deck: ${main.reduce((n, c) => n + c.copies, 0)} cards, ${main.length} different, Kickstarter and promos included. */
export const JLD_MAIN_DECK: JldCard[] = [
${list(main)}
]

/** The Transformation Zone: ${transformed.reduce((n, c) => n + c.copies, 0)} cards, ${transformed.length} different, never bought, only gained by Transforming. */
export const JLD_TRANSFORMED: JldCard[] = [
${list(transformed)}
]

/** The Starters, with the box's copies (four players' worth). A starting deck is JLD_STARTING_DECK. */
export const JLD_STARTERS: JldCard[] = [
${list(starters)}
]

/** Each player's ten starting cards. */
export const JLD_STARTING_DECK: Record<string, number> = { punchJld: 6, vulnerabilityJld: 2, incantation: 1, sealedDefense: 1 }

export const MYSTIC_RITUAL: JldCard = ${obj(ritual)}
export const JLD_WEAKNESS: JldCard = ${obj(weakness)}

/** The Nemeses (Super-Villains), by level: a game draws its stack from these. */
export const JLD_NEMESES: JldCard[] = [
${list(villains)}
]

export const JLD_CHARACTERS: JldCharacter[] = [
${list(chars)}
]

const BY_ID = new Map<string, JldCard>([...JLD_MAIN_DECK, ...JLD_TRANSFORMED, ...JLD_STARTERS, MYSTIC_RITUAL, JLD_WEAKNESS, ...JLD_NEMESES]
  .map(card => [card.id, card]))

/** A card by id, or null (dcCard in dcCards.ts looks up both sets through this). */
export const jldCardOrNull = (id: string): JldCard | null => BY_ID.get(id) ?? null

export function jldCard(id: string): JldCard {
  const card = BY_ID.get(id)
  if (!card) throw new Error('Unknown Justice League Dark card: ' + id)
  return card
}

export function jldCharacter(id: string): JldCharacter {
  const character = JLD_CHARACTERS.find(x => x.id === id)
  if (!character) throw new Error('Unknown Justice League Dark character: ' + id)
  return character
}
`
writeFileSync(OUT, ts)
console.log(`${OUT}: ${main.length} main-deck cards, ${transformed.length} Transformed, ${villains.length} Nemeses, ${chars.length} characters`)
