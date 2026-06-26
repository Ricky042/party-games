export type Card = number // 0–51: rank = card >> 2 (0=2…12=A), suit = card & 3

export const RANKS = ['2','3','4','5','6','7','8','9','T','J','Q','K','A'] as const
export const SUITS = ['♣','♦','♥','♠'] as const
export const SUIT_COLORS = ['#9ca3af','#ef4444','#ef4444','#d1d5db'] as const

export const cardRank = (c: Card) => c >> 2
export const cardSuit = (c: Card) => c & 3
export const makeCard = (rank: number, suit: number): Card => rank * 4 + suit
export const cardLabel = (c: Card) => RANKS[cardRank(c)] + SUITS[cardSuit(c)]
export const cardColor = (c: Card) => SUIT_COLORS[cardSuit(c)]

// ── Position tables ──────────────────────────────────────────────────────────
// Seat order: BTN acts last post-flop (best), SB acts first (worst)

export const POSITION_NAMES: Record<number, string[]> = {
  2: ['BTN', 'BB'],
  3: ['BTN', 'SB', 'BB'],
  4: ['BTN', 'SB', 'BB', 'UTG'],
  5: ['BTN', 'SB', 'BB', 'UTG', 'CO'],
  6: ['BTN', 'SB', 'BB', 'UTG', 'HJ', 'CO'],
  7: ['BTN', 'SB', 'BB', 'UTG', 'UTG+1', 'HJ', 'CO'],
  8: ['BTN', 'SB', 'BB', 'UTG', 'UTG+1', 'MP', 'HJ', 'CO'],
  9: ['BTN', 'SB', 'BB', 'UTG', 'UTG+1', 'UTG+2', 'MP', 'HJ', 'CO'],
}

// 0–1 positional advantage (1 = best post-flop position)
const POS_STRENGTH: Record<string, number> = {
  BTN: 1.0, CO: 0.85, HJ: 0.65, MP: 0.50,
  'UTG+2': 0.38, 'UTG+1': 0.33, UTG: 0.28, BB: 0.20, SB: 0.15,
}
function posStr(name: string) { return POS_STRENGTH[name] ?? 0.5 }

// ── 5-card scorer (higher = better) ─────────────────────────────────────────

function score5(a: Card, b: Card, c: Card, d: Card, e: Card): number {
  const rs = [cardRank(a), cardRank(b), cardRank(c), cardRank(d), cardRank(e)].sort((x, y) => y - x)
  const s0 = cardSuit(a)
  const isFlush = s0 === cardSuit(b) && s0 === cardSuit(c) && s0 === cardSuit(d) && s0 === cardSuit(e)
  const uniq = new Set(rs)
  const isStraight = uniq.size === 5 && rs[0] - rs[4] === 4
  const isWheel = !isStraight && rs[0] === 12 && rs[1] === 3 && rs[2] === 2 && rs[3] === 1 && rs[4] === 0

  const cnt = new Array(13).fill(0)
  for (const r of rs) cnt[r]++
  const groups: [number, number][] = []
  for (let r = 12; r >= 0; r--) if (cnt[r]) groups.push([cnt[r], r])
  groups.sort((x, y) => y[0] - x[0] || y[1] - x[1])

  const c0 = groups[0][0], c1 = groups[1]?.[0] ?? 0
  const isSF = isFlush && (isStraight || isWheel)
  let ht: number
  if      (isSF)               ht = 8
  else if (c0 === 4)           ht = 7
  else if (c0===3 && c1===2)   ht = 6
  else if (isFlush)            ht = 5
  else if (isStraight||isWheel) ht = 4
  else if (c0 === 3)           ht = 3
  else if (c0===2 && c1===2)   ht = 2
  else if (c0 === 2)           ht = 1
  else                         ht = 0

  if (ht === 8 || ht === 4) return ht * 371293 + (isWheel ? 3 : rs[0])

  const K = groups.map(g => g[1])
  let score = ht * 371293
  for (let i = 0; i < Math.min(K.length, 5); i++) score += K[i] * Math.pow(13, 4 - i)
  return score
}

