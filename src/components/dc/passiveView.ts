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
import { cardColours, wolAmHealth, wolAmMax, wolShareTo, wolLeftSeat, wolPassive, wolRightSeat, wolStolenFrom, wolTantrumPick } from '../../utils/dc/wolPassives'
import type { WlCorps } from './wlLook'

/** Each passive's name, by its id (wolPassive). */
export const PASSIVE_NAME: Record<string, string> = {
  nekron: 'THE OPEN GRAVES', butcher: 'FEED THE BEAST', atrocitus: 'BLOOD PLAGUE', superboyPrime: 'TANTRUM', agentOrange: 'THE HOARD',
  antiMonitor: 'RAID BOSS', parallax: 'POSSESSION', krona: 'THE SHARED CLOCK', relic: 'DRAINING THE SPECTRUM', volthoom: 'STOLEN RINGS',
}
/** The villain's short name for the banner (Atrocitus Unbound reads ATROCITUS). */
const SHORT: Record<string, string> = { atrocitus: 'ATROCITUS', antiMonitor: 'ANTI-MONITOR', superboyPrime: 'SUPERBOY-PRIME', butcher: 'THE BUTCHER' }
const PV_OF: Record<string, string> = {
  wlSvButcher: 'butcher', wlSvAtrocitus: 'atrocitus', wlSvSuperboyPrime: 'superboyPrime', wlSvAgentOrange: 'agentOrange', wlSvAntiMonitor: 'antiMonitor',
  wlSvNekron: 'nekron', wlSvParallax: 'parallax', wlSvKrona: 'krona', wlSvRelic: 'relic', wlSvVolthoom: 'volthoom',
}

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

export function amDamageLine(st: DcState, me: string): string {
  const d = st.wlDamage ?? {}
  const ids = st.seatOrder.filter(id => st.players[id] && !st.kicked?.includes(id) && (d[id] ?? 0) > 0)
  if (!ids.length) return 'Damage dealt: no one has struck him yet.'
  const rows = [...ids].sort((a, b) => d[b] - d[a] || st.seatOrder.indexOf(a) - st.seatOrder.indexOf(b))
  return 'Damage dealt: ' + rows.map(id => `${who(st, me, id)} ${d[id]}`).join(' · ')
}

/** The banner while a passive is active; null when none is (not War of Light, face down, none left). */
export function passiveBanner(st: DcState, me: string): PassiveBanner | null {
  const pv = wolPassive(st)
  if (!pv) return null
  const sv = st.superVillains[0]
  const base = { pv, sv, corps: corpsOf(sv), title: SHORT[pv] ?? cardOf(sv).name.toUpperCase(), passive: PASSIVE_NAME[pv] ?? '' }
  const t = st.turn
  const turnWho = t ? who(st, me, t.pid) : ''
  switch (pv) {
    case 'nekron': {
      const n = st.seatOrder.reduce((k, id) => k + (st.players[id]?.crypt ?? []).filter(c => !cardOf(c).superVillain).length, 0)
      return { ...base, count: { text: String(n), label: 'IN CRYPTS' },
        line: n ? `Buy from any Crypt at its cost · ${WL_RULES.graveVp} VP to its owner` : 'Crypts are empty · any Crypt is for sale' }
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
        line: left ? `Play a Weakness: +${WL_RULES.plaguePower} Power, and ${nameOf(st, left)} gets it` : `Play a Weakness for +${WL_RULES.plaguePower} Power` }
    }
    case 'superboyPrime': {
      const over = WL_RULES.tantrumOver
      const made = t ? t.power + (t.spent ?? 0) : 0
      const pick = t && made > over ? wolTantrumPick(st) : undefined
      return { ...base, count: { text: `${made}/${over}`, label: 'MADE', warn: made > over },
        line: made <= over ? `Over ${over} Power: the dearest card gained this turn goes`
          : pick ? `Over ${over}: ${cardOf(pick).name} is destroyed at ${t?.pid === me ? 'your' : nameOf(st, t?.pid) + '’s'} turn’s end`
            : `Over ${over}, but nothing gained yet to lose` }
    }
    case 'agentOrange': {
      const h = (st.wlHoard ?? []).length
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
      if (banked) return { ...base, line: `${nameOf(st, banked)} has ${st.players[banked].wlBank} Power banked from Parallax` }
      const every = WL_RULES.parallaxEvery
      const to = t ? wolShareTo(st, t.pid) : undefined
      if (t && to) return { ...base, count: { text: '1 in ' + every, label: 'TITHE' },
        line: `Every ${every}th Power ${t.pid === me ? 'you make' : turnWho + ' makes'} goes to ${to === me ? 'you' : nameOf(st, to)}` }
      return { ...base, line: `Every ${every}th Power made goes to whoever made the least` }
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
    if (e.note === 'clock') return at('krona', { shout: `THE CLOCK STRIKES ${WL_RULES.kronaClock}!`, big: String(WL_RULES.kronaClock),
      line: `Krona: ${e.by === me ? 'you' : P} can play no more cards this turn. The clock starts again.` })
    if (e.note?.startsWith('dark:')) {
      const dark = e.note.slice(5).split(',').filter(Boolean)
      return at('relic', { shout: 'COLOURS GO DARK', dots: dark, line: `Relic: ${dark.map(colourName).join(', ')} cards give Power but no keywords next turn.` })
    }
    return null
  }
  if (e.kind === 'destroy' && e.note === 'tantrum' && e.card)
    return at('superboyPrime', { shout: 'TANTRUM!', line: `Superboy-Prime destroyed ${whose(st, me, e.by)} ${cardOf(e.card).name}: over ${WL_RULES.tantrumOver} Power in one turn.` })
  if (e.kind === 'buy' && e.from === 'crypt' && e.card) {
    const v = e.victim
    return at('nekron', { shout: 'OUT OF THE GRAVE',
      line: v ? `${P} bought ${cardOf(e.card).name} out of ${whose(st, me, v)} Crypt. ${who(st, me, v)} ${v === me ? 'get' : 'gets'} ${WL_RULES.graveVp} VP.`
        : `${P} bought ${cardOf(e.card).name} back out of ${e.by === me ? 'your' : 'their'} Crypt.` })
  }
  if (e.kind === 'pass' && e.card && e.to && isWeakness(e.card) && pv === 'atrocitus')
    return at('atrocitus', { shout: 'BLOOD PLAGUE', big: '+' + WL_RULES.plaguePower, line: `${P} passed a Weakness to ${who(st, me, e.to).replace(/^You$/, 'you')} for +${WL_RULES.plaguePower} Power.` })
  return null
}

