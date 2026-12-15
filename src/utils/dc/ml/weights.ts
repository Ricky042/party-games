// The nets' weights, fetched once a page load per set and shared by whatever plays them (the Champion bot, champion.ts,
// and War of Light's hints, hintsClient.ts). The app gets the shipped file (src/data/ml/, tools/ml/ship-champion.mjs);
// the dev server War of Light's training run's newest champion, if there is one (vite.config.ts). The base set's net
// (2026-12-03, run bppo1) and Emerald Dawn's (War of Light Balanced, 2026-12-15, run ppo7b, decision 655) have only their
// shipped files.
import shipped from '../../../data/ml/wolChampion.bin?url'
import shippedBase from '../../../data/ml/baseChampion.bin?url'
import shippedWolb from '../../../data/ml/wolbChampion.bin?url'

/** The sets with a Champion net (levels.ts CHAMPION_SETS lists the ones the lobby offers); 'wolb' is Emerald Dawn. */
export type NetSet = 'wol' | 'base' | 'wolb'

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

async function fetchWeights(set: NetSet): Promise<ChampionWeights> {
  if (set === 'base') return { weights: (await get(shippedBase)).body, name: 'shipped' }
  if (set === 'wolb') return { weights: (await get(shippedWolb)).body, name: 'shipped' }
  if (import.meta.env.DEV) {
    try {
      const r = await get('/__ml/champion')
      return { weights: r.body, name: r.headers.get('x-champion') ?? 'newest' }
    } catch { /* no run here: the shipped one */ }
  }
  return { weights: (await get(shipped)).body, name: 'shipped' }
}

const loading: Partial<Record<NetSet, Promise<ChampionWeights>>> = {}
let got = ''

/** The weights (reload the page for a newer champion). A failed download is asked for again by the next caller. */
export function championWeights(set: NetSet = 'wol'): Promise<ChampionWeights> {
  loading[set] ??= fetchWeights(set).then(w => { if (set === 'wol') got = w.name; return w }, (e: unknown) => { delete loading[set]; throw e })
  return loading[set]!
}

/** Which War of Light weights this page has ('': none yet). Never asks for them. */
export const championName = (): string => got
