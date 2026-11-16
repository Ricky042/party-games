// The Helper's state in a screen: what to show now (the first-game offer, then "what's new", then a tip), and the
// answers. Everything is on this phone only (utils/helper/helperLogic.ts). It never writes to the room.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { HelperContent, HelperCtx, HelperSaved, HelperTip, WhatsNewItem } from './types'
import {
  acceptOffer, closeNews, countPlay, declineOffer, loadSaved, markSeen, newsFor, nextTip, playedBefore, resetTips, saveSaved, setTipsOn, shouldOffer,
} from '../utils/helper/helperLogic'

export interface HelperApi {
  /** the first-game offer is up */
  offer: boolean
  news: WhatsNewItem[]
  tip: HelperTip | null
  on: boolean
  accept: () => void
  skip: () => void
  /** "I've played before" (only for content with a baseline) */
  played: (() => void) | null
  dismissTip: () => void
  closeNews: (showMe: boolean) => void
  setOn: (on: boolean) => void
  replay: () => void
}

/**
 * `roomKey` identifies the room (so a room counts as one play); `settled` is false while something is moving or a
 * prompt is up, and nothing shows then; `enabled` is false where the Helper has no place (a lab, the tutorial).
 */
export function useHelper(content: HelperContent, ctx: HelperCtx, o: { roomKey: string; settled?: boolean; enabled?: boolean }): HelperApi {
  const { game, version } = content
  const [saved, setSaved] = useState<HelperSaved>(() => loadSaved(game, version))
  const enabled = o.enabled !== false
  const update = useCallback((f: (s: HelperSaved) => HelperSaved) => {
    setSaved(s => { const n = f(s); saveSaved(game, n); return n })
  }, [game])

  // a room is one play; counted after the first look, so the offer and the news judge what came before
  const counted = useRef('')
  useEffect(() => {
    if (!enabled || counted.current === o.roomKey) return
    counted.current = o.roomKey
    update(countPlay)
  }, [enabled, o.roomKey, update])

  const settled = o.settled !== false
  const offer = enabled && settled && shouldOffer(saved)
  const news = useMemo(() => (enabled && settled && !shouldOffer(saved) ? newsFor(content, saved) : []), [enabled, settled, content, saved])
  const tip = enabled && settled && !offer && news.length === 0 ? nextTip(content, ctx, saved) : null

  // a tip that goes away by itself (the moment passed) counts as seen
  const shown = useRef<string | null>(null)
  useEffect(() => {
    const was = shown.current
    shown.current = tip?.id ?? null
    if (was && was !== tip?.id) update(s => markSeen(s, was))
  }, [tip?.id, update])

  return {
    offer, news, tip, on: saved.offer === 'on',
    accept: () => update(acceptOffer),
    skip: () => update(declineOffer),
    played: content.baseline === undefined ? null : () => update(s => playedBefore(s, content.baseline as number)),
    dismissTip: () => { if (tip) update(s => markSeen(s, tip.id)) },
    closeNews: showMe => update(s => closeNews(content, s, showMe)),
    setOn: on => update(s => setTipsOn(s, on)),
    replay: () => update(resetTips),
  }
}
