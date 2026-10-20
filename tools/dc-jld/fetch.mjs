/* global console, fetch, setTimeout */
// Justice League Dark (DC Deck-Building Game): fetch every card's text from the fan database at
// cerberusdeckbuilding.com and write it to docs/data/jld/ as JSON. Run from the repo root: `node tools/dc-jld/fetch.mjs`.
// Card faces and art are not taken: names, numbers and text only.

import { mkdirSync, writeFileSync } from 'node:fs'

const SITE = 'https://cerberusdeckbuilding.com'
const SET = `${SITE}/official-sets/justice-league-dark?view=list&board=`
const OUT = 'docs/data/jld'

const get = async url => {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } })
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  return res.text()
}
const lines = html => html
  .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '')
  .replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '\n')
  .replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .split('\n').map(s => s.trim()).filter(Boolean)
const pause = () => new Promise(r => setTimeout(r, 250))

// The site's own tags under a card's text (Attack, Defense, Transform/Revert, Surge, ...): one or two words, no punctuation.
const isTag = s => /^[A-Z][A-Za-z]*(\/[A-Z][A-Za-z]*)?( [A-Z][a-z]+)?$/.test(s) && !/^(Otherwise|Discard|Draw a)/.test(s)
const isEnd = s => /^(Subtype:|Kickstarter$|Promo$|Appears in|References to|Referenced by)/.test(s)

function parse(L, kind) {
  const i = L.indexOf('← Back to search')
  const card = { name: L[i + 1], set: L[i + 2] }
  let k = i + 3
  if (kind === 'character') k++ // "Main Character"
  else {
    if (kind === 'nemesis') k++ // "Nemesis"
    if (L[k + 1] === 'Cost') card.type = null; else card.type = L[k++]
    card.cost = Number(L[k]); k += 2 // n, "Cost"
    card.vp = Number(L[k]); k += 2 // n, "VP"
    if (L[k + 1] === 'Copies') { card.copies = Number(L[k]); k += 2 } else card.copies = 1
  }
  const text = [], tags = []
  for (; k < L.length && !isEnd(L[k]); k++) (text.length && isTag(L[k]) ? tags : text).push(L[k])
  card.text = text.join('\n')
  card.tags = tags
  const sub = L.find(s => s.startsWith('Subtype:'))
  if (sub) card.subtype = sub.slice(9)
  const lvl = sub && /Level (\d)/.exec(sub)
  if (lvl) card.level = Number(lvl[1])
  card.edition = L.includes('Kickstarter') ? 'kickstarter' : L.includes('Promo') ? 'promo' : 'retail'
  return card
}

const boards = { cards: ['cards', 'card'], nemesis: ['nemesis', 'nemesis'], mc: ['characters', 'character'] }
const result = {}
for (const [board, [path, kind]] of Object.entries(boards)) {
  const list = await get(SET + board)
  const ids = [...new Set([...list.matchAll(new RegExp(`href="/${path}/(\\d+)`, 'g'))].map(m => Number(m[1])))].sort((a, b) => a - b)
  const out = []
  for (const id of ids) {
    out.push({ siteId: id, ...parse(lines(await get(`${SITE}/${path}/${id}`)), kind) })
    await pause()
  }
  result[board] = out
  console.log(`${board}: ${out.length} cards, ${out.reduce((n, c) => n + (c.copies ?? 1), 0)} copies`)
}

mkdirSync(OUT, { recursive: true })
writeFileSync(`${OUT}/cards.json`, JSON.stringify(result.cards, null, 1) + '\n')
writeFileSync(`${OUT}/nemeses.json`, JSON.stringify(result.nemesis, null, 1) + '\n')
writeFileSync(`${OUT}/characters.json`, JSON.stringify(result.mc, null, 1) + '\n')
const tags = new Set(Object.values(result).flat().flatMap(c => c.tags))
console.log('tags seen:', [...tags].join(', '))
