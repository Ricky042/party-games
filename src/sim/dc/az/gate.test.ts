// The evaluations (docs/az.md, S10): an evaluation game is the actor's game with nets in the seats and runGame's with
// bots, and the CLI as it is run (bundled, forking its workers): what it writes, how it carries on, what it refuses.
// AZ_SLOW=1: the frozen bots against the app's own, and the panel and the trial through the CLI.
import { spawn, spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'esbuild'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { azNetWith } from '../../../utils/dc/az/fastNet'
import { azBrain, randomWeights } from '../../../utils/dc/az/net'
import { greedyChooser } from '../../../utils/dc/az/walker'
import { botFor } from '../../../utils/dc/bots/drive'
import { mulberry32 } from '../../../utils/dc/bots/rng'
import { runGame } from '../runGame'
import { dealRoom, playRoom } from './actor'
import { playMatch, type Player } from './match'
import { writeModel } from './model'
import { ledgerAdd, ledgerRead, type LedgerRow } from './ledger'
import { E0_SHA, frozen, gateSeed, loadSide, markOf, parseSide, settleSide } from './sides'

const dir = mkdtempSync(join(existsSync('A:/claude-work/az') ? 'A:/claude-work/az' : tmpdir(), 'gate-test-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))
const env = { panelDir: join(dir, 'panel'), repo: process.cwd() }
const slow = !!process.env.AZ_SLOW

describe('az gate: one evaluation game', () => {
  it('plays the actor\'s game move for move when nets sit', () => {
    const choose = greedyChooser(azBrain(azNetWith(randomWeights(3))))
    const dice = mulberry32(1)
    for (const [players, game, turnCap] of [[2, 0, 30], [4, 1, 12], [5, 2, 12]]) {
      const actor = playRoom({ players, seed: 77, game, turnCap, decide: pt => ({ index: choose(pt, dice) }) })
      const seat: Player = { pick: pt => choose(pt, dice) }
      const match = playMatch({ players, seed: 77, game, turnCap, seats: Array(players).fill(seat) })
      expect(match.error ?? actor.error).toBeUndefined()
      expect([match.moves, match.turns, match.capped, match.end.winners, match.end.scores])
        .toEqual([actor.moves, actor.turns, actor.capped, actor.end.winners, actor.end.scores])
    }
  }, 120_000)

  it('plays runGame\'s game when bots sit, with the log trimmed', () => {
    for (const [level, players, game] of [['hard', 2, 0], ['hard', 5, 1], ['master', 4, 2]] as const) {
      const bot = botFor(level, 'wol')
      const sim = runGame({ set: 'wol', players, seed: 41, game, bots: bot, from: dealRoom(players, 41, game), roundTripEvery: 0, keepEnd: true })
      const match = playMatch({ players, seed: 41, game, turnCap: 10_000, seats: Array(players).fill({ bot }) })
      expect(sim.issues).toEqual([])
      expect(match.error).toBeUndefined()
      expect([match.moves, match.turns, match.end.winners, match.end.scores]).toEqual([sim.moves, sim.turns, sim.winners, sim.scores])
    }
  }, 120_000)

  it('refuses a table of the wrong size', () => {
    expect(() => playMatch({ players: 3, seed: 1, game: 0, seats: [] })).toThrow()
  })
})

describe('az gate: the sides', () => {
  it('names them, and refuses what a bot can\'t do', () => {
    expect(parseSide('blank:4')).toMatchObject({ kind: 'blank', at: '4', n: 0, sample: 0, weights: 'weights.bin' })
    expect(parseSide('e0', { n: 8 })).toMatchObject({ kind: 'e0', n: 8 })
    expect(parseSide('some/dir').kind).toBe('model')
    expect(() => parseSide('master', { n: 8 })).toThrow()
    expect(() => parseSide('hard', { sample: 1 })).toThrow()
    expect(parseSide('medium').kind).toBe('medium')
    expect(() => parseSide('medium', { n: 4 })).toThrow()
    expect(() => parseSide('blank:1', { n: 4, sample: 1 })).toThrow()
  })

  it('knows a model by its weights, and refuses it once they change', () => {
    const at = join(dir, 'm')
    writeModel(at, randomWeights(1))
    const side = settleSide(parseSide(at), env)
    expect(side.id).toMatch(/^model:[0-9a-f]{16}$/)
    expect(settleSide(parseSide(at, { n: 4 }), env).id).toBe(`${side.id},n=4,depth=2`)
    writeModel(at, randomWeights(2))
    expect(settleSide(parseSide(at), env).id).not.toBe(side.id)
    expect(() => loadSide(side, env)).toThrow('changed')
  })

  it('freezes a copy of what the bots are made of, and refuses another champion', () => {
    const a = settleSide(parseSide('hard'), env)
    expect(existsSync(join(env.panelDir, 'frozen', 'wol.json'))).toBe(true)
    expect(settleSide(parseSide('hard'), env).id).toBe(a.id)
    const fake = join(dir, 'fake-repo')
    mkdirSync(join(fake, 'src/data/ml'), { recursive: true })
    writeFileSync(join(fake, 'src/data/ml/wolChampion.bin'), new Uint8Array(16))
    expect(() => frozen({ panelDir: join(dir, 'other-panel'), repo: fake }, 'wolChampion.bin')).toThrow(E0_SHA)
    expect(frozen(env, 'wolChampion.bin').byteLength).toBeGreaterThan(1000)
  }, 120_000)

  it('gives a gate the seed of its candidate', () => {
    expect(gateSeed('model:aaaa')).toBe(gateSeed('model:aaaa'))
    expect(gateSeed('model:aaaa')).not.toBe(gateSeed('model:bbbb'))
    expect(gateSeed('model:aaaa', 1)).not.toBe(gateSeed('model:aaaa', 2))
    expect(Number.isSafeInteger(gateSeed('x')) && gateSeed('x') >= 0).toBe(true)
  })

  it.runIf(slow)('plays Medium, Hard and Master as the app builds them', () => {
    for (const level of ['medium', 'hard', 'master'] as const) {
      const bot = botFor(level, 'wol')
      expect(markOf(loadSide(parseSide(level), env))).toBe(markOf(() => ({ bot })))
    }
  }, 300_000)
})

describe('az gate: the ledger', () => {
  const row = (id: string, elo: number, key = 'k'): LedgerRow => ({ at: 'now', model: id, id, key, rules: 'r', engine: 'e', opponents: { master: { elo, lo: elo - 1, hi: elo + 1, counts: {} } } })

  it('keeps a model\'s latest reading under a key, past a line cut short', () => {
    const file = join(dir, 'ledger', 'rows.jsonl')
    ledgerAdd(file, row('a', 1))
    ledgerAdd(file, row('a', 1))
    ledgerAdd(file, row('b', 2))
    expect(readFileSync(file, 'utf8').trim().split('\n')).toHaveLength(2)
    appendFileSync(file, '{"at":"now","mod')
    ledgerAdd(file, row('a', 3))
    ledgerAdd(file, row('a', 4, 'other'))
    expect(ledgerRead(file).map(r => [r.id, r.key, r.opponents.master.elo])).toEqual([['b', 'k', 2], ['a', 'k', 3], ['a', 'other', 4]])
  })

  it('loses no row when many add at once', async () => {
    const file = join(dir, 'ledger', 'many.jsonl'), mod = join(dir, 'ledger.mjs'), go = join(dir, 'ledger-adds.mjs')
    await build({ entryPoints: [resolve('src/sim/dc/az/ledger.ts')], bundle: true, platform: 'node', format: 'esm', outfile: mod, logLevel: 'warning' })
    writeFileSync(go, `import { ledgerAdd } from './ledger.mjs'
const [file, who] = process.argv.slice(2)
for (let i = 0; i < 40; i++) ledgerAdd(file, { at: 'now', model: who, id: who + '-' + i, key: 'k', rules: 'r', engine: 'e', opponents: { pad: 'x'.repeat(600) } })
`)
    const codes = await Promise.all(Array.from({ length: 6 }, (_, w) => new Promise<number | null>(done => spawn(process.execPath, [go, file, `w${w}`]).on('exit', done))))
    expect(codes).toEqual([0, 0, 0, 0, 0, 0])
    expect(ledgerRead(file)).toHaveLength(240)
  }, 60_000)
})

describe('az gate: the command line', () => {
  const bundle = join(dir, 'gate.mjs')
  const model = join(dir, 'cli-model')
  beforeAll(async () => {
    await build({ entryPoints: [resolve('src/sim/dc/az/gate.ts')], bundle: true, platform: 'node', format: 'esm', outfile: bundle, logLevel: 'warning' })
    writeModel(model, randomWeights(9), { turnCap: 6 })
  }, 120_000)
  // an option is read where it is first named, so a test's own go ahead of these
  const gate = (command: string, out: string, ...args: string[]) => spawnSync(process.execPath, [
    bundle, command, '--out', join(dir, out), ...args, '--workers', '2', '--turn-cap', '6', '--no-opt-out', '--panel-dir', env.panelDir, '--repo', env.repo,
  ], { encoding: 'utf8', timeout: 240_000 })
  const read = (out: string, file: string) => JSON.parse(readFileSync(join(dir, out, file), 'utf8'))
  const lines = (out: string) => readFileSync(join(dir, out, 'results.jsonl'), 'utf8').trim().split('\n')

  it('gates a model against itself at exactly 0, carries on from where it was, and refuses another run\'s directory', () => {
    const args = ['--candidate', model, '--champion', model, '--seed', '3']
    const first = gate('gate', 'g', ...args, '--deals', '4:6,5:5,2:2,3:3')
    expect(first.stderr).toBe('')
    expect(first.status).toBe(0)
    expect(lines('g')).toHaveLength(2 * 16)
    const row = JSON.parse(lines('g')[0])
    const verdict = read('g', 'verdict.json')
    expect(row).toMatchObject({ m: 'gate', rules: verdict.header.rules, engine: verdict.header.engine })
    // every game is cut off at 6 turns
    expect(verdict).toMatchObject({ verdict: 'incomplete', would: 'stalled', cutOff: { limit: 0.25 } })
    expect(verdict.cutOff.rates).toHaveLength(8)
    expect(verdict.cutOff.rates[0]).toMatchObject({ players: 2, variant: 0, direction: "A at B's table", games: 2, cut: 2, rate: 1 })
    expect(verdict.cutOff.rates[1]).toMatchObject({ players: 2, variant: 1, direction: 'B at its own table' })
    expect(readFileSync(join(dir, 'g', 'summary.md'), 'utf8')).toContain("cut off: B at its own table")
    expect(Math.abs(verdict.weighted.elo)).toBeLessThan(1e-9)
    expect(readFileSync(join(dir, 'g', 'summary.md'), 'utf8')).toContain('Verdict: incomplete')
    // half a line, as a kill leaves it, and more deals asked: only the new games are played
    appendFileSync(join(dir, 'g', 'results.jsonl'), '{"m":"gate","p":4')
    const more = gate('gate', 'g', ...args, '--deals', '4:8,5:5,2:2,3:3')
    expect(more.stderr).toBe('')
    expect(read('g', 'summary.json').clock.games).toBe(4)
    const again = gate('gate', 'g', ...args, '--deals', '4:8,5:5,2:2,3:3')
    expect(read('g', 'summary.json').clock.games).toBe(0)
    expect(again.status).toBe(0)
    expect(gate('gate', 'g', '--candidate', model, '--champion', model, '--seed', '4', '--deals', '4:2').stderr).toContain('another seed')
    expect(gate('gate', 'g', '--candidate', 'blank:2', '--champion', model, '--seed', '3', '--deals', '4:2').stderr).toContain('between other sides')
    // a STOP file: nothing more is played, and the verdict says it isn't whole
    writeFileSync(join(dir, 'g', 'STOP'), '')
    expect(gate('gate', 'g', ...args, '--deals', '4:20,5:5,2:2,3:3').status).toBe(0)
    expect(read('g', 'summary.json').stopped).toBe(true)
    expect(read('g', 'verdict.json').verdict).toBe('incomplete')
  }, 600_000)

  it('seeds a gate by its candidate, the same again for the same one', () => {
    const other = join(dir, 'cli-other')
    writeModel(other, randomWeights(10), { turnCap: 6 })
    const seedOf = (out: string, candidate: string) => {
      const r = gate('gate', out, '--candidate', candidate, '--champion', model, '--deals', '4:1')
      expect(r.stderr).toBe('')
      return read(out, 'config.json').seed as number
    }
    const a = seedOf('sa', model)
    expect(seedOf('sa', model)).toBe(a)
    expect(seedOf('sb', model)).toBe(a)
    expect(seedOf('sc', other)).not.toBe(a)
    expect(gate('gate', 'sa', '--candidate', other, '--champion', model, '--deals', '4:1').stderr).toContain('its own --out')
  }, 300_000)

  it('runs the A/A of the gate\'s statistic over several seeds', () => {
    const r = gate('aa', 'aaref', '--model', model, '--design', 'ref', '--seeds', '2', '--deals', '4:4,5:5')
    expect(r.stderr).toBe('')
    expect(r.status).toBe(0)
    const s = read('aaref', 'summary.json')
    expect(s.matchups.map((m: { name: string }) => m.name)).toEqual(['ref-1', 'ref-2'])
    expect(s.matchups[0].a.id).toContain('sample=1')
    expect(s.matchups[0].b.id).toContain('sample=2')
    expect(s.coverage.find((c: { estimator: string; what: string }) => c.estimator === "the gate's (ref)" && c.what === 'weighted').n).toBe(2)
    // other deals under each seed
    const turns = (m: string) => lines('aaref').map(l => JSON.parse(l)).filter(l => l.m === m && l.p === 4).sort((x, y) => x.g - y.g || x.v - y.v).map(l => `${l.mv}`).join()
    expect(turns('ref-1')).not.toBe(turns('ref-2'))
  }, 300_000)

  it('refuses the frozen runs\' folder', () => {
    const r = spawnSync(process.execPath, [bundle, 'aa', '--out', 'A:/BloodOnTheClocktower/sim-out/x', '--model', 'blank:1'], { encoding: 'utf8', timeout: 60_000 })
    expect(r.status).toBe(1)
    expect(r.stderr).toContain('sim-out')
  }, 90_000)

  it.runIf(slow)('reads the benchmark and writes it in the ledger once, also from two at the same time', async () => {
    const args = ['--model', model, '--deals', '4:6,5:5,2:2,3:3']
    const p = gate('panel', 'p', ...args, '--anchors')
    expect(p.stderr).toBe('')
    expect(gate('panel', 'p', ...args, '--anchors').status).toBe(0)
    const file = join(env.panelDir, 'rows.jsonl')
    const ledger = readFileSync(file, 'utf8').trim().split('\n')
    expect(ledger).toHaveLength(1)
    expect(Object.keys(JSON.parse(ledger[0]).opponents)).toEqual(['master', 'hard', 'e0'])
    const both = await Promise.all(['blank:21', 'blank:22'].map((m, i) => new Promise<number | null>(done => spawn(process.execPath, [
      bundle, 'panel', '--out', join(dir, `p${i}`), '--model', m, '--deals', '4:2', '--opponents', 'medium', '--workers', '1', '--turn-cap', '6', '--no-opt-out', '--panel-dir', env.panelDir, '--repo', env.repo,
    ]).on('exit', done))))
    expect(both).toEqual([0, 0])
    expect(ledgerRead(file)).toHaveLength(3)
    // a stopped one is not added
    mkdirSync(join(dir, 'ps'), { recursive: true })
    writeFileSync(join(dir, 'ps', 'STOP'), '')
    expect(gate('panel', 'ps', '--model', 'blank:23', '--deals', '4:2', '--opponents', 'medium').status).toBe(0)
    expect(read('ps', 'summary.json').complete).toBe(false)
    expect(ledgerRead(file)).toHaveLength(3)
  }, 600_000)

  it.runIf(slow)('takes a trial through its three readings to the slope, and gives no verdict when stopped there', () => {
    // E0 on both arms: level in the primary reading (the same dice), its games ending well inside the caps
    const marks = (hours: number[]) => hours.map(h => `${h}=${model}`).join(',')
    const args = ['--az', 'e0', '--ppo', 'e0', '--deals', '4:4,5:5', '--best-deals', '4', '--search-n', '4', '--search-deals', '2', '--min-deals', '4', '--turn-cap', '200']
    const first = gate('trial', 't', ...args)
    expect(first.stderr).toBe('')
    const v = read('t', 'verdict.json')
    expect(v).toMatchObject({ verdict: 'inconclusive', extended: false, need: { 4: 4, 5: 4 } })
    expect(Math.abs(v.weighted.elo)).toBeLessThan(1e-9)
    expect(v.az.id).toContain('sample=1')
    expect(v.secondary.map((s: { name: string }) => s.name)).toEqual(['best move', 'search n=4'])
    expect(Object.keys(v.cutOff.matchups)).toEqual(['az-v-ppo', 'az-v-ppo-best', 'az-v-ppo-search'])
    const slope = ['--extended', '--az-milestones', marks([1, 7, 8]), '--ppo-milestones', marks([1, 7, 8]), '--slope-deals', '4', '--slope-opponents', 'medium']
    // extended without milestones: no verdict
    expect(gate('trial', 't', ...args, '--extended').status).toBe(0)
    expect(read('t', 'verdict.json')).toMatchObject({ verdict: 'incomplete', arm: null })
    writeFileSync(join(dir, 't', 'STOP'), '')
    expect(gate('trial', 't', ...args, ...slope).status).toBe(0)
    expect(read('t', 'verdict.json')).toMatchObject({ verdict: 'incomplete', arm: null })
    expect(read('t', 'verdict.json').next).toContain('slope games')
    rmSync(join(dir, 't', 'STOP'))
    const last = gate('trial', 't', ...args, ...slope)
    expect(last.stderr).toBe('')
    // too few deals to read any opponent: undecided
    expect(read('t', 'verdict.json')).toMatchObject({ verdict: 'inconclusive', extended: true, arm: null })
    expect(readFileSync(join(dir, 't', 'summary.md'), 'utf8')).toContain('Benchmark against Medium')
    expect(gate('trial', 't2', '--az', 'e0', '--ppo', 'e0', '--az-n', '4').stderr).toContain('the trial says how its nets choose')
    expect(gate('trial', 't3', '--az', 'hard', '--ppo', 'e0').stderr).toContain('is a bot')
  }, 600_000)

  it('stalls a trial whose games are all cut off', () => {
    const r = gate('trial', 'ts', '--az', model, '--ppo', model, '--deals', '4:2,5:2', '--best-deals', '1', '--search-n', '2', '--search-deals', '1', '--min-deals', '2')
    expect(r.stderr).toBe('')
    expect(read('ts', 'verdict.json')).toMatchObject({ verdict: 'stalled', arm: null })
    expect(read('ts', 'verdict.json').stalled).toHaveLength(4)
  }, 300_000)
})