/** The Super-Villain whose passive `id` is, on top now or just beaten (the latest defeat's card). */
function svFor(st: DcState, id: string): string | undefined {
  const top = st.superVillains[0]
  if (top && PV_OF[baseId(top)] === id) return top
  for (let i = st.log.length - 1; i >= 0; i--) { const e = st.log[i]; if (e.kind === 'defeat' && e.card && PV_OF[baseId(e.card)] === id) return e.card }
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
    const m = passiveMoment(st, e, me, pv)
    if (!m) continue
    if (m.pv === 'atrocitus') passes.push(m); else out.push(m)
  }
  // a few Weaknesses passed in one go are one beat
  if (passes.length === 1) out.push(passes[0])
  else if (passes.length > 1) {
    const by = fresh.find(e => e.kind === 'pass' && e.card && isWeakness(e.card))
    out.push({ ...passes[passes.length - 1], big: '+' + WL_RULES.plaguePower * passes.length,
      line: `${who(st, me, by?.by)} passed ${passes.length} Weaknesses to ${who(st, me, by?.to).replace(/^You$/, 'you')} for +${WL_RULES.plaguePower * passes.length} Power.` })
  }
  // the hoard's cards, one beat for each player who took them
  for (const by of [...new Set(hoard.map(e => e.by))]) {
    const mine = hoard.filter(e => e.by === by)
    const sv = svFor(st, 'agentOrange') ?? ''
    const names = mine.map(e => (e.card ? cardOf(e.card).name : '')).filter(Boolean)
    const rest = (prev?.wlHoard?.length ?? 0) > mine.length
    out.push({ key: 'log:' + mine[0].n, pv: 'agentOrange', sv, corps: sv ? corpsOf(sv) : 'orange',
      shout: by === me ? 'YOU TAKE THE HOARD' : `${nameOf(st, by).toUpperCase()} TAKES THE HOARD`,
      line: `Out of Agent Orange’s hoard: ${names.join(' and ')}.${rest ? ' The rest go back to their owners.' : ''}` })
  }
  if (prev && st.turn) {
    const pid = st.turn.pid
    // the Butcher fed: the card destroyed from the hand since then
    if (pv === 'butcher' && (st.wlFed ?? 0) > (prev.wlFed ?? 0)) {
      const d = [...fresh].reverse().find(e => e.kind === 'destroy' && e.by === pid && e.from === 'hand')
      const sv = st.superVillains[0]
      out.push({ key: 'fed:' + (st.wlFed ?? 0) + ':' + st.logCount, pv, sv, corps: corpsOf(sv), shout: 'THE BUTCHER FEEDS', big: '+' + WL_RULES.feedPower,
        line: `${who(st, me, pid)} fed him ${d?.card ? cardOf(d.card).name : 'a card'} for +${WL_RULES.feedPower} Power. He costs +${st.wlFed} now.` })
    }
    // the Anti-Monitor struck (a fall, or an undo, takes damage away: no beat)
    const was = prev.wlDamage?.[pid] ?? 0, now = st.wlDamage?.[pid] ?? 0
    if (pv === 'antiMonitor' && now > was) {
      const sv = st.superVillains[0]
      out.push({ key: 'strike:' + pid + ':' + now + ':' + st.logCount, pv, sv, corps: corpsOf(sv), shout: `STRIKE! −${now - was}`, big: '−' + (now - was),
        line: `${who(st, me, pid)} struck the Anti-Monitor for ${now - was}. ${wolAmHealth(st)} of ${wolAmMax(st)} health left.` })
    }
  }
  return out
}

/** The card that explains a villain's passive, by his card id (or instance); null for a card with none. */
export function passiveIntro(svId: string): { pv: string; title: string; passive: string; body: string } | null {
  const pv = PV_OF[baseId(svId)]
  if (!pv) return null
  const R = WL_RULES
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
