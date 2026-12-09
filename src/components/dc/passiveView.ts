import { wlbSvPriceNow, wlbSvReigns } from '../../utils/dc/wol'
// War of Light's Super-Villain passives on the screen (the passive draft, lab only: the user, 2026-11-28, "the visuals of the
// passives were kind of mid, it was sort of hard to tell what was going on"). Pure: state in, words out.
// - passiveBanner: the strip under the player strip while a passive is active: the villain, the passive's name, one live line
//   and a count.
// - passiveMoments: the beats when a passive hits someone, from new log entries (and, for the Butcher and the Anti-Monitor,
//   which log nothing of their own, from what changed between two states).
// - passiveIntro: the card that explains a villain's passive when he turns face up.
import type { DcLogEntry, DcState } from '../../types/dc'
import { baseId, cardOf } from '../../utils/dc/core'
import { WL_RULES } from '../../utils/dc/wol'
import { cardColours, passiveChips, passiveKindOf, passiveNum, wolAmHealth, wolAmMax, wolMade, wolShareTo, wolLeftSeat, wolPassive, wolRightSeat, wolStolenFrom, wolTantrumPick, zahirHouses } from '../../utils/dc/wolPassives'
import { bnMem } from '../../utils/dc/bn'
import { srOn } from '../../utils/dc/saltroad'
import { WLB_RULES } from '../../utils/dc/wolbRules'
import type { WlCorps } from './wlLook'
import { SALT_WORDS } from './tokens'

