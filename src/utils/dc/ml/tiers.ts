// War of Light card tiers (tools/ml/card-tiers.ts, data/wolTiers.json): the shipped Champion played itself, and each card is
// measured two ways. `take`: how often it bought the card on the turns the card lay in the Line-Up within its Power (what it
// wants). `win`: how the seats that ended owning the card did, in fair shares (1.00× is an even share; it is confounded: a
// seat that is winning buys more). `all` blends the two. A tier is a share of all the cards, ranked by one measure.
export interface TierRow {
  id: string
  colour: string
  type: string
  cost: number
  offered: number
  bought: number
  seats: number
  /** owners' win share less the average seat's, in fair shares */
  lift: number
  /** the mean own turn it was bought on (0: never) */
  turn: number
}

export interface TierCard extends TierRow {
  take: number
  win: number
  /** strength, pulled toward even for a card few seats owned */
  str: number
  all: number
  tier: TierLetter
}

export type TierLetter = 'S' | 'A' | 'B' | 'C' | 'D' | 'F'
export type TierMode = 'all' | 'str' | 'take'
export const TIER_SHARES: [TierLetter, number][] = [['S', 0.06], ['A', 0.16], ['B', 0.28], ['C', 0.28], ['D', 0.16], ['F', 0.06]]
/** seats' worth of even-share a card's strength is pulled toward */
const PRIOR_SEATS = 60

export function scoreCards(rows: readonly TierRow[]): Omit<TierCard, 'tier'>[] {
  const base = rows.map(r => {
    const take = r.offered ? Math.min(1, r.bought / r.offered) : 0
    return { ...r, take, win: 1 + r.lift, str: (r.lift * r.seats) / (r.seats + PRIOR_SEATS) }
  })
  const z = (key: 'str' | 'take') => {
    const m = base.reduce((a, c) => a + c[key], 0) / base.length
    const sd = Math.sqrt(base.reduce((a, c) => a + (c[key] - m) ** 2, 0) / base.length) || 1
    return (c: { str: number; take: number }) => (c[key] - m) / sd
  }
  const zs = z('str'), zt = z('take')
  return base.map(c => ({ ...c, all: 0.6 * zs(c) + 0.4 * zt(c) }))
}

/** Every card with its tier under `mode`: the best six in a hundred are S, the worst six F. */
export function tierCards(rows: readonly TierRow[], mode: TierMode): TierCard[] {
  const scored = scoreCards(rows)
  const order = [...scored].sort((a, b) => b[mode] - a[mode] || a.id.localeCompare(b.id))
  const tier = new Map<string, TierLetter>()
  let at = 0
  TIER_SHARES.forEach(([letter, share], i) => {
    const n = i === TIER_SHARES.length - 1 ? order.length - at : Math.round(share * order.length)
    for (const c of order.slice(at, at + n)) tier.set(c.id, letter)
    at += n
  })
  return order.map(c => ({ ...c, tier: tier.get(c.id)! }))
}

export const costBand = (cost: number) => (cost <= 2 ? '0-2' : cost <= 4 ? '3-4' : cost <= 6 ? '5-6' : '7+')

/** One line on where a card stands. */
export function verdict(c: Pick<TierCard, 'take' | 'win'>): string {
  const wantHi = c.take >= 0.55, wantLo = c.take <= 0.25, winHi = c.win >= 1.12, winLo = c.win <= 0.93
  if (wantHi && winHi) return 'The bot goes for it nearly every time, and the seats that own it do well. A card to respect.'
  if (wantHi && winLo) return 'The bot buys it a lot, yet its owners do worse than average. Often a cheap filler that seats falling behind pick up: compare it with cards of the same cost.'
  if (wantLo && winHi) return 'The bot passes on it most of the time, yet the seats that end up with it win more. A quiet strong card you can take that the bot leaves.'
  if (wantLo && winLo) return 'The bot rarely takes it and the owners do no better than average. Easy to leave.'
  if (wantHi) return 'The bot likes it and its owners do about as well as anyone.'
  if (winHi) return 'Owners do better than a fair share, and the bot buys it about as often as most cards.'
  if (winLo) return 'Owners do a little worse than a fair share. The bot buys it at an ordinary rate.'
  return 'Close to average on both measures.'
}
