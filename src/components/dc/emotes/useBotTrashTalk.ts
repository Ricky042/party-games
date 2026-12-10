// The host's phone speaks for the Champion seats (trashTalk.ts): it watches the room, and the table talk the humans send,
// and has a bot emote and chat back after a beat, as a person would. Everything the bots say goes through one queue for
// the whole table (the user, 2026-12-10: "make sure that they're not all dropping lines at once if there's multiple
// bots"): a line holds the floor for LINE_FLOOR_MS, an emote alone for EMOTE_FLOOR_MS, and a reaction that would wait
// longer than STALE_MS is dropped rather than said late. Each bot also keeps its own gaps. The game opens with a
// Champion's monologue (trashMonologues.ts).
import { useEffect, useRef } from 'react'
import type { DcTalk } from '../../../hooks/useDcTalk'
import type { DcState } from '../../../types/dc'
import { DC_EMOTE_COOLDOWN_MS } from '../../../types/dc'
import { monologueFor, trashFor, trashMoments, trashTalkers, type TrashEvent, type TrashSay } from './trashTalk'

const EMOTE_GAP_MS = 4000
const LINE_GAP_MS = 10_000
const IDLE_MS = 45_000
/** the table's floor: after a line, after an emote alone */
export const LINE_FLOOR_MS = 4500
export const EMOTE_FLOOR_MS = 1500
/** a reaction later than this is old news */
export const STALE_MS = 12_000

/** When each thing in a row is said, from `now`, with the table free from `floor`: emote first, the line after a moment
 *  to type it. Returns the times and when the table is free again; null when the first would be stale. */
export function scheduleSays(says: TrashSay[], now: number, floor: number, beat: number, urgent: boolean, emoteFree: Record<string, number> = {}) {
  let at = Math.max(now + beat, floor)
  if (!urgent && at - now > STALE_MS) return null
  const free = { ...emoteFree }
  const out: { say: TrashSay; emoteAt?: number; lineAt?: number }[] = []
  for (const say of says) {
    // the server refuses a bot's second emote inside its cooldown
    const emoteAt = say.mood ? Math.max(at, free[say.pid] ?? 0) : undefined
    if (emoteAt !== undefined) free[say.pid] = emoteAt + DC_EMOTE_COOLDOWN_MS + 200
    const lineAt = say.line ? (emoteAt ?? at) + (say.mood ? 900 : 0) + 500 + say.line.length * 35 : undefined
    out.push({ say, ...(emoteAt !== undefined ? { emoteAt } : {}), ...(lineAt !== undefined ? { lineAt } : {}) })
    at = lineAt !== undefined ? lineAt + LINE_FLOOR_MS : (emoteAt ?? at) + EMOTE_FLOOR_MS
  }
  return { out, floor: at, emoteFree: free }
}

export function useBotTrashTalk(gs: DcState | null | undefined, talk: DcTalk | undefined, on: boolean) {
  const prev = useRef<DcState | null>(null)
  const used = useRef(new Set<string>())
  const lastEmote = useRef<Record<string, number>>({})
  const lastLine = useRef<Record<string, number>>({})
  const floor = useRef(0)
  const emoteFree = useRef<Record<string, number>>({})
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const talkRef = useRef(talk)
  talkRef.current = talk
  const gsRef = useRef(gs)
  gsRef.current = gs
  const bots = gs && on ? trashTalkers(gs) : []
  const active = bots.length > 0 && !!talk

  const humansOf = (st: DcState) => st.seatOrder.filter(id => st.players[id] && !st.players[id].bot).map(id => st.players[id].name).filter(Boolean)

  // put a row of things on the table's queue
  const queue = useRef((says: TrashSay[], urgent: boolean) => {
    const now = Date.now()
    const plan = scheduleSays(says, now, floor.current, 700 + Math.random() * 1300, urgent, emoteFree.current)
    if (!plan) return false
    floor.current = plan.floor
    emoteFree.current = plan.emoteFree
    for (const { say, emoteAt, lineAt } of plan.out) {
      if (emoteAt !== undefined && say.mood) { const mood = say.mood; timers.current.push(setTimeout(() => { void talkRef.current?.emoteAs(say.pid, mood) }, emoteAt - now)) }
      if (lineAt !== undefined && say.line) { const line = say.line; timers.current.push(setTimeout(() => { void talkRef.current?.sayAs(say.pid, line, gsRef.current?.turn?.pid) }, lineAt - now)) }
    }
    return true
  })

  // one moment: what a bot says about it, inside its own gaps
  const speak = useRef((m: Parameters<typeof trashFor>[0]) => {
    const st = gsRef.current
    if (!st || !talkRef.current) return
    const bots = trashTalkers(st)
    if (m.event === 'start') { queue.current(monologueFor(bots, humansOf(st), Math.random), true); return }
    const said = trashFor(m, bots, Math.random, used.current, humansOf(st))
    if (!said) return
    const now = Date.now()
    const urgent = m.event === 'botWins' || m.event === 'botLoses'
    if (!urgent && now < (lastEmote.current[said.pid] ?? 0) + EMOTE_GAP_MS) return
    const line = said.line && (urgent || now >= (lastLine.current[said.pid] ?? 0) + LINE_GAP_MS) ? said.line : undefined
    if (!queue.current([{ pid: said.pid, mood: said.mood, ...(line ? { line } : {}) }], urgent)) return
    lastEmote.current[said.pid] = now
    if (line) lastLine.current[said.pid] = now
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