/** Each passive's name, by its id (wolPassive). */
export const PASSIVE_NAME: Record<string, string> = {
  nekron: 'THE OPEN GRAVES', butcher: 'FEED THE BEAST', atrocitus: 'BLOOD PLAGUE', superboyPrime: 'TANTRUM', agentOrange: 'THE HOARD',
  antiMonitor: 'RAID BOSS', parallax: 'POSSESSION', krona: 'THE SHARED CLOCK', relic: 'DRAINING THE SPECTRUM', volthoom: 'STOLEN RINGS',
  // War of Light Balanced's eighteen (src/data/wolbVillains.ts), by card id
  wlbSvPsychoPirate: 'EMOTION CONTROL', wlbSvRanx: 'THE SENTIENT CITY', wlbSvSinestro: 'A SHORT HAND',
  wlbSvAbraKadabra: 'SLEIGHT OF HAND', wlbSvGrodd: 'MIND CONTROL', wlbSvBrainiac: 'THE BOTTLED CITIES',
  wlbSvBlackHand: 'DEATH’S TOUCH', wlbSvBlackRacer: 'THE FINAL RACE', wlbSvDarkseid: 'OMEGA TOLL',
  wlbSvLobo: 'THE LAST CZARNIAN', wlbSvDoomsday: 'RAGE UNLEASHED', wlbSvTrigon: 'THE BLOOD PRICE',
  wlbSvKanjarRo: 'THE WILL TAX', wlbSvCyborgSuperman: 'THE MACHINE MIND', wlbSvControllers: 'STANDSTILL',
  wlbSvVandalSavage: 'ETERNAL LIFE', wlbSvEclipso: 'THE DEAD STAY DEAD', wlbSvLexLuthor: 'THE PRICE OF POWER',
}
/** The banner's one live line for each Balanced villain (his "While on top" line, short); a villain not here falls back to that line on his card. */
const WLB_LINE: Record<string, (st: DcState) => string> = {
  wlbSvPsychoPirate: () => 'Your turn starts: a random card from your hand is discarded, then draw 1',
  wlbSvRanx: () => `Every Battery holds ${WLB_RULES.ranxSlots} Constructs, not ${WLB_RULES.constructSlots}`,
  wlbSvSinestro: () => `Your new hand is ${WLB_RULES.sinestroHand} cards, not 5`,
  wlbSvAbraKadabra: () => 'Cards you buy from the Line-Up go on top of your deck',
  wlbSvGrodd: () => 'Your turn starts: a card from your hand to your deck’s top, then surveil 2',
  wlbSvBrainiac: st => { const n = st.wlbBottle?.length ?? 0; return n ? `${n} of ${WLB_RULES.brainiacMax} bottled under him · beat him to take them` : `Swept cards costing ${WLB_RULES.brainiacCost}+ are bottled under him` },
  wlbSvBlackHand: () => '1st card you play from your pile each turn: +1 Power, surveil 1',
  wlbSvBlackRacer: () => 'The oldest card swept each turn is destroyed, not recycled',
  wlbSvDarkseid: () => 'Your turn starts: discard a card',
  wlbSvLobo: () => 'Your turn starts: Entomb 3',
  wlbSvDoomsday: () => 'Every Ember goes off twice',
  wlbSvTrigon: () => `Beat him and destroy ${WLB_RULES.trigonDestroy} cards from your hand or pile too`,
  wlbSvKanjarRo: () => `Spending Will costs ${WLB_RULES.kanjarTax} more`,
  wlbSvCyborgSuperman: () => '1st Construct you play each turn: +1 Power, +1 Will',
  wlbSvControllers: () => 'The Line-Up does not move on at the end of a turn',
  wlbSvVandalSavage: () => 'Your turn starts: Resurrect 2',
  wlbSvEclipso: () => 'Nothing comes back: no Undying, no Resurrect, no Ember return',
  wlbSvLexLuthor: () => `Victory Points cost ${WLB_RULES.lexVp} more`,
}
/** A Balanced villain's "While on top" line, as printed on his card. */
const onTopLine = (sv: string): string => (cardOf(sv).text.split('\n').find(l => l.startsWith('While on top: ')) ?? '').replace(/^While on top: /, '')
/** What a Super-Villain's tile shows as small chips: his Reign or wear (Balanced) and what his passive is counting. */
export function svChips(st: DcState, withPassive: boolean): { text: string; warn?: boolean }[] {
  const r = wlbSvReigns(st), worn = wlbSvPriceNow(st) !== null ? st.wlbSvWear ?? 0 : 0
  return [...(r > 0 ? [{ text: `REIGNS ${r}`, warn: true }] : worn > 0 ? [{ text: `WORN −${worn}` }] : []), ...(withPassive ? passiveChips(st) : [])]
}
/** The villain's short name for the banner (Atrocitus Unbound reads ATROCITUS). */
const SHORT: Record<string, string> = { atrocitus: 'ATROCITUS', antiMonitor: 'ANTI-MONITOR', superboyPrime: 'SUPERBOY-PRIME', butcher: 'THE BUTCHER', wlbSvRanx: 'RANX' }
/** Saltroad: each Calamity's passive's name, by its card id (the engine's kind is shared with a War of Light villain). */
export const SR_PV: Record<string, string> = {
  srcSphinx: 'THE RIDDLE', srcGhulrath: 'THE SWALLOWED ROAD', srcThirstMother: 'BLOOD OF THE WELL', srcGluttonSands: 'THE GLUTTONY',
  srcSethakar: 'OPEN TOMBS', srcTollDjinn: 'THE TOLL', srcZahir: 'BRASS DISCOUNT', srcHathrax: 'SUN-EATER', srcUlQamar: 'THE MIRAGE CITY',
  srcSimoom: 'STORM THAT WALKS',
}
/** Saltroad's words for a line written in the engine's (whole words; the villain's "him" is a Calamity's "it"). Read from
 *  the game, not the skin on screen. */
const SALT_MORE: Record<string, string> = {
  VP: 'Legend', WEAKNESS: 'THIRST', CRYPTS: 'TOMBS', HIM: 'IT', Weaknesses: 'Thirst', Crypts: 'Tombs', commander: 'Boon', commanders: 'Boons', him: 'it', he: 'it', He: 'It', his: 'its', His: 'Its',
}
const SALT_RE = (() => {
  const keys = [...Object.keys(SALT_WORDS), ...Object.keys(SALT_MORE)].sort((a, b) => b.length - a.length)
  return new RegExp(`(?<![\\w-])(${keys.map(k => k.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')).join('|')})(?![\\w-])`, 'g')
})()
const salt = (st: DcState, s: string) => (srOn(st) ? s.replace(SALT_RE, k => SALT_MORE[k] ?? SALT_WORDS[k] ?? k) : s)
/** The villain's name as a line says it: the Calamity's own in Saltroad. */
const svName = (st: DcState, sv: string | undefined, plain: string) => (srOn(st) && sv ? cardOf(sv).name : plain)

export interface PassiveBanner {
  pv: string
  /** the Super-Villain's instance */
  sv: string
  corps: WlCorps
  /** KRONA */
  title: string
  /** THE SHARED CLOCK */
  passive: string
  /** what it's doing now, one line */
  line: string
  /** the live count in the box on the right */
  count?: { text: string; label: string; warn?: boolean }
  /** Relic: the colours gone dark */
  dots?: string[]
  /** Volthoom: the commander mark in place of a count */
  cmd?: boolean
}

