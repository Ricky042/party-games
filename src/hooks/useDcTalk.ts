// Table talk for the DC game (final_A/dc-chat §8), read and sent through useGame: the game's messages, and the
// emotes that arrived lately (each kept 10 s, longer than any plays, for the screen's layer to pick up by its stamp).
import { useCallback, useEffect, useMemo, useState } from 'react'
import { clearChat, sendChat, sendEmote, subscribeTalk } from './talkStore'
import type { DcChatMsg, DcEmote, DcEmoteMood } from '../types/dc'

const EMOTE_KEEP_MS = 10_000

export interface DcTalk {
  chat: DcChatMsg[]
  /** the messages have come in once (those are old news: no badge, no bubbles) */
  chatReady: boolean
  /** emotes received since this phone subscribed, newest last, the last 10 s of them */
  emotes: DcEmote[]
  /** false when the server refused it (inside the 3 s cooldown) or it didn't reach the room */
  sendEmote: (mood: DcEmoteMood) => Promise<boolean>
  sendChat: (text: string, turn?: string) => Promise<void>
  clearChat: () => Promise<void>
  /** the host's phone, for a bot's seat (Champion trash talk): an emote, a message */
  emoteAs: (pid: string, mood: DcEmoteMood) => Promise<boolean>
  sayAs: (pid: string, text: string, turn?: string) => Promise<void>
}

export function useDcTalk(roomCode: string, myPlayerId: string, active: boolean): DcTalk {
  const [chat, setChat] = useState<DcChatMsg[]>([])
  const [emotes, setEmotes] = useState<DcEmote[]>([])
  const [chatReady, setChatReady] = useState(false)
  useEffect(() => {
    setChat([]); setEmotes([]); setChatReady(false)
    if (!active || !roomCode) return
    return subscribeTalk(roomCode, {
      chat: msgs => { setChat(msgs); setChatReady(true) },
      emote: e => setEmotes(list => [...list.filter(x => Date.now() - x.at < EMOTE_KEEP_MS && !(x.from === e.from && x.at === e.at)), e]),
    })
  }, [roomCode, active])
  const emote = useCallback((mood: DcEmoteMood) => sendEmote(roomCode, myPlayerId, mood).then(() => true, () => false), [roomCode, myPlayerId])
  const say = useCallback((text: string, turn?: string) => sendChat(roomCode, myPlayerId, text, turn), [roomCode, myPlayerId])
  const clear = useCallback(() => clearChat(roomCode), [roomCode])
  const emoteAs = useCallback((pid: string, mood: DcEmoteMood) => sendEmote(roomCode, pid, mood).then(() => true, () => false), [roomCode])
  const sayAs = useCallback((pid: string, text: string, turn?: string) => sendChat(roomCode, pid, text, turn), [roomCode])
  return useMemo(() => ({ chat, chatReady, emotes, sendEmote: emote, sendChat: say, clearChat: clear, emoteAs, sayAs }), [chat, chatReady, emotes, emote, say, clear, emoteAs, sayAs])
}
