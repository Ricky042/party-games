// Dev server only (docs/ml.md, decision 480): playing the newest self-play champion on the LAN. vite.config.ts serves its
// weights from sim-out/ml/; a build has neither, and this file is only ever imported behind import.meta.env.DEV.
// Its turn moves are thought out in a worker (search.worker.ts): readyChampion asks for the next one, and botStep takes
// it. Answers, and any move the worker didn't give in time, are the net's own.
import type { DcState } from '../../../types/dc'
import { botToAct, setChampion } from '../bots/drive'
import type { Move } from '../bots/types'
import { Net, weightsFrom } from './net'
import { netBot } from './netBot'
import type { ThinkIn, ThinkOut } from './search.worker'

/** Past this the net's own move is played. */
const GIVE_UP_MS = 10_000

let loading: Promise<void> | null = null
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
    const r = await fetch('/__ml/champion')
    if (!r.ok) throw new Error(`no champion weights (${r.status})`)
    const weights = await r.arrayBuffer()
    const net = new Net(weightsFrom(new Float32Array(weights)))
    console.info('War of Light champion bot:', r.headers.get('x-champion'))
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
  })().catch((e: unknown) => { loading = null; throw e })
  return loading
}

/** Load the champion, and if it is its turn in `st`, have its next move thought out before botStep asks for it.
 *  Asking twice about one moment thinks once. */
export async function readyChampion(st: DcState): Promise<void> {
  await loadChampion()
  const who = botToAct(st)
  if (!worker || !st.wol || who?.kind !== 'turn' || st.players[who.pid]?.bot !== 'champion') return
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