export interface PassiveMoment {
  /** unique: the log entry or the change it came from */
  key: string
  pv: string
  sv: string
  corps: WlCorps
  shout: string
  line: string
  /** a big stamp on the right (−5, 12, +3) */
  big?: string
  dots?: string[]
}

const colourName = (c: string) => c.charAt(0).toUpperCase() + c.slice(1)
const corpsOf = (sv: string): WlCorps => (cardOf(sv).wl?.colour ?? 'black') as WlCorps
const nameOf = (st: DcState, id: string | undefined) => (id && st.players[id]?.name) || ''
/** 'You' for me, else the name */
const who = (st: DcState, me: string, id: string | undefined) => (id === me ? 'You' : nameOf(st, id))
/** 'your' for me, else "Sam's" */
const whose = (st: DcState, me: string, id: string | undefined) => (id === me ? 'your' : nameOf(st, id) + '’s')
const isWeakness = (c: string) => cardOf(c).type === 'weakness'

/** The Anti-Monitor's Raid Boss: who has struck him for how much, most first (seat order breaks ties), for his card's
 *  detail view (the user, 2026-11-30: "i need a way to see who has dealt how much damage to him"). */
export interface AmRow { id: string; name: string; dmg: number; me: boolean }
/** The same list as rows, most damage first, for the board on his card. */
export function amDamageRows(st: DcState, me: string): AmRow[] {
  const d = st.wlDamage ?? {}
  const ids = st.seatOrder.filter(id => st.players[id] && !st.kicked?.includes(id) && (d[id] ?? 0) > 0)
  return [...ids].sort((a, b) => d[b] - d[a] || st.seatOrder.indexOf(a) - st.seatOrder.indexOf(b)).map(id => ({ id, name: who(st, me, id), dmg: d[id], me: id === me }))
}

/** Agent Orange's The Hoard: the cards under him and whose each was, in the order taken (Saltroad's swallowed cards are the
 *  Road's), for his card's detail view. */
export interface AoRow { inst: string; name: string; cost: number | null; from: string; me: boolean }
export function aoHoardRows(st: DcState, me: string): AoRow[] {
  const from = st.wlHoardFrom ?? []
  return (st.wlHoard ?? []).map((inst, i) => {
    const o = from[i]
    const c = cardOf(inst)
    return { inst, name: c.name, cost: c.type === 'weakness' ? null : c.cost, from: o === '_road' ? 'The Road' : o === me ? 'You' : nameOf(st, o) || '?', me: o === me }
  })
}

export function amDamageLine(st: DcState, me: string): string {
  const d = st.wlDamage ?? {}
  const ids = st.seatOrder.filter(id => st.players[id] && !st.kicked?.includes(id) && (d[id] ?? 0) > 0)
  if (!ids.length) return 'Damage dealt: no one has struck him yet.'
  const rows = [...ids].sort((a, b) => d[b] - d[a] || st.seatOrder.indexOf(a) - st.seatOrder.indexOf(b))
  return 'Damage dealt: ' + rows.map(id => `${who(st, me, id)} ${d[id]}`).join(' · ')
}

/** The banner while a passive is active; null when none is (not War of Light, face down, none left). In Saltroad it says
 *  the Calamity's name, its passive's and Saltroad's words. */
