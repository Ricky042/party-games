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

// ── Draw detection ────────────────────────────────────────────────────────────

export interface DrawInfo {
  flushDraw: boolean
  nutFlushDraw: boolean
  oesd: boolean           // open-ended straight draw (~8 outs)
  gutshot: boolean        // inside straight draw (~4 outs)
  comboFlushStraight: boolean
  outs: number
  desc: string
}

function detectDraws(hole: Card[], board: Card[]): DrawInfo {
  const empty: DrawInfo = { flushDraw: false, nutFlushDraw: false, oesd: false, gutshot: false, comboFlushStraight: false, outs: 0, desc: '' }
  if (board.length === 0 || board.length >= 5) return empty

  const all = [...hole, ...board]
  const rankSet = new Set(all.map(cardRank))

  // Flush draw: exactly 4 cards of same suit, with at least one hole card
  let flushDraw = false, nutFlushDraw = false
  for (let s = 0; s < 4; s++) {
    if (all.filter(c => cardSuit(c) === s).length === 4 && hole.some(c => cardSuit(c) === s)) {
      flushDraw = true
      if (hole.some(c => cardSuit(c) === s && cardRank(c) === 12)) nutFlushDraw = true
    }
  }

  // Straight draw: scan 5-rank windows for 4-card draws using hole cards
  let oesd = false, gutshot = false
  for (let low = 0; low <= 8; low++) {
    const w = [low, low+1, low+2, low+3, low+4]
    const present = w.filter(r => rankSet.has(r))
    if (present.length === 4 && hole.some(c => w.includes(cardRank(c)))) {
      const missing = w.find(r => !rankSet.has(r))!
      if (missing === low || missing === low + 4) oesd = true
      else gutshot = true
    }
  }
  // Wheel special case: A + three of {2,3,4,5} = gutshot draw to A-2-3-4-5
  const wheelRanks = [12, 0, 1, 2, 3]
  if (!oesd && wheelRanks.filter(r => rankSet.has(r)).length === 4 &&
      hole.some(c => wheelRanks.includes(cardRank(c)))) {
    gutshot = true
  }

  const comboFlushStraight = flushDraw && (oesd || gutshot)
  let outs = 0
  const descs: string[] = []
  if (flushDraw) { outs += 9; descs.push(nutFlushDraw ? 'nut flush draw' : 'flush draw') }
  if (oesd)        { outs += 8; descs.push('OESD') }
  else if (gutshot){ outs += 4; descs.push('gutshot') }
  if (comboFlushStraight) outs = Math.min(outs - 2, 15)

  return { flushDraw, nutFlushDraw, oesd, gutshot, comboFlushStraight, outs, desc: descs.join(' + ') }
}

// ── Post-flop bet sizing ──────────────────────────────────────────────────────
// Returns a dollar amount based on hand strength, board texture, SPR, and street.

function postFlopBetSize(handName: string, pot: number, boardWet: boolean, isRiver: boolean, spr: number, myStack: number): number {
  const ht = HAND_NAMES.indexOf(handName) // −1 pre-flop; 0=high card…8=SF
  let pct: number
  if      (ht >= 5)  pct = isRiver ? 1.0 : 0.75        // flush+ → big/overbet river
  else if (ht === 4) pct = 0.67                          // straight → 2/3 pot
  else if (ht === 3) pct = boardWet ? 0.67 : 0.50       // trips → bigger on wet boards
  else if (ht === 2) pct = 0.50                          // two pair
  else if (ht === 1) pct = boardWet ? 0.50 : 0.33       // one pair → thin value
  else               pct = 0.50                          // high card / bluff
  if (spr < 4 && spr > 0) pct = Math.min(pct * 1.25, 1.5)
  return Math.min(Math.max(Math.round(pot * pct * 100) / 100, 0.05), myStack)
}

// ── GTO recommendation ────────────────────────────────────────────────────────

export interface GtoResult {
  equity: number
  tieRate: number
  action: 'FOLD' | 'CHECK' | 'CALL' | 'RAISE' | 'BLUFF' | 'CHECK-RAISE'
  betSize?: number
  reasoning: string
  handName: string
  drawInfo?: DrawInfo
  spr?: number
}

