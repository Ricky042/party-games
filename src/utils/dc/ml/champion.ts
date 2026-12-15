// The Champion level (docs/ml.md, decisions 480 and 483): the self-play net of War of Light and, since 2026-12-03, of the base set.
// War of Light's turn moves are thought out in a worker (search.worker.ts): readyChampion asks for the next one, and botStep takes
// it. Answers, and any move the worker didn't give in time, are the net's own. Only a room with a champion loads this.
import type { DcState } from '../../../types/dc'
import { botToAct, setChampion, setWolbChampion } from '../bots/drive'
import { wlbOn } from '../wolPatch'
import type { Move } from '../bots/types'
import { Net, weightsFrom } from './net'
import { netBot } from './netBot'
import { HABITS, sightFor, withPassiveRules } from './rules'
import type { ThinkIn, ThinkOut } from './search.worker'
import { championWeights } from './weights'

/** Past this the net's own move is played. */
const GIVE_UP_MS = 10_000
/** A champion's seat waits this long for the weights, once; after that Master moves for it while they keep coming. */
const WAIT_MS = 4_000
/** After a failed download this long passes before it is asked for again. */
const RETRY_MS = 30_000

let loading: Promise<void> | null = null
let loaded = false
let waited = false
let failedAt = 0
let worker: Worker | null = null
let asked = 0
const replies = new Map<number, (move: Move | null) => void>()
const thinking = new Map<string, Promise<void>>()
const planned = new Map<string, Move>()

/** The moment a move was thought out for. */
const keyOf = (st: DcState, pid: string) => `${pid}:${st.seed}:${st.logCount}:${st.players[pid].hand.length}:${st.turn?.power ?? 0}`

function think(w: Worker, st: DcState, pid: string): Promise<Move | null> {
  const id = ++asked
  return new Promise(resolve => {
    const done = (move: Move | null) => { clearTimeout(timer); replies.delete(id); resolve(move) }
    const timer = setTimeout(() => done(null), GIVE_UP_MS)
    replies.set(id, done)
    w.postMessage({ id, st, pid } satisfies ThinkIn)
  })
}

function startWorker(weights: ArrayBuffer): Worker | null {
  try {
    const w = new Worker(new URL('./search.worker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<ThinkOut>) => replies.get(e.data.id)?.(e.data.move)
    // it can't run here: the net's own moves from now on
    w.onerror = e => { console.warn('champion worker failed', e.message); worker = null; for (const done of [...replies.values()]) done(null) }
    w.postMessage({ weights } satisfies ThinkIn)
    return w
  } catch (e) {
    console.warn('champion worker unavailable', e)
    return null
  }
}

/** Fetch the weights and seat the net as the 'champion' level, once a page load (reload for a newer champion). */
export function loadChampion(): Promise<void> {
  loading ??= (async () => {
    const { weights, name } = await championWeights()
    const net = new Net(weightsFrom(new Float32Array(weights)))
    console.info('War of Light champion bot:', name)
    worker = startWorker(weights)
    const plain = netBot(net, { name: 'champion', see: sightFor(HABITS) })
    setChampion(withPassiveRules({
      ...plain,
      plan(st, pid, legal, rng) {
        const move = planned.get(keyOf(st, pid))
        const same = move && legal.find(x => JSON.stringify(x) === JSON.stringify(move))
        return same ?? plain.plan!(st, pid, legal, rng)
      },
    }, HABITS))
    loaded = true
  })().catch((e: unknown) => {
    loading = null
    failedAt = Date.now()
    // warned here, so once a download and not once for every move waiting on it
    console.warn('champion not ready', e)
    throw e
  })
  return loading
}

// The base set's Champion (2026-12-03, run bppo1, docs/ml.md "The base set's net"): the net's own moves and answers,
// as it was measured in training; no worker search and no War of Light habits.
// Emerald Dawn's (War of Light Balanced, run ppo7b, decision 655) is played the same plain way.
type PlainSet = 'base' | 'wolb'
const plain: Record<PlainSet, { loading: Promise<void> | null; loaded: boolean; waited: boolean; failedAt: number }> = {
  base: { loading: null, loaded: false, waited: false, failedAt: 0 },
  wolb: { loading: null, loaded: false, waited: false, failedAt: 0 },
}

function loadPlain(set: PlainSet): Promise<void> {
  const s = plain[set]
  s.loading ??= (async () => {
    const { weights } = await championWeights(set)
    const bot = netBot(new Net(weightsFrom(new Float32Array(weights))), { name: 'champion' })
    if (set === 'base') setChampion(bot, 'base')
    else setWolbChampion(bot)
    console.info(`${set === 'base' ? 'base set' : 'Emerald Dawn'} champion bot: shipped`)
    s.loaded = true
  })().catch((e: unknown) => {
    s.loading = null
    s.failedAt = Date.now()
    console.warn(`${set} champion not ready`, e)
    throw e
  })
  return s.loading
}

/** Fetch the base set's weights and seat its net as the base 'champion' level, once a page load. */
export const loadBaseChampion = (): Promise<void> => loadPlain('base')
/** Fetch Emerald Dawn's weights and seat its net as an Emerald Dawn room's 'champion' level, once a page load. */
export const loadWolbChampion = (): Promise<void> => loadPlain('wolb')

async function readyPlain(set: PlainSet, mine: boolean): Promise<void> {
  const s = plain[set]
  if (s.loaded) return
  if (!s.loading && Date.now() - s.failedAt < RETRY_MS) return
  const load = loadPlain(set).catch(() => { /* warned in loadPlain; a lower level plays on */ })
  if (!mine || s.waited) return
  await Promise.race([load, new Promise<void>(done => setTimeout(() => { s.waited = true; done() }, WAIT_MS))])
}

/** Load the champion, and if it is its turn in `st`, have its next move thought out before botStep asks for it.
 *  Asking twice about one moment thinks once. It never holds the table for long: other bots don't wait for the weights,
 *  and the champion only once, briefly; until they are in, botStep plays Master for it. */
export async function readyChampion(st: DcState): Promise<void> {
  const who = botToAct(st)
  const mine = !!who && st.players[who.pid]?.bot === 'champion'
  if (!st.wol) return readyPlain('base', mine)
  if (wlbOn(st)) return readyPlain('wolb', mine)
  if (!loaded) {
    if (!loading && Date.now() - failedAt < RETRY_MS) return
    const load = loadChampion().catch(() => { /* warned in loadChampion; Master plays on */ })
    if (!mine || waited) return
    await Promise.race([load, new Promise<void>(done => setTimeout(() => { waited = true; done() }, WAIT_MS))])
    if (!loaded) return
  }
  if (!worker || !st.wol || who?.kind !== 'turn' || !mine) return
  const key = keyOf(st, who.pid)
  let thought = thinking.get(key)
  if (!thought) {
    if (thinking.size > 40) { thinking.clear(); planned.clear() }
    // never rejects: a thought that fails leaves the net's own move, or every bot would wait on it for good
    thought = think(worker, st, who.pid).then(move => { if (move) planned.set(key, move) }, (e: unknown) => console.warn('champion thinking failed', e))
    thinking.set(key, thought)
  }
  await thought
}