export function passiveBanner(st: DcState, me: string): PassiveBanner | null {
  const b = bannerOf(st, me)
  if (!b || !srOn(st)) return b
  return { ...b, line: salt(st, b.line), ...(b.count ? { count: { ...b.count, label: salt(st, b.count.label) } } : {}) }
}
function bannerOf(st: DcState, me: string): PassiveBanner | null {
  const pv = wolPassive(st)
  if (!pv) return null
  const sv = st.superVillains[0]
  const sr = srOn(st)
  const base = { pv, sv, corps: corpsOf(sv), title: sr ? cardOf(sv).name.toUpperCase() : SHORT[pv] ?? cardOf(sv).name.toUpperCase(), passive: (sr ? SR_PV[baseId(sv)] : PASSIVE_NAME[pv]) ?? '' }
  const t = st.turn
  const turnWho = t ? who(st, me, t.pid) : ''
  // War of Light Balanced: a villain's own line, and his Reign (or what he has bottled) in the box on the right
  if (pv.startsWith('wlbSv')) {
    const r = wlbSvReigns(st)
    const bottled = pv === 'wlbSvBrainiac' ? st.wlbBottle?.length ?? 0 : 0
    return { ...base, line: WLB_LINE[pv]?.(st) || onTopLine(sv),
      ...(bottled ? { count: { text: `${bottled}/${WLB_RULES.brainiacMax}`, label: 'BOTTLED', warn: bottled >= WLB_RULES.brainiacMax } } : r > 0 ? { count: { text: String(r), label: 'REIGNS', warn: true } } : {}) }
  }
  switch (pv) {
    case 'nekron': {
      const n = st.seatOrder.reduce((k, id) => k + (st.players[id]?.crypt ?? []).filter(c => !cardOf(c).superVillain).length, 0)
      return { ...base, count: { text: String(n), label: 'IN CRYPTS' },
        line: n ? `Buy from any Crypt at its cost · ${passiveNum(st, 'graveVp')} VP to its owner` : 'Crypts are empty · any Crypt is for sale' }
    }
    case 'butcher': {
      const fed = st.wlFed ?? 0
      return { ...base, count: { text: '+' + fed, label: 'FED' },
        line: fed ? `Fed ${fed}× · he costs +${fed} · once a turn: +${WL_RULES.feedPower} Power` : `Once a turn: destroy a card in hand for +${WL_RULES.feedPower} Power` }
    }
    case 'atrocitus': {
      const k = (st.players[me]?.hand ?? []).filter(isWeakness).length
      const left = wolLeftSeat(st, me)
      return { ...base, count: { text: String(k), label: 'WEAKNESS' },
        line: left ? `Play a Weakness: +${passiveNum(st, 'plaguePower')} Power, and ${nameOf(st, left)} gets it` : `Play a Weakness for +${passiveNum(st, 'plaguePower')} Power` }
    }
    case 'superboyPrime': {
      const over = passiveNum(st, 'tantrumOver')
      const made = t ? (sr ? wolMade(t) : t.power + (t.spent ?? 0)) : 0
      const pick = t && made > over ? wolTantrumPick(st) : undefined
      return { ...base, count: { text: `${made}/${over}`, label: 'MADE', warn: made > over },
        line: made <= over ? `Over ${over} Power: the dearest card gained this turn goes`
          : pick ? `Over ${over}: ${cardOf(pick).name} is destroyed at ${t?.pid === me ? 'your' : nameOf(st, t?.pid) + '’s'} turn’s end`
            : `Over ${over}, but nothing gained yet to lose` }
    }
    case 'agentOrange': {
      const h = (st.wlHoard ?? []).length
      if (sr) return { ...base, count: { text: String(h), label: 'UNDER IT' },
        line: `Bazaar of ${passiveNum(st, 'hoardLineUp')} · ${h} swept or stolen under it · beat it, take ${Math.min(passiveNum(st, 'hoardTake'), h || passiveNum(st, 'hoardTake'))}` }
      return { ...base, count: { text: String(h), label: 'UNDER HIM' },
        line: `Line-Up of ${WL_RULES.hoardLineUp} · ${h} stolen under him · beat him, take ${Math.min(WL_RULES.hoardTake, h || WL_RULES.hoardTake)}` }
    }
    case 'antiMonitor': {
      const hp = wolAmHealth(st), max = wolAmMax(st)
      const d = st.wlDamage?.[me] ?? 0
      return { ...base, count: { text: `${hp}/${max}`, label: 'HEALTH', warn: hp <= 5 },
        line: d ? `Health ${hp} / ${max} · you’ve struck ${d}` : `Health ${hp} / ${max} · strike him with your Power` }
    }
    case 'parallax': {
      const mine = st.players[me]?.wlBank ?? 0
      if (mine > 0) return { ...base, count: { text: '+' + mine, label: 'BANK' }, line: `${mine} Power banked for you · paid at your turn’s start` }
      const banked = st.seatOrder.find(id => (st.players[id]?.wlBank ?? 0) > 0)
      if (banked) return { ...base, line: `${nameOf(st, banked)} has ${st.players[banked].wlBank} Power banked from ${svName(st, sv, 'Parallax')}` }
      const every = WL_RULES.parallaxEvery
      const to = t ? wolShareTo(st, t.pid) : undefined
      if (t && to) return { ...base, count: { text: '1 in ' + every, label: 'TITHE' },
        line: `Every ${every}th Power ${t.pid === me ? 'you make' : turnWho + ' makes'} goes to ${to === me ? 'you' : nameOf(st, to)}` }
      return { ...base, line: sr ? `Every ${every}th Water made goes to the foe with the least Legend, if its maker has more` : `Every ${every}th Power made goes to whoever made the least` }
    }
    case 'krona': {
      const max = WL_RULES.kronaClock
      if (t?.wlLocked) return { ...base, count: { text: String(max), label: 'LOCKED', warn: true }, line: `${turnWho} struck ${max}: no more cards this turn` }
      const c = st.wlClock ?? 0
      return { ...base, count: { text: `${c}/${max}`, label: 'CLOCK', warn: c >= max - 1 },
        line: c >= max - 1 ? `Next card strikes ${max} · its player stops playing` : `${c} of ${max} played · the ${max}th stops its player` }
    }
    case 'relic': {
      const k = new Set((t?.playedIds ?? []).flatMap(cardColours)).size
      const dark = st.wlDark ?? []
      const forWho = !t ? 'the next player' : t.pid === me ? 'you' : nameOf(st, t.pid)
      return { ...base, count: { text: '−' + WL_RULES.relicOff * k, label: 'OFF NOW' }, ...(dark.length ? { dots: dark } : {}),
        line: dark.length ? `Dark: ${dark.map(colourName).join(', ')} · keywords off for ${forWho}` : `Each colour played takes ${WL_RULES.relicOff} off his price` }
    }
    case 'riddle': {
      const got = !!t && bnMem(st, 'riddle') > 0
      const w = passiveNum(st, 'riddleWater')
      return { ...base, count: { text: got ? '✓' : '+' + w, label: 'RIDDLE' },
        line: got ? `${turnWho} answered the Riddle this turn: +${w} Water` : `The first Align line each turn: +${w} Water` }
    }
    case 'zahir': {
      const n = t ? zahirHouses(st) : 0
      const off = passiveNum(st, 'zahirOff'), at = passiveNum(st, 'zahirAlign')
      return { ...base, count: { text: '−' + off * n, label: 'OFF NOW' },
        line: n ? `${n} ${n === 1 ? 'House' : 'Houses'} at Align ${at} this turn · ${off * n} off his price` : `${off} off his price for each House at Align ${at} this turn` }
    }
    case 'volthoom': {
      const from = wolStolenFrom(st, me)
      const right = wolRightSeat(st, me)
      return { ...base, cmd: true,
        line: !from ? 'Everyone uses the commander on their left'
          : from === right ? `You and ${nameOf(st, from)} use each other’s commanders`
            : `You use ${nameOf(st, from)}’s commander · ${right ? nameOf(st, right) : 'the next'} uses yours` }
    }
  }
  return { ...base, line: '' }
}

