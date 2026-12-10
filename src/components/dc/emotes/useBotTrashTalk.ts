// The host's phone speaks for the Champion seats (trashTalk.ts): it watches the room, and the table talk the humans send,
// and has a bot emote and chat back after a beat, as a person would. Held back so it stays funny: one emote per bot every
// few seconds, one line per bot every LINE_GAP_MS (the start and end of the game excepted), a human kept waiting teased once.
import { useEffect, useRef } from 'react'
import type { DcTalk } from '../../../hooks/useDcTalk'
import type { DcState } from '../../../types/dc'
import { trashFor, trashMoments, trashTalkers, type TrashEvent } from './trashTalk'

const EMOTE_GAP_MS = 4000
const LINE_GAP_MS = 14_000
const IDLE_MS = 45_000

export function useBotTrashTalk(gs: DcState | null | undefined, talk: DcTalk | undefined, on: boolean) {
  const prev = useRef<DcState | null>(null)
  const used = useRef(new Set<string>())
  const lastEmote = useRef<Record<string, number>>({})
  const lastLine = useRef<Record<string, number>>({})
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const talkRef = useRef(talk)
  talkRef.current = talk
  const gsRef = useRef(gs)
  gsRef.current = gs
  const bots = gs && on ? trashTalkers(gs) : []
  const active = bots.length > 0 && !!talk

  // say it after a beat (a person needs a moment to type), inside the gaps
  const speak = useRef((m: Parameters<typeof trashFor>[0]) => {
    const st = gsRef.current
    const t = talkRef.current
    if (!st || !t) return
    const humans = st.seatOrder.filter(id => st.players[id] && !st.players[id].bot).map(id => st.players[id].name).filter(Boolean)
    const said = trashFor(m, trashTalkers(st), Math.random, used.current, humans)
    if (!said) return
    const now = Date.now()
    const always = m.event === 'botWins' || m.event === 'botLoses' || m.event === 'start'
    if (!always && now < (lastEmote.current[said.pid] ?? 0) + EMOTE_GAP_MS) return
    lastEmote.current[said.pid] = now
    const line = said.line && (always || now >= (lastLine.current[said.pid] ?? 0) + LINE_GAP_MS) ? said.line : undefined
    if (line) lastLine.current[said.pid] = now
    const wait = 700 + Math.random() * 1300
    timers.current.push(setTimeout(() => { void talkRef.current?.emoteAs(said.pid, said.mood) }, wait))
    if (line) timers.current.push(setTimeout(() => { void talkRef.current?.sayAs(said.pid, line, gsRef.current?.turn?.pid) }, wait + 900 + line.length * 35))
  })

  // the room: what just happened
  useEffect(() => {
    const before = prev.current
    prev.current = gs ?? null
    if (!active || !gs || !before || before.createdAt !== gs.createdAt) return
    // a new game: a clean slate of lines
    if (before.phase !== 'playing' && gs.phase === 'playing') used.current.clear()
    // one moment per write (the biggest), so a long chain of moves doesn't turn into a wall of chat
    const ms = trashMoments(before, gs)
    const rank: TrashEvent[] = ['botWins', 'botLoses', 'start', 'botVillain', 'humanVillain', 'botHit', 'humanBigTurn', 'botBigTurn', 'humanWeakness', 'botBigBuy', 'humanSmallTurn']
    const m = ms.sort((a, b) => rank.indexOf(a.event) - rank.indexOf(b.event))[0]
    if (m) speak.current(m)
  }, [gs, active])

  // a human sitting on their turn: teased once a turn
  const turnPid = gs?.phase === 'playing' ? gs.turn?.pid ?? '' : ''
  const turnHuman = !!turnPid && !!gs?.players[turnPid] && !gs.players[turnPid].bot
  const idleFor = turnHuman && active ? `${turnPid}:${gs?.turnCount ?? 0}` : ''
  useEffect(() => {
    if (!idleFor || !gs) return
    const name = gs.players[turnPid]?.name
    const t = setTimeout(() => speak.current({ event: 'idle', name }), IDLE_MS)
    return () => clearTimeout(t)
    // once per human turn
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idleFor])

  // the humans' table talk: a message or an emote gets one back, some of the time
  const seenChat = useRef<number | null>(null)
  const chat = talk?.chat
  useEffect(() => {
    if (!chat || !talk?.chatReady) return
    const st = gsRef.current
    const newest = chat.length ? chat[chat.length - 1].at : 0
    if (seenChat.current === null || !active || !st) { seenChat.current = newest; return }
    const fresh = chat.filter(c => c.at > (seenChat.current ?? 0))
    seenChat.current = Math.max(seenChat.current, newest)
    const human = fresh.find(c => st.players[c.from] && !st.players[c.from].bot)
    if (human) speak.current({ event: 'chatBack', name: st.players[human.from].name })
  }, [chat, talk?.chatReady, active])
  const seenEmote = useRef(0)
  const emotes = talk?.emotes
  useEffect(() => {
    const st = gsRef.current
    if (!emotes?.length || !st) return
    const fresh = emotes.filter(e => e.at > seenEmote.current)
    seenEmote.current = Math.max(seenEmote.current, ...emotes.map(e => e.at))
    if (!active) return
    const human = fresh.find(e => st.players[e.from] && !st.players[e.from].bot)
    if (human) speak.current({ event: 'emoteBack', name: st.players[human.from].name })
  }, [emotes, active])

  useEffect(() => () => { timers.current.forEach(clearTimeout); timers.current = [] }, [])
}
