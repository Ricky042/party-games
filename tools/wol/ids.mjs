// Prints the War of Light ids missing a picture prompt, and prompts with no card (node tools/wol/ids.mjs).
/* global console */
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
const s = await createServer({ root: 'A:/BloodOnTheClocktower', configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] } })
const { WL_MAIN_DECK, WL_SUPER_VILLAINS, WL_HEROES, WL_BACKS } = await s.ssrLoadModule('/src/data/dcWolCards.ts')
const ids = [...WL_MAIN_DECK, ...WL_SUPER_VILLAINS, ...WL_BACKS, ...WL_HEROES].map(c => c.id)
const prompts = Object.keys(JSON.parse(readFileSync('tools/dc-art/prompts-wl.json', 'utf8')).cards).map(k => k.replace(/^hero:/, ''))
const p = new Set(prompts), c = new Set(ids)
console.log('cards', ids.length, 'prompts', prompts.length)
console.log('no prompt:', ids.filter(i => !p.has(i)).map(i => i + ' = ' + [...WL_MAIN_DECK, ...WL_SUPER_VILLAINS, ...WL_BACKS, ...WL_HEROES].find(x => x.id === i).name).join('\n  '))
console.log('no card:', prompts.filter(i => !c.has(i)).join(' '))
await s.close()