/** One log entry's moment, or null. `pv` is the passive it happened under (the one on top when it was logged). */
export function passiveMoment(st: DcState, e: DcLogEntry, me: string, pv = wolPassive(st)): PassiveMoment | null {
  const m = rawMoment(st, e, me, pv)
  return m && saltMoment(st, m)
}

/** War of Light's villain names, as a moment's words say them (Saltroad puts the Calamity's own name in). */
const WOL_NAME: Record<string, string[]> = {
  parallax: ['Parallax'], agentOrange: ['Agent Orange'], superboyPrime: ['Superboy-Prime'], butcher: ['the Butcher', 'Butcher'],
  antiMonitor: ['the Anti-Monitor', 'Anti-Monitor'], atrocitus: ['Atrocitus'], nekron: ['Nekron'],
}
/** A moment in Saltroad's words: the Calamity's name, Water, Thirst, Tomb, Legend. */
function saltMoment(st: DcState, m: PassiveMoment): PassiveMoment {
  if (!srOn(st) || !m.sv || !SR_PV[baseId(m.sv)]) return m
  const name = cardOf(m.sv).name
  let { shout, line } = m
  for (const w of WOL_NAME[m.pv] ?? []) {
    shout = shout.split(w.toUpperCase()).join(name.toUpperCase())
    line = line.split(w).join(name)
  }
  return { ...m, shout: salt(st, shout), line: salt(st, line) }
}