function bestHand(cards: Card[]): number {
  const n = cards.length
  let best = -1
  for (let i = 0; i < n-4; i++)
  for (let j = i+1; j < n-3; j++)
  for (let k = j+1; k < n-2; k++)
  for (let l = k+1; l < n-1; l++)
  for (let m = l+1; m < n;   m++) {
    const s = score5(cards[i], cards[j], cards[k], cards[l], cards[m])
    if (s > best) best = s
  }
  return best
}

function shuffle(deck: number[]): number[] {
  const a = deck.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0
    const t = a[i]; a[i] = a[j]; a[j] = t
  }
  return a
}

// ── Monte Carlo equity ───────────────────────────────────────────────────────

export function runMonteCarlo(
  hole: Card[], board: Card[], numPlayers: number, iterations = 2000,
): { equity: number; tieRate: number } {
  const used = new Set([...hole, ...board])
  const deck: number[] = []
  for (let i = 0; i < 52; i++) if (!used.has(i)) deck.push(i)

  let wins = 0, ties = 0
  for (let iter = 0; iter < iterations; iter++) {
    const d = shuffle(deck)
    let idx = 0
    const fullBoard = board.slice()
    while (fullBoard.length < 5) fullBoard.push(d[idx++])

    const myScore = bestHand([...hole, ...fullBoard])
    let bestOpp = -1
    for (let p = 1; p < numPlayers; p++) {
      const opp = bestHand([d[idx], d[idx + 1], ...fullBoard])
      idx += 2
      if (opp > bestOpp) bestOpp = opp
    }
    if (myScore > bestOpp) wins++
    else if (myScore === bestOpp) ties++
  }
  return { equity: (wins + ties * 0.5) / iterations, tieRate: ties / iterations }
}

// ── Hand description ─────────────────────────────────────────────────────────

const HAND_NAMES = [
  'High Card','One Pair','Two Pair','Three of a Kind',
  'Straight','Flush','Full House','Four of a Kind','Straight Flush',
]

export function describeHand(hole: Card[], board: Card[]): string {
  const all = [...hole, ...board]
  if (all.length < 5) return ''
  const n = all.length
  let best = -1
  for (let i = 0; i < n-4; i++)
  for (let j = i+1; j < n-3; j++)
  for (let k = j+1; k < n-2; k++)
  for (let l = k+1; l < n-1; l++)
  for (let m = l+1; m < n;   m++) {
    const s = score5(all[i], all[j], all[k], all[l], all[m])
    if (s > best) best = s
  }
  return HAND_NAMES[Math.min(Math.floor(best / 371293), 8)]
}

// ── Pre-flop hand tier ────────────────────────────────────────────────────────

function preFlopTier(hole: Card[]): { tier: number; desc: string } {
  const rs = hole.map(cardRank).sort((a, b) => b - a)
  const [r0, r1] = rs
  const suited = cardSuit(hole[0]) === cardSuit(hole[1])
  const paired = r0 === r1
  const gap    = r0 - r1

  if (paired && r0 >= 9)              return { tier: 5, desc: `${RANKS[r0]}${RANKS[r0]} — premium pair` }
  if (r0===12 && r1===11 && suited)   return { tier: 5, desc: 'AKs — premium suited' }
  if (paired && r0 >= 7)              return { tier: 4, desc: `${RANKS[r0]}${RANKS[r0]} — strong pair` }
  if (r0===12 && r1>=8 && suited)     return { tier: 4, desc: `A${RANKS[r1]}s — strong ace` }
  if (r0===12 && r1===11)             return { tier: 4, desc: 'AKo — strong hand' }
  if (r0===11 && r1===10 && suited)   return { tier: 4, desc: 'KQs' }
  if (paired)                         return { tier: 3, desc: `${RANKS[r0]}${RANKS[r0]} — pocket pair` }
  if (suited && gap<=1 && r0>=7)      return { tier: 3, desc: 'suited connector' }
  if (r0>=9 && r1>=9)                 return { tier: 3, desc: 'broadway' }
  if (r0===12 && suited)              return { tier: 3, desc: `A${RANKS[r1]}s — suited ace` }
  if (r0===11 && r1>=9 && suited)     return { tier: 3, desc: 'suited broadway' }
  if (suited && gap<=2 && r0>=5)      return { tier: 2, desc: 'suited gapper' }
  if (r0===12)                        return { tier: 2, desc: 'weak ace' }
  if (r0>=9 && r1>=8)                 return { tier: 2, desc: 'offsuit broadway' }
  return { tier: 1, desc: `${RANKS[r0]}${RANKS[r1]}${suited ? 's' : 'o'}` }
}

