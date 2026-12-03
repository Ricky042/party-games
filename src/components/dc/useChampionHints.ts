// War of Light's Champion hints (decision 484), for this phone's seat: what to show now. The net, its weights and the
// thinking are loaded only by a room with the hints on, and only ever see the room with the hidden piles shuffled away
// (moment.ts, redactFor).
import { useEffect, useRef, useState } from 'react'
import { canAct, hintsOn, promptOf } from '../../utils/dcLogic'
import type { DcState } from '../../types/dc'
import type { Advice } from '../../utils/dc/ml/advice'
import { HINT_RETRY_MS, momentKey, redactFor } from '../../utils/dc/ml/moment'

export interface HintState {
  /** about your turn (hand, rack, a card in full) or about a question a card asks */
  kind: 'turn' | 'answer'
  /** loading: nothing yet · wait: the last advice, while this moment's is worked out · idle: your turn, waiting on others */
  status: 'loading' | 'wait' | 'ready' | 'failed' | 'idle'
  advice: Advice | null
  /** the moment it is about (moment.ts momentKey): "Why?" asks only about this one, and goes back to the rows on a new one */
  key?: string
}

/** A moment settles this long before it is asked about (a pick being changed, a card landing). */
const SETTLE_MS = 150
const KEPT = 16
/** Advice already worked out, so going back to a moment (Undo, unpicking) shows it at once. */
const cache = new Map<string, Advice | null>()

function remember(key: string, advice: Advice | null) {
  cache.delete(key)
  cache.set(key, advice)
  if (cache.size > KEPT) cache.delete(cache.keys().next().value as string)
}

interface Got { key: string; kind: HintState['kind']; advice: Advice | null; failed?: true }

/** `picked`: the cards picked so far in the question open. `paused`: don't ask just now (Play All). Null when there is
 *  nothing to hint at: the hints are off, or it isn't your moment. `fixed` is the lab's. */
export function useChampionHints(gs: DcState | null | undefined, me: string, picked: readonly string[], paused: boolean, fixed?: HintState): HintState | null {
  let kind: HintState['kind'] | null = null
  let idle = false
  if (gs && !fixed && hintsOn(gs) && gs.phase === 'playing' && gs.players[me] && !gs.players[me].bot && !(gs.kicked ?? []).includes(me)) {
    const found = promptOf(gs, me)
    if (found) kind = found.prompt.cardId === '_draft' ? null : 'answer'
    else if (gs.turn?.pid === me && !gs.turn.ending) { kind = 'turn'; idle = !canAct(gs, me) }
  }
  const want = !!kind && !idle && !paused
  const key = want ? momentKey(gs!, me, kind === 'answer' ? picked : []) : ''

  const [got, setGot] = useState<Got | null>(null)
  const [retry, setRetry] = useState(0)
  const now = useRef({ gs, me, picked, kind })
  now.current = { gs, me, picked, kind }

  useEffect(() => {
    if (!key) return
    // the room as it is for this key: by the time the timer fires a newer one may be in, and its advice must not be
    // kept under this moment
    const asked = now.current
    const kindNow = asked.kind!
    if (cache.has(key)) { setGot({ key, kind: kindNow, advice: cache.get(key)! }); return }
    let off = false
    const say = (advice: Advice | null, failed?: true) => { if (!off) setGot({ key, kind: kindNow, advice, ...(failed ? { failed } : {}) }) }
    const t = window.setTimeout(() => {
      import('../../utils/dc/ml/hintsClient').then(({ askHints }) => {
        if (off || !asked.gs) return
        askHints({ key, st: redactFor(asked.gs, asked.me), pid: asked.me, picked: kindNow === 'answer' ? [...asked.picked] : [] }, out => {
          if (out === 'failed') { say(null, true); return }
          if (out.advice?.thought !== 'pending' && !out.advice?.more) remember(key, out.advice)
          say(out.advice)
        })
      }).catch((e: unknown) => { console.warn('champion hints unavailable', e); say(null, true) })
    }, SETTLE_MS)
    return () => { off = true; clearTimeout(t) }
  }, [key, retry])

  const failed = !!got?.failed
  useEffect(() => {
    if (!failed) return
    const t = window.setTimeout(() => { setGot(null); setRetry(n => n + 1) }, HINT_RETRY_MS)
    return () => clearTimeout(t)
  }, [failed, key])

  if (fixed) return fixed
  if (!kind) return null
  if (got && got.key === key) return { kind, status: got.failed ? 'failed' : 'ready', advice: got.advice, key }
  const last = got && got.kind === kind ? got.advice : null
  if (idle) return { kind, status: 'idle', advice: last }
  return { kind, status: last ? 'wait' : 'loading', advice: last, ...(key ? { key } : {}) }
}