function rawMoment(st: DcState, e: DcLogEntry, me: string, pv: string | undefined): PassiveMoment | null {
  const sv = st.superVillains[0] ?? ''
  const at = (id: string, x: Omit<PassiveMoment, 'key' | 'pv' | 'sv' | 'corps'>): PassiveMoment =>
    ({ key: 'log:' + e.n, pv: id, sv: svFor(st, id) ?? sv, corps: svFor(st, id) ? corpsOf(svFor(st, id)!) : 'black', ...x })
  const P = who(st, me, e.by)
  if (e.kind === 'keyword') {
    const n = e.power ?? 0
    if (e.note === 'possessed') return at('parallax', { shout: e.by === me ? 'YOU ARE POSSESSED!' : `${P.toUpperCase()} IS POSSESSED!`, line: `Parallax: ${whose(st, me, e.by)} first card this turn sends its Power to ${who(st, me, e.to).replace(/^You$/, 'you')}.` })
    if (e.note === 'share') return at('parallax', { shout: `+${n} POWER TO ${who(st, me, e.to).toUpperCase()}`, big: '+' + n,
      line: `Parallax takes ${n} of ${whose(st, me, e.by)} Power. ${e.to === me ? 'You get' : nameOf(st, e.to) + ' gets'} it next turn.` })
    if (e.note === 'stolen') return at('agentOrange', { shout: e.by === me ? 'AGENT ORANGE STEALS FROM YOU' : `AGENT ORANGE ROBS ${P.toUpperCase()}`,
      line: `${e.card ? cardOf(e.card).name : 'A card'} goes from ${whose(st, me, e.by)} hand under him. Beat him to take it back.` })
    if (e.note === 'siphon') return at('parallax', { shout: `+${n} POWER TO ${who(st, me, e.to).toUpperCase()}`, big: '+' + n,
      line: `Parallax took the ${n} Power of ${whose(st, me, e.by)} ${e.card ? cardOf(e.card).name : 'card'}. ${e.to === me ? 'You get' : nameOf(st, e.to) + ' gets'} it next turn.` })
    if (e.note === 'bank') return at('parallax', { shout: e.by === me ? `YOU ARE PAID ${n}` : `${P.toUpperCase()} IS PAID ${n}`, big: '+' + n, line: 'The Power Parallax banked arrives: +' + n + ' this turn.' })
    if (e.note === 'final') {
      // equal turns: the last Super-Villain beaten (or the main deck run dry), the round plays out
      const last = [...st.log].reverse().find(x => x.kind === 'defeat' && x.card)?.card ?? 'wlSvNekron#0'
      const left = e.count ?? 0
      return { key: 'log:' + e.n, pv: 'final', sv: last, corps: corpsOf(last), shout: 'LAST ROUND', big: String(left),
        line: `Everyone gets as many turns: ${left} more ${left === 1 ? 'turn' : 'turns'}, then the game ends.` }
    }
    if (e.note === 'age') {
      // Lantern Ages: the structure ran out and the next Age is dealt (wolAges.ts)
      const age = ['I', 'II', 'III'][(e.count ?? 2) - 1] ?? 'II'
      const top = st.superVillains[0] ?? 'wlSvNekron#0'
      return { key: 'log:' + e.n, pv: 'final', sv: top, corps: corpsOf(top), shout: `AGE ${age} BEGINS`, big: age,
        line: (e.count ?? 2) === 3 ? 'The last Age: the dearest cards. When it runs out, the round plays out and the game ends.' : 'A new structure is dealt: dearer cards, the bottom row face up.' }
    }
    if (e.note === 'bottled' && e.card) return at('wlbSvBrainiac', { shout: 'BOTTLED!', line: `Brainiac bottles ${cardOf(e.card).name} from the Line-Up. Beat him to take it.` })
    if (e.note === 'riddle') return at('riddle', { shout: e.by === me ? 'YOU ANSWER THE RIDDLE' : `${P.toUpperCase()} ANSWERS THE RIDDLE`, big: '+' + n,
      line: `The Sphinx: ${e.by === me ? 'your' : 'their'} first Align this turn gives +${n} Water.` })
    if (e.note === 'swallowed') return at('agentOrange', { shout: 'THE ROAD IS SWALLOWED',
      line: `${e.card ? cardOf(e.card).name : 'A card'} goes from the Bazaar under ${svName(st, svFor(st, 'agentOrange'), 'it')}. Beat it to take it.` })
    if (e.note === 'clock') return at('krona', { shout: `THE CLOCK STRIKES ${passiveNum(st, 'kronaClock')}!`, big: String(WL_RULES.kronaClock),
      line: `Krona: ${e.by === me ? 'you' : P} can play no more cards this turn. The clock starts again.` })
    if (e.note?.startsWith('dark:')) {
      const dark = e.note.slice(5).split(',').filter(Boolean)
      return at('relic', { shout: 'COLOURS GO DARK', dots: dark, line: `Relic: ${dark.map(colourName).join(', ')} cards give Power but no keywords next turn.` })
    }
    return null
  }
  if (e.kind === 'destroy' && e.note === 'tantrum' && e.card)
    return at('superboyPrime', { shout: 'TANTRUM!', line: `Superboy-Prime destroyed ${whose(st, me, e.by)} ${cardOf(e.card).name}: over ${passiveNum(st, 'tantrumOver')} Power in one turn.` })
  if (e.kind === 'buy' && e.from === 'crypt' && e.card) {
    const v = e.victim
    return at('nekron', { shout: 'OUT OF THE GRAVE',
      line: v ? `${P} bought ${cardOf(e.card).name} out of ${whose(st, me, v)} Crypt. ${who(st, me, v)} ${v === me ? 'get' : 'gets'} ${passiveNum(st, 'graveVp')} VP.`
        : `${P} bought ${cardOf(e.card).name} back out of ${e.by === me ? 'your' : 'their'} Crypt.` })
  }
  if (e.kind === 'pass' && e.card && e.to && isWeakness(e.card) && pv === 'atrocitus')
    return at('atrocitus', { shout: 'BLOOD PLAGUE', big: '+' + passiveNum(st, 'plaguePower'), line: `${P} passed a Weakness to ${who(st, me, e.to).replace(/^You$/, 'you')} for +${passiveNum(st, 'plaguePower')} Power.` })
  return null
}

