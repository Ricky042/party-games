// Dev server only (docs/ml.md, decision 480): playing the newest self-play champion on the LAN. vite.config.ts serves its
// weights from sim-out/ml/; a build has neither, and this file is only ever imported behind import.meta.env.DEV.
import { setChampion } from '../bots/drive'
import { Net, weightsFrom } from './net'
import { netBot } from './netBot'

let loading: Promise<void> | null = null

/** Fetch the weights and seat the net as the 'champion' level, once a page load (reload for a newer champion). */
export function loadChampion(): Promise<void> {
  loading ??= (async () => {
    const r = await fetch('/__ml/champion')
    if (!r.ok) throw new Error(`no champion weights (${r.status})`)
    const net = new Net(weightsFrom(new Float32Array(await r.arrayBuffer())))
    console.info('War of Light champion bot:', r.headers.get('x-champion'))
    setChampion(netBot(net, { name: 'champion' }))
  })().catch((e: unknown) => { loading = null; throw e })
  return loading
}
