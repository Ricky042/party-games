// What a Rework card face draws (README §2), from the card and, when it's drawn for a player or a turn, from the room:
// its source and pips, both faces of a Transform card, Training counters, Mods, the price now, the ↻ tab, Rampage.
import type { DcCard, DcState, RwSource } from '../../../types/dc'
import type { CardFaceData, RwFaceData } from '../types'
import { dcCard } from '../../../data/dcCards'
import { ART_IMAGES } from '../artImages'
import { baseId, cardOf } from '../../../utils/dcLogic'
import { countersOn, frontInst, modsOn, packPriceParts, pipsPlayed, powerMade, transformCost } from '../../../utils/dc/rework'
import { rwPipSources } from '../../../data/dcRwCards'

const SUBS = new Set(['hero', 'villain', 'equipment', 'superPower', 'location', 'starter', 'weakness'])

/** The parts of a face that come with the card itself. Punch, Vulnerability, Kick and Weakness (the base set's own
 *  cards) are Colourless. */
export function rwStatic(c: DcCard): RwFaceData {
  const r = c.rw
  const src = (r ? (Array.isArray(r.source) ? r.source : [r.source]) : ['colourless']) as RwFaceData['src']
  const sub = (SUBS.has(c.type) ? c.type : 'starter') as RwFaceData['sub']
  const out: RwFaceData = { src, sub }
  if (r?.pips) {
    const bridge = Array.isArray(r.source) ? r.source : null
    out.pips = { n: r.pips, src: (r.pipSource ?? (bridge ? bridge[0] : r.source)) as RwSource, ...(bridge && !r.pipSource ? { hybrid: bridge } : {}) }
  }
  if (r?.front) out.back = dcCard(r.front).name
  if (r?.transform) out.tf = { cost: r.transform.cost, to: dcCard(r.transform.to).name }
  if (r?.rarity === 'backstory') out.backstory = true
  if (r?.deploy) out.kept = 'deploy'
  else if (r?.ritual) out.kept = 'ritual'
  if (ART_IMAGES.has(c.id)) out.art = true
  return out
}

const RAMPAGE = /"op":"rampage","x":(\d+)/

/** A face as `pid` has it now: counters and Mods on the card. `place`: 'pack' adds the price now; 'play' (in play this
 *  turn) the Rampage meter; 'hand' the ↻ tab of a Transform card that can flip as it's played (its cost made). */
export function rwLive(st: DcState, pid: string, inst: string, face: CardFaceData, place?: 'pack' | 'play' | 'hand'): CardFaceData {
  const c = cardOf(inst)
  const data: RwFaceData = { ...(face.rw ?? rwStatic(c)) }
  const p = st.players[pid]
  if (p) {
    const n = countersOn(p, inst)
    if (n) data.counters = n
    const mods = modsOn(p, inst)
    if (mods.length) data.mods = mods.map(m => { const mc = dcCard(baseId(m)); return { name: mc.name, text: mc.text.replace(/^Mod\.\s*/, '') } })
  }
  const t = st.turn
  if (place === 'pack' && t) {
    const pr = packPriceParts(st, inst)
    data.price = pr
    const played = pipsPlayed(st)
    if (c.rw?.pips && rwPipSources(c).some(s => played.has(s))) data.lit = true
  }
  if (place === 'hand' && t && t.pid === pid) {
    const cost = transformCost(st, pid, inst)
    if (cost !== null) data.flip = { cost, ready: cost <= t.power }
  }
  if (place === 'play' && t && t.pid === pid) {
    const m = RAMPAGE.exec(JSON.stringify(c.rw?.fx ?? []))
    if (m) data.rampage = { x: Number(m[1]), now: powerMade(st) }
  }
  return { ...face, rw: data }
}

/** The front instance's counters follow a card through flips: the face that's up now. */
export const upFace = (inst: string) => frontInst(inst)
