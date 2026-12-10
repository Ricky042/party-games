// Table talk in the DC labs: what `game.dcTalk` is on a real table (hooks/useDcTalk.ts), kept here on the one phone that
// plays every seat, with the server's 3 s emote cooldown. A situation's steps can make another seat send (`say`).
import { useCallback, useMemo, useRef, useState } from 'react'
import type { DcTalk } from '../hooks/useDcTalk'
import type { DcChatMsg, DcEmote, DcEmoteMood } from '../types/dc'
import { DC_CHAT_MAX, DC_EMOTE_COOLDOWN_MS } from '../types/dc'

/** Something another seat sends in a lab situation: an emote, or a message. */
export interface LabSay { from: string; mood?: DcEmoteMood; text?: string }

export function useLabTalk(me: string, turn: () => string) {
  const [chat, setChat] = useState<DcChatMsg[]>([])
  const [emotes, setEmotes] = useState<DcEmote[]>([])
  const last = useRef<Record<string, number>>({})
  const n = useRef(0)
  const emote = useCallback((from: string, mood: DcEmoteMood) => {
    const at = Date.now()
    if (at < (last.current[from] ?? 0) + DC_EMOTE_COOLDOWN_MS) return false
    last.current[from] = at
    setEmotes(list => [...list.filter(e => at - e.at < 10_000), { from, mood, at }])
    return true
  }, [])
  const say = useCallback((from: string, text: string) => {
    const t = text.trim()
    if (!t || t.length > DC_CHAT_MAX) return
    setChat(list => [...list, { id: 'lab' + (++n.current), from, text: t, at: Date.now(), turn: turn() }])
  }, [turn])
  const talk: DcTalk = useMemo(() => ({
    chat, chatReady: true, emotes,
    sendEmote: async (mood: DcEmoteMood) => emote(me, mood),
    sendChat: async (text: string) => say(me, text),
    clearChat: async () => setChat([]),
    emoteAs: async (pid: string, mood: DcEmoteMood) => emote(pid, mood),
    sayAs: async (pid: string, text: string) => say(pid, text),
  }), [chat, emotes, emote, say, me])
  const inject = useCallback((s: LabSay) => { if (s.mood) emote(s.from, s.mood); if (s.text) say(s.from, s.text) }, [emote, say])
  const reset = useCallback(() => { setChat([]); setEmotes([]); last.current = {} }, [])
  return { talk, inject, reset }
}
