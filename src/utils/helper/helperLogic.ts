// The Helper's rules, pure: which tip is next, what's new, whether to offer. Storage is on this phone only
// (localStorage, key `pg-helper-<game>`); every read and write may fail and then the offer shows again.
import type { HelperContent, HelperCtx, HelperSaved, HelperTip, WhatsNewItem } from '../../helper/types'

export const emptySaved = (version: number): HelperSaved => ({ seen: [], version, plays: 0 })

/** Reads whatever was stored, tolerating junk. `current` is the content version for a fresh phone. */
export function parseSaved(raw: unknown, current: number): HelperSaved {
  if (!raw || typeof raw !== 'object') return emptySaved(current)
  const r = raw as Record<string, unknown>
  const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  const out: HelperSaved = {
    seen: strings(r.seen),
    version: typeof r.version === 'number' && Number.isFinite(r.version) ? r.version : current,
    plays: typeof r.plays === 'number' && r.plays > 0 ? Math.floor(r.plays) : 0,
  }
  if (r.offer === 'on' || r.offer === 'off') out.offer = r.offer
  const q = strings(r.queued)
  if (q.length) out.queued = q
  return out
}

/** Offer the tutorial helper until the player has answered. */
export const shouldOffer = (s: HelperSaved) => s.offer === undefined

export const acceptOffer = (s: HelperSaved): HelperSaved => ({ ...s, offer: 'on' })
export const declineOffer = (s: HelperSaved): HelperSaved => ({ ...s, offer: 'off' })
/** "I've played before": no tutorial, and the phone is taken to be at the baseline version, so the news shows. */
export const playedBefore = (s: HelperSaved, baseline: number): HelperSaved => ({ ...s, offer: 'off', version: baseline, plays: Math.max(1, s.plays) })

export const setTipsOn = (s: HelperSaved, on: boolean): HelperSaved => ({ ...s, offer: on ? 'on' : 'off' })

export function markSeen(s: HelperSaved, id: string): HelperSaved {
  if (s.seen.includes(id)) return s
  const { queued, ...rest } = s
  const left = (queued ?? []).filter(q => q !== id)
  return { ...rest, seen: [...s.seen, id], ...(left.length ? { queued: left } : null) }
}

/** "Show tips again": forget what's been seen and turn tips on. */
export const resetTips = (s: HelperSaved): HelperSaved => {
  const { queued: _q, ...rest } = s
  void _q
  return { ...rest, seen: [], offer: 'on' }
}

/** One more room played; also records the content version as seen once its news was shown. */
export const countPlay = (s: HelperSaved): HelperSaved => ({ ...s, plays: s.plays + 1 })

/**
 * The next tip to show: the first, in priority order, whose moment has come and that hasn't been seen.
 * Tips are on when the player accepted; a tip added since the version they last saw shows even if they skipped;
 * a tip queued by "Show me" on a news card shows regardless.
 */
export function nextTip(content: HelperContent, ctx: HelperCtx, s: HelperSaved): HelperTip | null {
  const on = s.offer === 'on'
  for (const t of content.tips) {
    if (s.seen.includes(t.id) || !t.when(ctx)) continue
    const queued = !!s.queued?.includes(t.id)
    const fresh = t.since !== undefined && t.since > s.version
    if (on || queued || (fresh && s.plays > 0)) return t
  }
  return null
}

/** News for a player who has played before and whose last-seen version is behind. A fresh phone sees none. */
export function newsFor(content: HelperContent, s: HelperSaved): WhatsNewItem[] {
  if (s.plays <= 0 || s.version >= content.version) return []
  return content.news.filter(n => n.version > s.version && n.version <= content.version).slice(0, 12)
}

/** The news card was closed: the phone is now up to date. "Show me" queues the tips the items link to. */
export function closeNews(content: HelperContent, s: HelperSaved, showMe: boolean): HelperSaved {
  const items = newsFor(content, s)
  const queued = showMe ? items.map(n => n.tipId).filter((x): x is string => !!x && !s.seen.includes(x)) : []
  const merged = [...new Set([...(s.queued ?? []), ...queued])]
  const { queued: _q, ...rest } = s
  void _q
  return { ...rest, version: content.version, ...(merged.length ? { queued: merged } : null) }
}

// ── storage ────────────────────────────────────────────────────────────────────────────────────

const key = (game: string) => `pg-helper-${game}`

export function loadSaved(game: string, current: number): HelperSaved {
  try {
    const raw = localStorage.getItem(key(game))
    return parseSaved(raw ? JSON.parse(raw) : null, current)
  } catch { return emptySaved(current) }
}

export function saveSaved(game: string, s: HelperSaved) {
  try { localStorage.setItem(key(game), JSON.stringify(s)) } catch { /* not kept: the offer shows again */ }
}
