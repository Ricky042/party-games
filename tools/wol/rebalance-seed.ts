// The tuner's saved-data seed pass: reads the tiers files (seats-p4/p5.jsonl, turns-1..6.jsonl, swap-analysis.json), plays no games.
//   npx tsx tools/wol/rebalance-seed.ts --tiers A:/claude-work/tiers --out sim-out/tune/seed.json
import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline'
import { SeedAcc, type SwapCard } from '../../src/sim/dc/rebalance/seed'

const arg = (k: string, d: string) => { const i = process.argv.indexOf(`--${k}`); return i >= 0 ? process.argv[i + 1] : d }
const tiers = arg('tiers', 'A:/claude-work/tiers'), out = arg('out', 'sim-out/tune/seed.json')

async function lines(file: string, f: (o: Record<string, unknown>) => void) {
  if (!existsSync(file)) { console.error(`missing ${file}`); return 0 }
  let n = 0
  for await (const line of createInterface({ input: createReadStream(file, 'utf8'), crlfDelay: Infinity })) {
    if (!line.trim()) continue
    try { f(JSON.parse(line)); n += 1 } catch { /* a cut-off last line */ }
  }
  return n
}

async function main() {
  const acc = new SeedAcc()
  let seats = 0, turns = 0
  for (const p of [4, 5]) seats += await lines(join(tiers, `seats-p${p}.jsonl`), o => acc.addSeat({ p: Number(o.p), g: Number(o.g), seat: Number(o.seat), win: Number(o.win), vp: Number(o.vp), buys: (o.buys ?? []) as [number, string, number][] }))
  for (let i = 1; i <= 6; i++) turns += await lines(join(tiers, `turns-${i}.jsonl`), o => acc.addTurn({ p: Number(o.p), g: Number(o.g), seat: Number(o.seat), own: Number(o.own), pw: Number(o.pw), plays: (o.plays ?? []) as string[], ...(typeof o.drawn === 'number' ? { drawn: o.drawn } : {}) }))
  const swapFile = join(tiers, 'swap-analysis.json')
  const swap: SwapCard[] = existsSync(swapFile) ? (JSON.parse(readFileSync(swapFile, 'utf8')).cards as { id: string; v: number; se: number }[]).map(c => ({ id: c.id, v: c.v, se: c.se })) : []
  const seed = acc.result(swap, tiers)
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, JSON.stringify(seed, null, 1))
  console.log(`${seats} seat rows, ${turns} turn rows, ${swap.length} swap cards, ${seed.games} games -> ${out}`)
  console.log(`bought VP share of winners' VP ${(100 * seed.boughtVpShare).toFixed(0)}%; rule levers: ${seed.rules.join(' ')}`)
  for (const c of seed.cards.slice(0, 10)) console.log(`${c.score.toFixed(2).padStart(6)}  ${c.id.padEnd(22)} ${c.name} (cost ${c.cost}, ${c.colour}) a=${c.parts.a?.toFixed(3)} b=${c.parts.b?.toFixed(2)} c=${c.parts.c?.toFixed(2)} d=${c.parts.d?.toFixed(4)} n=${c.n}`)
}
main().catch(e => { console.error(e); process.exit(1) })
