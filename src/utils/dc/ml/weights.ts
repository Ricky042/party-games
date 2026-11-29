// The War of Light net's weights, fetched once a page load and shared by whatever plays them (the Champion bot,
// champion.ts, and the hints, hintsClient.ts). The app gets the shipped file (src/data/ml/,
// tools/ml/ship-champion.mjs); the dev server the training run's newest champion, if there is one (vite.config.ts).
import shipped from '../../../data/ml/wolChampion.bin?url'

/** A download is only given up as dead after this long (a slow phone gets there in the end). */
const LOAD_MS = 180_000

export interface ChampionWeights { weights: ArrayBuffer; name: string }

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

async function fetchWeights(): Promise<ChampionWeights> {
  if (import.meta.env.DEV) {
    try {
      const r = await get('/__ml/champion')
      return { weights: r.body, name: r.headers.get('x-champion') ?? 'newest' }
    } catch { /* no run here: the shipped one */ }
  }
  return { weights: (await get(shipped)).body, name: 'shipped' }
}

let loading: Promise<ChampionWeights> | null = null
let got = ''

/** The weights (reload the page for a newer champion). A failed download is asked for again by the next caller. */
export function championWeights(): Promise<ChampionWeights> {
  loading ??= fetchWeights().then(w => { got = w.name; return w }, (e: unknown) => { loading = null; throw e })
  return loading
}

/** Which weights this page has ('': none yet). Never asks for them. */
export const championName = (): string => got
