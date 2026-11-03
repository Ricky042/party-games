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
