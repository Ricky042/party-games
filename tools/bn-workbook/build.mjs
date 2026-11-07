// The Blackest Night workbook (docs/games/dc-blackest-night.md, "The workbook"): a page with every card in a
// Blackest Night game, its picture, the graveyard counted, and the non-typal decks (archetypes.json) with their
// enablers, payoffs and options. Published as the artifact "Blackest Night Workbook"; rebuild and republish it with
// each patch.
//
//   node tools/bn-workbook/build.mjs      → tools/bn-workbook/out/index.html and out/art/*.webp
//
// It reads the cards from src/ through Vite (the real data, revised text and all), so it never goes stale by itself.
/* global console */
import { createServer } from 'vite'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../..')
const out = path.join(here, 'out')

const server = await createServer({ root, configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] } })
try {
  const load = p => server.ssrLoadModule(p)
  const { MAIN_DECK, SUPER_VILLAINS, SUPER_HEROES, PUNCH, VULNERABILITY, KICK, WEAKNESS } = await load('/src/data/dcCards.ts')
  const { BN_MAIN_DECK, BN_BACKS, BN_SUPER_VILLAINS, BN_HEROES, BN_REVISED_HEROES } = await load('/src/data/dcBnCards.ts')
  const { BN_REVISED, BN_REVISED_HERO_TEXT, revisedCard } = await load('/src/data/dcBnRevised.ts')
  const { artFile } = await load('/src/components/dc/artAliases.ts')

  // each Blackest Night card's role, from the data file's section comments
  const roles = {}
  let role = ''
  for (const l of fs.readFileSync(path.join(root, 'src/data/dcBnCards.ts'), 'utf8').split('export const BN_BACKS')[0].split('\n')) {
    const m = l.match(/^\s*\/\/ (Fill the graveyard|Come back from it|Benefit from it|Want to be there|Typal)/)
    if (m) role = m[1]
    const c = l.match(/c\('(bn\w+)'/)
    if (c) roles[c[1]] = role
  }

  const card = (c, set, printed) => {
    const r = BN_REVISED[c.id]
    const shown = set === 'base' ? revisedCard(c) : c
    return {
      id: c.id, name: c.name, type: c.type, cost: c.cost, vp: c.vp, copies: c.copies, text: shown.text, set,
      status: set === 'bn' ? 'new' : r ? 'revised' : 'printed',
      ...(set === 'base' && r && r.text !== c.text ? { printed: c.text } : {}),
      ...(set === 'base' && r?.firstAppearance ? { printedFa: c.firstAppearance } : {}),
      ...(shown.firstAppearance ? { firstAppearance: shown.firstAppearance } : {}),
      rise: !!(c.rise || r?.rise), attack: !!c.attack, defense: !!c.defense, superVillain: !!c.superVillain,
      ...(c.blBack ? { blBack: c.blBack } : {}), ...(c.blFront ? { blFront: c.blFront } : {}),
      ...(roles[c.id] ? { role: roles[c.id] } : {}),
      ...(artFile(c.id) ? { art: artFile(c.id) } : {}),
      ...(printed ? { printed } : {}),
    }
  }
  const hero = (h, set) => ({
    id: h.id, name: h.name, text: BN_REVISED_HERO_TEXT[h.id] ?? h.text, set,
    status: set === 'base' ? (BN_REVISED_HERO_TEXT[h.id] ? 'revised' : 'printed') : 'new',
    ...(BN_REVISED_HERO_TEXT[h.id] ? { printed: h.text } : {}),
    ...(artFile(h.id) ? { art: artFile(h.id) } : {}),
  })
  const data = {
    built: new Date().toISOString().slice(0, 10),
    main: [...MAIN_DECK.map(c => card(c, 'base')), ...BN_MAIN_DECK.map(c => card(c, 'bn'))],
    backs: BN_BACKS.map(c => card(c, 'bn')),
    sv: [...SUPER_VILLAINS.map(c => card(c, 'base')), ...BN_SUPER_VILLAINS.map(c => card(c, 'bn'))],
    heroes: [...SUPER_HEROES.map(h => hero(h, 'base')), ...BN_HEROES.map(h => hero(h, 'bn')), ...BN_REVISED_HEROES.map(h => hero(h, 'bnRevised'))],
    stacks: [PUNCH, VULNERABILITY, KICK, WEAKNESS].map(c => card(c, 'base')),
    archetypes: JSON.parse(fs.readFileSync(path.join(here, 'archetypes.json'), 'utf8')).archetypes,
    log: JSON.parse(fs.readFileSync(path.join(here, 'log.json'), 'utf8')).entries,
  }

  // every id the archetypes name must be a real card or hero
  const known = new Set([...data.main, ...data.backs, ...data.sv, ...data.heroes].map(c => c.id))
  const missing = data.archetypes.flatMap(a => [...a.heroes, ...(a.touch || []), ...(a.enablers || []), ...a.payoffs, ...a.related, ...a.superVillains, ...a.options.flatMap(o => o.cards)].filter(id => !known.has(id)).map(id => a.id + ': ' + id))
  if (missing.length) throw new Error('Unknown card ids in archetypes.json:\n' + missing.join('\n'))

  // proposals: a rework names a real card or hero, every deck is real, and a new name repeats nothing in the base set,
  // Justice League Dark or Blackest Night (the sets it's played with, #267)
  const proposals = JSON.parse(fs.readFileSync(path.join(here, 'proposals.json'), 'utf8'))
  const jld = await load('/src/data/dcJldCards.ts')
  const names = new Set([...data.main, ...data.backs, ...data.sv, ...data.heroes, ...jld.JLD_MAIN_DECK, ...jld.JLD_TRANSFORMED, ...jld.JLD_NEMESES, ...jld.JLD_CHARACTERS].map(c => c.name.toLowerCase()))
  const decks = new Set(data.archetypes.map(a => a.id))
  const bad = [...proposals.cards, ...proposals.heroes].flatMap(p => [
    ...(p.kind === 'rework' && !known.has(p.id) ? [`${p.id}: reworks a card that doesn't exist`] : []),
    ...(p.kind === 'new' && known.has(p.id) ? [`${p.id}: new, but the id is taken`] : []),
    ...(p.kind === 'new' && names.has(p.name.toLowerCase()) ? [`${p.name}: the name is already used`] : []),
    ...p.decks.filter(([d]) => !decks.has(d)).map(([d]) => `${p.id}: no deck ${d}`),
  ])
  for (const [id, [d]] of Object.entries(proposals.base?.keep ?? {})) {
    if (!known.has(id)) bad.push(id + ': kept, but no such card')
    if (!decks.has(d)) bad.push(id + ': no deck ' + d)
  }
  if (bad.length) throw new Error('proposals.json:\n' + bad.join('\n'))
  data.proposals = proposals

  fs.rmSync(out, { recursive: true, force: true })
  fs.mkdirSync(path.join(out, 'art'), { recursive: true })
  const arts = new Set([...data.main, ...data.backs, ...data.sv, ...data.heroes, ...data.stacks].map(c => c.art).filter(Boolean))
  for (const a of arts) fs.copyFileSync(path.join(root, 'public/dc-art', a + '.webp'), path.join(out, 'art', a + '.webp'))
  const page = fs.readFileSync(path.join(here, 'page.html'), 'utf8').replace('__DATA__', () => JSON.stringify(data).replace(/</g, '\\u003c'))
  fs.writeFileSync(path.join(out, 'index.html'), page)
  console.log(`out/index.html: ${data.main.length} main-deck cards, ${data.archetypes.length} archetypes, ${arts.size} pictures`)
} finally {
  await server.close()
}