/** The Super-Villain whose passive `id` is, on top now or just beaten (the latest defeat's card). */
function svFor(st: DcState, id: string): string | undefined {
  const top = st.superVillains[0]
  if (top && passiveKindOf(top) === id) return top
  for (let i = st.log.length - 1; i >= 0; i--) { const e = st.log[i]; if (e.kind === 'defeat' && e.card && passiveKindOf(e.card) === id) return e.card }
  return undefined
}

/** Every moment since log entry `sinceN`, oldest first: the log's, then what the Butcher and the Anti-Monitor changed. */
export function passiveMoments(prev: DcState | null, st: DcState, sinceN: number, me: string): PassiveMoment[] {
  if (!st.wol) return []
  const fresh = st.log.filter(e => e.n > sinceN)
  const pv = wolPassive(st) ?? (prev ? wolPassive(prev) : undefined)
  const out: PassiveMoment[] = []
  const hoard: DcLogEntry[] = []
  const passes: PassiveMoment[] = []
  for (const e of fresh) {
    if (e.kind === 'take' && e.note === 'hoard') { hoard.push(e); continue }
    const m = rawMoment(st, e, me, pv)
    if (!m) continue
    if (m.pv === 'atrocitus') passes.push(m); else out.push(m)
  }
  // a few Weaknesses passed in one go are one beat
  if (passes.length === 1) out.push(passes[0])
  else if (passes.length > 1) {
    const by = fresh.find(e => e.kind === 'pass' && e.card && isWeakness(e.card))
    out.push({ ...passes[passes.length - 1], big: '+' + passiveNum(st, 'plaguePower') * passes.length,
      line: `${who(st, me, by?.by)} passed ${passes.length} Weaknesses to ${who(st, me, by?.to).replace(/^You$/, 'you')} for +${passiveNum(st, 'plaguePower') * passes.length} Power.` })
  }
  // the hoard's cards, one beat for each player who took them
  for (const by of [...new Set(hoard.map(e => e.by))]) {
    const mine = hoard.filter(e => e.by === by)
    const sv = svFor(st, 'agentOrange') ?? ''
    const names = mine.map(e => (e.card ? cardOf(e.card).name : '')).filter(Boolean)
    const rest = (prev?.wlHoard?.length ?? 0) > mine.length
    out.push({ key: 'log:' + mine[0].n, pv: 'agentOrange', sv, corps: sv ? corpsOf(sv) : 'orange',
      shout: by === me ? 'YOU TAKE THE HOARD' : `${nameOf(st, by).toUpperCase()} TAKES THE HOARD`,
      line: srOn(st) ? `Out of the ${sv ? cardOf(sv).name : 'Calamity'}’s hoard: ${names.join(' and ')}.${rest ? ' The rest go home, or to the bottom of the Road.' : ''}`
        : `Out of Agent Orange’s hoard: ${names.join(' and ')}.${rest ? ' The rest go back to their owners.' : ''}` })
  }
  if (prev && st.turn) {
    const pid = st.turn.pid
    // the Butcher fed: the card destroyed from the hand since then
    if (pv === 'butcher' && (st.wlFed ?? 0) > (prev.wlFed ?? 0)) {
      const d = [...fresh].reverse().find(e => e.kind === 'destroy' && e.by === pid && e.from === 'hand')
      const sv = st.superVillains[0]
      out.push({ key: 'fed:' + (st.wlFed ?? 0) + ':' + st.logCount, pv, sv, corps: corpsOf(sv), shout: 'THE BUTCHER FEEDS', big: '+' + passiveNum(st, 'feedPower'),
        line: `${who(st, me, pid)} fed him ${d?.card ? cardOf(d.card).name : 'a card'} for +${passiveNum(st, 'feedPower')} Power. He costs +${st.wlFed} now.` })
    }
    // the Anti-Monitor struck (a fall, or an undo, takes damage away: no beat)
    const was = prev.wlDamage?.[pid] ?? 0, now = st.wlDamage?.[pid] ?? 0
    if (pv === 'antiMonitor' && now > was) {
      const sv = st.superVillains[0]
      out.push({ key: 'strike:' + pid + ':' + now + ':' + st.logCount, pv, sv, corps: corpsOf(sv), shout: `STRIKE! −${now - was}`, big: '−' + (now - was),
        line: `${who(st, me, pid)} struck the Anti-Monitor for ${now - was}. ${wolAmHealth(st)} of ${wolAmMax(st)} health left.` })
    }
  }
  return out.map(m => saltMoment(st, m))
}