export function getGtoRecommendation(params: {
  hole: Card[]
  board: Card[]
  numPlayers: number
  activePlayers?: number  // non-folded players; defaults to numPlayers
  pot: number
  callAmount: number
  myStack: number
  myPosition: number  // index into POSITION_NAMES[numPlayers]
  equity: number
  tieRate: number
}): GtoResult {
  const { hole, board, numPlayers, pot, callAmount, myStack, myPosition, equity, tieRate } = params
  const activePlayers = params.activePlayers ?? numPlayers

  const handName = describeHand(hole, board)
  const potOdds  = callAmount > 0 ? callAmount / (pot + callAmount) : 0

  const posName = POSITION_NAMES[numPlayers]?.[myPosition] ?? 'BTN'
  const ps = posStr(posName)
  const isLate  = ps >= 0.80  // BTN or CO
  const isBTN   = posName === 'BTN'
  const isBB    = posName === 'BB'
  const isSB    = posName === 'SB'
  const isEarly = ps < 0.40 && !isBB && !isSB  // UTG range

  const eqPct   = `${(equity * 100).toFixed(0)}%`
  const oddsPct = `${(potOdds * 100).toFixed(0)}%`
  const pos     = `[${posName}]`

  // ── Pre-flop ────────────────────────────────────────────────────────────────
  if (board.length === 0) {
    const { tier, desc } = preFlopTier(hole)
    const bb = Math.max(pot / 2, 1)

    if (callAmount === 0) {
      if (isBB && tier < 4) {
        return { equity, tieRate, action: 'CHECK', handName,
          reasoning: `${pos} ${desc}. Check — BB closes pre-flop action; see the flop for free.` }
      }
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
        if (isLate)   return { equity, tieRate, action: 'RAISE', betSize: Math.round(bb * 2.5), handName,
          reasoning: `${pos} ${desc}. ${eqPct} equity. 2.5BB steal — position gives you leverage.` }
        if (isSB)     return { equity, tieRate, action: 'CALL', handName,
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
      if (isBB) return { equity, tieRate, action: 'CHECK', handName,
        reasoning: `${pos} ${desc}. Check — take the free play.` }
      return { equity, tieRate, action: 'FOLD', handName,
        reasoning: `${pos} ${desc}. ${eqPct} equity. Fold pre-flop.` }
    }

    // Facing a raise
    if (tier >= 5) {
      return { equity, tieRate, action: 'RAISE', betSize: Math.round(callAmount * 3), handName,
        reasoning: `${pos} ${desc}. ${eqPct} equity. 3-bet to ${(callAmount * 3).toFixed(0)} — extract value.` }
    }
    if (isLate || isBTN) {
      if (tier >= 4)                         return { equity, tieRate, action: 'RAISE', betSize: Math.round(callAmount * 3), handName,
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

  const spr      = pot > 0 ? myStack / pot : 99
  const drawInfo = detectDraws(hole, board)

  // Multi-player equity penalty (more opponents = equity worth less)
  const adj = equity - Math.max(0, (activePlayers - 2) * 0.01)

  // Implied odds boost when calling with draws on flop/turn
  // Draws are worth more than raw pot odds because of future-street winnings
  const impliedBoost = (callAmount > 0 && drawInfo.outs >= 4 && board.length < 5)
    ? Math.min(drawInfo.outs * 0.015 * (board.length === 3 ? 1.3 : 1.0) * (spr > 4 ? 1.0 : 0.5), 0.12)
    : 0
  const effectiveAdj = adj + impliedBoost

  // Positional threshold adjustment
  const posAdj = (ps - 0.5) * 0.10
  // SPR adjustment: low SPR = commit with weaker hands (less fold equity needed)
  const sprAdj = spr < 4 ? -0.08 : spr < 8 ? -0.03 : 0

  const betT   = 0.60 - posAdj + sprAdj
  const halfT  = 0.42 - posAdj + sprAdj
  const raiseT = 0.65 - posAdj + sprAdj
  const foldM  = 0.85 + posAdj * 0.5

  // Board wetness affects bet sizing: connected/suited boards warrant bigger bets
  const boardWet = board.length >= 2 && (() => {
    const bs = board.map(cardSuit)
    const br = board.map(cardRank).sort((a, b) => a - b)
    const maxS = Math.max(...([0,1,2,3] as const).map(s => bs.filter(x => x === s).length))
    return maxS >= 2 || (br[br.length - 1] - br[0] <= 4)
  })()
  const isRiver = board.length === 5

  const hn      = handName ? ` (${handName})` : ''
  const valSz   = postFlopBetSize(handName, pot, boardWet, isRiver, spr, myStack)
  const bluffSz = Math.max(Math.round(pot * 0.5 * 100) / 100, 0.05)
  const sprNote = spr < 4 ? ` (SPR ${spr.toFixed(1)} — short stack)` : ''

  // ── No bet to call (check or open bet) ──────────────────────────────────────
  if (callAmount === 0) {
    // OOP strong hand: check to trap, then raise when opponent bets
    if (adj > raiseT && (isSB || (isEarly && !isBB)) && board.length >= 3) {
      return { equity, tieRate, action: 'CHECK-RAISE', betSize: Math.max(Math.round(pot * 2.5 * 100) / 100, 0.1), handName, drawInfo, spr,
        reasoning: `${pos} ${eqPct}${hn}. Strong hand OOP — check to induce a bet, then raise for max value${sprNote}.` }
    }
    if (adj > betT) return { equity, tieRate, action: 'RAISE', betSize: valSz, handName, drawInfo, spr,
      reasoning: `${pos} ${eqPct}${hn}. Value bet ${Math.round(valSz / Math.max(pot, 0.01) * 100)}% pot${boardWet ? ' on wet board' : ''}${sprNote}.` }
    if (adj > halfT) return { equity, tieRate, action: 'RAISE', betSize: Math.max(Math.round(pot * 0.5 * 100) / 100, 0.05), handName, drawInfo, spr,
      reasoning: `${pos} ${eqPct}${hn}. Half-pot bet — thin value and protection${sprNote}.` }
    // Semi-bluff: strong draw with 8+ outs on flop/turn
    if (drawInfo.outs >= 8) {
      return { equity, tieRate, action: 'BLUFF', betSize: bluffSz, handName, drawInfo, spr,
        reasoning: `${pos} ${eqPct}${hn} + ${drawInfo.desc} (${drawInfo.outs} outs). Semi-bluff half pot — ${drawInfo.outs >= 12 ? 'monster combo draw; ~' + Math.round(drawInfo.outs * 2.17) + '% to hit by river' : 'fold equity now, draw equity if called'}.` }
    }
    // Position bluff: BTN/CO with weak equity, few opponents left
    if (isLate && adj < 0.28 && activePlayers <= 3 && board.length >= 3) {
      return { equity, tieRate, action: 'BLUFF', betSize: bluffSz, handName, drawInfo, spr,
        reasoning: `${pos} ${eqPct}${hn}. Position bluff half pot — late position + ${activePlayers} opponents gives you fold equity to steal.` }
    }
    return { equity, tieRate, action: 'CHECK', handName, drawInfo, spr,
      reasoning: `${pos} ${eqPct}${hn}. Check${isLate ? ' — pot control, invite bluffs in position' : ' — not strong enough to bet OOP'}${drawInfo.outs >= 4 && drawInfo.outs < 8 ? `; ${drawInfo.desc}, take a free card` : ''}.` }
  }

  // ── Facing a bet ─────────────────────────────────────────────────────────────
  if (effectiveAdj < potOdds * foldM) return { equity, tieRate, action: 'FOLD', handName, drawInfo, spr,
    reasoning: `${pos} ${eqPct}${hn} vs ${oddsPct} pot odds — fold${drawInfo.outs > 0 ? ` (${drawInfo.desc} not enough to justify the call)` : !isLate ? '; costly OOP' : ''}.` }

  // Combo draw on flop: aggressive semi-bluff raise
  if (drawInfo.outs >= 12 && board.length === 3) {
    return { equity, tieRate, action: 'RAISE', betSize: Math.min(Math.round((pot + callAmount) * 2 * 100) / 100, myStack), handName, drawInfo, spr,
      reasoning: `${pos} ${eqPct}${hn} + ${drawInfo.desc} (${drawInfo.outs} outs). Semi-bluff raise — ~${Math.round(drawInfo.outs * 2.17)}% to hit by river; raise to deny equity and build pot.` }
  }
  if (adj > raiseT) return { equity, tieRate, action: 'RAISE',
    betSize: Math.min(Math.round((pot + callAmount) * 2.5 * 100) / 100, myStack), handName, drawInfo, spr,
    reasoning: `${pos} ${eqPct}${hn}. Raise 2.5× — ${isLate ? 'strong hand + position = max value' : 'strong equity overcomes positional disadvantage'}${sprNote}.` }
  return { equity, tieRate, action: 'CALL', handName, drawInfo, spr,
    reasoning: `${pos} ${eqPct}${hn} vs ${oddsPct} pot odds — call${drawInfo.outs >= 4 ? ` (${drawInfo.desc} adds ${impliedBoost > 0 ? Math.round(impliedBoost * 100) + '% implied equity' : 'value'})` : ' is +EV'}.` }
}