// ── GTO recommendation ────────────────────────────────────────────────────────

export interface GtoResult {
  equity: number
  tieRate: number
  action: 'FOLD' | 'CHECK' | 'CALL' | 'RAISE'
  betSize?: number
  reasoning: string
  handName: string
}

export function getGtoRecommendation(params: {
  hole: Card[]
  board: Card[]
  numPlayers: number
  pot: number
  callAmount: number
  myStack: number
  myPosition: number  // index into POSITION_NAMES[numPlayers]
  equity: number
  tieRate: number
}): GtoResult {
  const { hole, board, numPlayers, pot, callAmount, myStack, myPosition, equity, tieRate } = params
  const handName = describeHand(hole, board)
  const potOdds  = callAmount > 0 ? callAmount / (pot + callAmount) : 0

  const posName = POSITION_NAMES[numPlayers]?.[myPosition] ?? 'BTN'
  const ps = posStr(posName)
  const isLate  = ps >= 0.80  // BTN or CO
  const isBTN   = posName === 'BTN'
  const isBB    = posName === 'BB'
  const isSB    = posName === 'SB'
  const isEarly = ps < 0.40 && !isBB && !isSB  // UTG range

  const eqPct  = `${(equity * 100).toFixed(0)}%`
  const oddsPct = `${(potOdds * 100).toFixed(0)}%`
  const pos    = `[${posName}]`

  // ── Pre-flop ────────────────────────────────────────────────────────────────
  if (board.length === 0) {
    const { tier, desc } = preFlopTier(hole)
    const bb = Math.max(pot / 2, 1)

    if (callAmount === 0) {
      // BB gets free look
      if (isBB && tier < 4) {
        return { equity, tieRate, action: 'CHECK', handName,
          reasoning: `${pos} ${desc}. Check — BB closes pre-flop action; see the flop for free.` }
      }
      // Premiums always raise, sizing tighter from early position
      if (tier >= 5) {
        const sz = Math.round(bb * (isLate ? 2.5 : 3.5))
        return { equity, tieRate, action: 'RAISE', betSize: sz, handName,
          reasoning: `${pos} ${desc}. ${eqPct} equity. ${isLate ? '2.5' : '3.5'}BB open — premium holding.` }
      }
      if (tier === 4) {
        const sz = Math.round(bb * (isLate ? 2.5 : 3))
        return { equity, tieRate, action: 'RAISE', betSize: sz, handName,
          reasoning: `${pos} ${desc}. ${eqPct} equity. ${isLate ? '2.5' : '3'}BB open — strong hand.` }
      }
      if (tier === 3) {
        if (isLate)  return { equity, tieRate, action: 'RAISE', betSize: Math.round(bb * 2.5), handName,
          reasoning: `${pos} ${desc}. ${eqPct} equity. 2.5BB steal — position gives you leverage.` }
        if (isSB)    return { equity, tieRate, action: 'CALL', handName,
          reasoning: `${pos} ${desc}. ${eqPct} equity. Complete — playable hand but OOP post-flop.` }
        if (!isEarly) return { equity, tieRate, action: 'RAISE', betSize: Math.round(bb * 2.5), handName,
          reasoning: `${pos} ${desc}. ${eqPct} equity. 2.5BB open — reasonable from middle position.` }
        return { equity, tieRate, action: 'CALL', handName,
          reasoning: `${pos} ${desc}. ${eqPct} equity. Limp — too early to raise marginal hand.` }
      }
      if (tier === 2) {
        if (isLate || isBTN) return { equity, tieRate, action: 'CALL', handName,
          reasoning: `${pos} ${desc}. ${eqPct} equity. See cheap flop — position makes speculative hands profitable.` }
        return { equity, tieRate, action: 'FOLD', handName,
          reasoning: `${pos} ${desc}. ${eqPct} equity. Fold — marginal hand from early/middle position.` }
      }
      if (isBB) return { equity, tieRate, action: 'CHECK', handName, reasoning: `${pos} ${desc}. Check — take the free play.` }
      return { equity, tieRate, action: 'FOLD', handName,
        reasoning: `${pos} ${desc}. ${eqPct} equity. Fold pre-flop.` }
    }

    // Facing a raise
    if (tier >= 5) {
      return { equity, tieRate, action: 'RAISE', betSize: Math.round(callAmount * 3), handName,
        reasoning: `${pos} ${desc}. ${eqPct} equity. 3-bet to ${(callAmount * 3).toFixed(0)} — extract value.` }
    }
    if (isLate || isBTN) {
      if (tier >= 4)                       return { equity, tieRate, action: 'RAISE', betSize: Math.round(callAmount * 3), handName,
        reasoning: `${pos} ${desc}. ${eqPct} equity. 3-bet in position — strong hand + leverage.` }
      if (tier >= 3 && equity > potOdds*0.8) return { equity, tieRate, action: 'CALL', handName,
        reasoning: `${pos} ${desc}. ${eqPct} vs ${oddsPct} pot odds. Call with positional advantage.` }
    } else if (isBB) {
      if (tier >= 3 && equity > potOdds*0.8)  return { equity, tieRate, action: 'CALL', handName,
        reasoning: `${pos} ${desc}. ${eqPct} vs ${oddsPct} pot odds. BB defend — already invested.` }
      if (tier >= 2 && equity > potOdds*0.95) return { equity, tieRate, action: 'CALL', handName,
        reasoning: `${pos} ${desc}. ${eqPct} vs ${oddsPct} pot odds. Defend BB with decent odds.` }
    } else {
      if (tier >= 4 && equity > potOdds*0.9) return { equity, tieRate, action: 'CALL', handName,
        reasoning: `${pos} ${desc}. ${eqPct} equity — call from ${posName}.` }
    }
    return { equity, tieRate, action: 'FOLD', handName,
      reasoning: `${pos} ${desc}. ${eqPct} vs ${oddsPct} pot odds — fold from ${posName}.` }
  }

  // ── Post-flop ────────────────────────────────────────────────────────────────
  // Late position lowers the equity threshold needed to bet/raise;
  // early position raises it since you need a stronger hand to bet OOP.
  const posAdj = (ps - 0.5) * 0.10           // –0.035 (SB) … +0.05 (BTN)
  const adj    = equity - Math.max(0, (numPlayers - 2) * 0.01)
  const betT   = 0.60 - posAdj               // 0.55 (BTN) … 0.635 (SB)
  const halfT  = 0.42 - posAdj               // 0.37 (BTN) … 0.455 (SB)
  const raiseT = 0.65 - posAdj
  const foldM  = 0.85 + posAdj * 0.5         // loosens fold threshold in position

  const hn = handName ? ` (${handName})` : ''

  if (callAmount === 0) {
    if (adj > betT)  return { equity, tieRate, action: 'RAISE', betSize: Math.round(pot * 0.75), handName,
      reasoning: `${pos} ${eqPct}${hn}. Value bet 75% pot — ${isLate ? 'use position to build the pot' : 'strong equity justifies aggression'}.` }
    if (adj > halfT) return { equity, tieRate, action: 'RAISE', betSize: Math.round(pot * 0.5), handName,
      reasoning: `${pos} ${eqPct}${hn}. Bet 50% pot for value and protection.` }
    return { equity, tieRate, action: 'CHECK', handName,
      reasoning: `${pos} ${eqPct}${hn}. Check — ${isLate ? 'control pot size, invite bluffs in position' : 'not strong enough to bet OOP'}.` }
  }

  if (adj < potOdds * foldM) return { equity, tieRate, action: 'FOLD', handName,
    reasoning: `${pos} ${eqPct}${hn} vs ${oddsPct} pot odds — fold${!isLate ? '; especially costly OOP' : ''}.` }
  if (adj > raiseT) return { equity, tieRate, action: 'RAISE',
    betSize: Math.min(Math.round((pot + callAmount) * 2.5), myStack), handName,
    reasoning: `${pos} ${eqPct}${hn}. Raise 2.5× — ${isLate ? 'strong hand + position = max value' : 'strong equity overcomes positional disadvantage'}.` }
  return { equity, tieRate, action: 'CALL', handName,
    reasoning: `${pos} ${eqPct}${hn} vs ${oddsPct} pot odds — call is +EV.` }
}
