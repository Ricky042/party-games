// Table talk's Firebase side (final_A/dc-chat §8): `talk/{roomCode}`, beside the room. `emotes/{pid}` holds each
// player's latest emote (overwritten, never kept); `chat/{id}` the game's messages. Both are stamped with the server's
// clock, and the rules refuse an emote within 3 s of the last and a message outside 1–200 characters.
import { ref, onValue, push, set, remove, serverTimestamp } from 'firebase/database'
import { db } from '../firebase'
import { DC_CHAT_MAX, DC_EMOTE_MOODS } from '../types/dc'
import type { DcChatMsg, DcEmote, DcEmoteMood } from '../types/dc'

export const talkPath = (roomCode: string) => `talk/${roomCode}`

/** Under the 3 s cooldown, over the gap between a local write's guessed stamp and the server's. */
const NEW_EMOTE_MS = 2000

const isMood =(v: unknown): v is DcEmoteMood => (DC_EMOTE_MOODS as readonly unknown[]).includes(v)

/** The messages, oldest first, and every emote sent after subscribing (one call each; the ones already there when
 *  it starts are old news, not played). */
export function subscribeTalk(roomCode: string, on: { chat: (msgs: DcChatMsg[]) => void; emote: (e: DcEmote) => void }): () => void {
  const offChat = onValue(ref(db, `${talkPath(roomCode)}/chat`), snap => {
    const msgs: DcChatMsg[] = []
    snap.forEach(c => {
      const v = c.val() as Partial<DcChatMsg>
      if (typeof v?.text === 'string' && typeof v.from === 'string') msgs.push({ id: c.key ?? '', from: v.from, text: v.text, at: Number(v.at) || 0, ...(typeof v.turn === 'string' ? { turn: v.turn } : {}) })
    })
    on.chat(msgs.sort((a, b) => a.at - b.at))
  })
  // the stamp of each player's last emote played. Firebase shows your own write at once with its guess at the server's
  // clock, then again with the server's stamp (or takes it back if refused): only one at least NEW_EMOTE_MS after the
  // last counts, so neither plays twice, and a refused one never plays (the cooldown is longer)
  let last: Record<string, number> | null = null
  const offEmotes = onValue(ref(db, `${talkPath(roomCode)}/emotes`), snap => {
    const first = !last
    const seen: Record<string, number> = last ?? {}
    snap.forEach(c => {
      const v = c.val() as Partial<DcEmote>
      const at = Number(v?.at) || 0
      const pid = c.key ?? ''
      if (first) { seen[pid] = at; return }
      if (at >= (seen[pid] ?? 0) + NEW_EMOTE_MS && isMood(v?.mood)) { seen[pid] = at; on.emote({ from: pid, mood: v.mood, at }) }
    })
    last = seen
  })
  return () => { offChat(); offEmotes() }
}

/** Send an emote. Refused (rejects) inside the 3 s cooldown. */
export function sendEmote(roomCode: string, pid: string, mood: DcEmoteMood): Promise<void> {
  return set(ref(db, `${talkPath(roomCode)}/emotes/${pid}`), { mood, at: serverTimestamp() })
}

/** Send a message: trimmed, 1–200 characters (anything else isn't sent). `turn`: whose turn it is. */
export async function sendChat(roomCode: string, pid: string, text: string, turn?: string): Promise<void> {
  const t = text.trim()
  if (!t || t.length > DC_CHAT_MAX) return
  await push(ref(db, `${talkPath(roomCode)}/chat`), { from: pid, text: t, at: serverTimestamp(), ...(turn ? { turn } : {}) })
}

/** A new game starts with an empty CHAT. */
export function clearChat(roomCode: string): Promise<void> {
  return remove(ref(db, `${talkPath(roomCode)}/chat`))
}

// ── The crowd: watchers' emotes (decision 639) ──
// `talk/{roomCode}/crowd/{uid}` holds each watcher's latest emote, overwritten. Only watchers write it (the rules check
// the watcher mark, the 3 s cooldown and that watching is on); every phone in the room plays each one once.
export const CROWD_EMOTES = ['pow', 'wow', 'haha', 'oof', 'gg', 'clutch', 'boo', 'popcorn'] as const
export type CrowdEmote = typeof CROWD_EMOTES[number]
export const CROWD_COOLDOWN_MS = 3000
export interface CrowdBurst { from: string; e: CrowdEmote; at: number; name?: string }
/** An emote stamped longer ago than this is a stale one (the room's data arriving after an empty first look), not played. */
const STALE_MS = 12000
const isCrowd = (v: unknown): v is CrowdEmote => (CROWD_EMOTES as readonly unknown[]).includes(v)

/** Send a crowd emote as a watcher. Refused (rejects) inside the cooldown or when this phone isn't marked as watching. */
export function sendCrowd(roomCode: string, uid: string, e: CrowdEmote, name?: string): Promise<void> {
  const n = name?.trim().slice(0, 20)
  return set(ref(db, `${talkPath(roomCode)}/crowd/${uid}`), { e, at: serverTimestamp(), ...(n ? { name: n } : {}) })
}

/** Every crowd emote sent after subscribing, one call each (the ones there already are old news). Like the table's emotes,
 *  a write is seen twice (the local guess at the server's clock, then the server's): only a stamp at least NEW_EMOTE_MS after
 *  the last one from that watcher counts, so it plays once, and a refused one (taken back) never plays. */
export function subscribeCrowd(roomCode: string, on: (b: CrowdBurst) => void): () => void {
  let last: Record<string, number> | null = null
  return onValue(ref(db, `${talkPath(roomCode)}/crowd`), snap => {
    const first = !last
    const seen: Record<string, number> = last ?? {}
    snap.forEach(c => {
      const v = c.val() as { e?: unknown; at?: unknown; name?: unknown } | null
      const at = Number(v?.at) || 0
      const uid = c.key ?? ''
      if (first) { seen[uid] = at; return }
      if (at >= (seen[uid] ?? 0) + NEW_EMOTE_MS && Date.now() - at < STALE_MS && isCrowd(v?.e)) {
        seen[uid] = at
        on({ from: uid, e: v.e, at, ...(typeof v.name === 'string' && v.name ? { name: v.name } : {}) })
      }
    })
    last = seen
  }, () => {})
}