/** The card that explains a villain's passive, by his card id (or instance); null for a card with none. */
export function passiveIntro(svId: string): { pv: string; title: string; passive: string; body: string } | null {
  const pv = passiveKindOf(svId)
  if (!pv) return null
  const sr = SR_PV[baseId(svId)]
  if (sr) return { pv, title: cardOf(svId).name.toUpperCase(), passive: sr, body: cardOf(svId).wl?.risen ?? '' }
  const R = WL_RULES
  // War of Light Balanced: his "While on top" line, and what beating him gives
  if (pv.startsWith('wlbSv')) return { pv, title: SHORT[pv] ?? cardOf(svId).name.toUpperCase(), passive: PASSIVE_NAME[pv], body: onTopLine(svId) }
  const body: Record<string, string> = {
    nekron: `Buy any card out of any player’s Crypt, for its cost, into your discard pile. Its owner gets ${R.graveVp} VP.`,
    butcher: `Once a turn, destroy a card from your hand for +${R.feedPower} Power. Each feeding makes him cost 1 more.`,
    atrocitus: `Play a Weakness for +${R.plaguePower} Power: it goes to the player on your left.`,
    superboyPrime: `Make more than ${R.tantrumOver} Power in a turn and the dearest card you gained that turn is destroyed.`,
    agentOrange: `He stole a card from every hand, and while he’s out the Line-Up has ${R.hoardLineUp} cards. Beat him and take ${R.hoardTake} of the stolen cards; the rest go home.`,
    antiMonitor: `He has ${R.amHealthPer} health per player: Power you strike him with comes off his price for good. Top helpers get ${R.amAssistVp} VP.`,
    parallax: `Every ${R.parallaxEvery}th Power a player makes is taken off them and goes to whoever made the least on their last turn.`,
    krona: `Every card anyone plays ticks the clock. Whoever plays the ${R.kronaClock}th can play no more cards that turn.`,
    relic: `He costs ${R.relicOff} less per colour you play. Colours you play go dark for the next player: no colour keywords.`,
    volthoom: 'Everyone uses the commander of the player on their left instead of their own.',
  }
  return { pv, title: SHORT[pv] ?? cardOf(svId).name.toUpperCase(), passive: PASSIVE_NAME[pv], body: body[pv] }
}
