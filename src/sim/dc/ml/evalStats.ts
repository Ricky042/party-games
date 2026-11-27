// War of Light ML bot, stage (d) (docs/ml.md): how a candidate did against a field, with its uncertainty. Pure, tested.
//
// Each game gives the candidate's win share (a tie shares it). Against players − 1 seats of one opponent, a fair bot
// takes 1 / players. The Elo is the candidate's share per seat against an opponent seat's: 400 · log10(s / o), where
// o = (1 − s) / (players − 1), so it reads the same at every player count (2p: the usual Elo of a win rate). The 95%
// interval is the normal one on the mean share, carried through the same map.

export interface EvalCell {
  players: number
  games: number
  /** the candidate's mean win share a game */
  share: number
  /** a fair seat's share (1 / players) */
  fair: number
  /** share − fair, and the 95% half-width on it */
  edge: number
  ci: number
  elo: number
  eloLo: number
  eloHi: number
}

export function eloOf(share: number, players: number): number {
  const s = Math.min(1 - 1e-6, Math.max(1e-6, share))
  return 400 * Math.log10(s / ((1 - s) / (players - 1)))
}

export function summarize(shares: readonly number[], players: number): EvalCell {
  const n = shares.length
  const mean = n ? shares.reduce((a, b) => a + b, 0) / n : 0
  const sd = n > 1 ? Math.sqrt(shares.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : 0
  const ci = n ? 1.96 * sd / Math.sqrt(n) : 0
  const fair = 1 / players
  return { players, games: n, share: mean, fair, edge: mean - fair, ci, elo: eloOf(mean, players), eloLo: eloOf(mean - ci, players), eloHi: eloOf(mean + ci, players) }
}

/** The cells as a few lines of text. */
export function render(cells: readonly EvalCell[], cand: string, vs: string): string {
  const f = (x: number, d = 3) => x.toFixed(d)
  const lines = [`${cand} against ${vs} (one seat each game; the others ${vs})`, '', '| players | games | share | fair | edge ± 95% | Elo [95%] |', '| --- | --- | --- | --- | --- | --- |']
  for (const c of cells) lines.push(`| ${c.players} | ${c.games} | ${f(c.share)} | ${f(c.fair)} | ${c.edge >= 0 ? '+' : ''}${f(c.edge)} ± ${f(c.ci)} | ${c.elo.toFixed(0)} [${c.eloLo.toFixed(0)}, ${c.eloHi.toFixed(0)}] |`)
  return lines.join('\n')
}

/** The cells as one Elo: each count weighted by its games (a run's counts are in set proportions), with its interval. */
export function pooled(cells: readonly EvalCell[]): { games: number; elo: number; eloLo: number; eloHi: number } {
  const played = cells.filter(c => c.games > 0)
  const games = played.reduce((a, c) => a + c.games, 0)
  if (!games) return { games: 0, elo: 0, eloLo: 0, eloHi: 0 }
  const elo = played.reduce((a, c) => a + c.games * c.elo, 0) / games
  // each count's half-width in Elo (the mean of its two sides), summed as independent errors
  const half = Math.sqrt(played.reduce((a, c) => a + (c.games * (c.eloHi - c.eloLo) / 2) ** 2, 0)) / games
  return { games, elo, eloLo: elo - half, eloHi: elo + half }
}

/** The share a seat takes at `players` when it is `elo` above each of the others (eloOf's inverse). */
export function shareOf(elo: number, players: number): number {
  const r = 10 ** (elo / 400)
  return r / (r + players - 1)
}

export interface Sprt { llr: number; lower: number; upper: number; games: number; verdict: 'accept' | 'reject' | 'continue' }

/** The sequential test of "Elo 0" against "Elo `elo1`" over the games so far, the counts' log likelihood ratios summed
 *  (a normal approximation on each count's win share). Accept: the candidate is that much better. */
export function sprtCells(shares: ReadonlyMap<number, readonly number[]>, elo1 = 30, alpha = 0.05, beta = 0.1, minGames = 400): Sprt {
  let llr = 0, games = 0
  for (const [players, xs] of shares) {
    const n = xs.length
    if (n < 2) continue
    const fair = 1 / players
    const mean = xs.reduce((a, b) => a + b, 0) / n
    const variance = Math.max(0.25 * fair * (1 - fair), xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1))
    const d = shareOf(elo1, players) - fair
    llr += (d * n * (mean - fair) - n * d * d / 2) / variance
    games += n
  }
  const lower = Math.log(beta / (1 - alpha)), upper = Math.log((1 - beta) / alpha)
  return { llr, lower, upper, games, verdict: games < minGames ? 'continue' : llr >= upper ? 'accept' : llr <= lower ? 'reject' : 'continue' }
}
