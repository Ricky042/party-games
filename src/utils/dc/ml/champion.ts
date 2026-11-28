// The War of Light Champion level (docs/ml.md, decisions 480 and 483): the self-play net. The app plays the shipped one
// (src/data/ml/, tools/ml/ship-champion.mjs); the dev server plays the training run's newest instead (vite.config.ts).
// Its turn moves are thought out in a worker (search.worker.ts): readyChampion asks for the next one, and botStep takes
// it. Answers, and any move the worker didn't give in time, are the net's own. Only a room with a champion loads this.
import shipped from '../../../data/ml/wolChampion.bin?url'
import type { DcState } from '../../../types/dc'
import { botToAct, setChampion } from '../bots/drive'
import type { Move } from '../bots/types'
import { Net, weightsFrom } from './net'
import { netBot } from './netBot'
import type { ThinkIn, ThinkOut } from './search.worker'

/** Past this the net's own move is played. */
const GIVE_UP_MS = 10_000
/** A champion's seat waits this long for the weights, once; after that Master moves for it while they keep coming. */
const WAIT_MS = 4_000
/** A download is only given up as dead after this long (a slow phone gets there in the end)... */
const LOAD_MS = 180_000
/** ...and after a failed one this long passes before it is asked for again. */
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

async function get(url: string): Promise<{ body: ArrayBuffer; headers: Headers }> {
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), LOAD_MS)
  try {
    const r = await fetch(url, { signal: stop.signal })
    if (!r.ok) throw new Error(`no champion weights (${r.status})`)
    // the body is under the same time limit
    return { body: await r.arrayBuffer(), headers: r.headers }
  } finally { clearTimeout(timer) }
}

/** The weights to play: on the dev server the newest champion of the training run, if there is one; else the shipped. */
async function fetchWeights(): Promise<{ weights: ArrayBuffer; name: string }> {
  if (import.meta.env.DEV) {
    try {
      const r = await get('/__ml/champion')
      return { weights: r.body, name: r.headers.get('x-champion') ?? 'newest' }
    } catch { /* no run here: the shipped one */ }
  }
  return { weights: (await get(shipped)).body, name: 'shipped' }
}

/** Fetch the weights and seat the net as the 'champion' level, once a page load (reload for a newer champion). */
export function loadChampion(): Promise<void> {
  loading ??= (async () => {
    const { weights, name } = await fetchWeights()
    const net = new Net(weightsFrom(new Float32Array(weights)))
    console.info('War of Light champion bot:', name)
    worker = startWorker(weights)
    const plain = netBot(net, { name: 'champion' })
    setChampion({
      ...plain,
      plan(st, pid, legal, rng) {
        const move = planned.get(keyOf(st, pid))
        const same = move && legal.find(x => JSON.stringify(x) === JSON.stringify(move))
        return same ?? plain.plan!(st, pid, legal, rng)
      },
    })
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

/** Load the champion, and if it is its turn in `st`, have its next move thought out before botStep asks for it.
 *  Asking twice about one moment thinks once. It never holds the table for long: other bots don't wait for the weights,
 *  and the champion only once, briefly; until they are in, botStep plays Master for it. */
export async function readyChampion(st: DcState): Promise<void> {
  const who = botToAct(st)
  const mine = !!who && st.players[who.pid]?.bot === 'champion'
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
