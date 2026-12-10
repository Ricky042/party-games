// Table talk on this phone (final_A/dc-chat §8, client state): the emotes and bubbles playing, the unread count, the
// picker and its cooldown, and the mute settings (saved on this device, for every game). Fed by `game.dcTalk`.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { DcTalk } from '../../../hooks/useDcTalk'
import type { DcChatMsg, DcEmoteMood } from '../../../types/dc'
import { DC_BUBBLE_MAX, DC_EMOTE_COOLDOWN_MS } from '../../../types/dc'
import { prefersReduced } from '../motion/timing'
import { haptic } from '../../../audio/haptics'

export interface TalkPrefs { muted: string[]; emotes: boolean; bubbles: boolean }
const PREFS_KEY = 'pg_dc_talk'
const TIP_KEY = 'pg_dc_talk_tip'
function loadPrefs(): TalkPrefs {
  try {
    const v = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<TalkPrefs>
    return { muted: Array.isArray(v.muted) ? v.muted.filter(x => typeof x === 'string') : [], emotes: v.emotes !== false, bubbles: v.bubbles !== false }
  } catch { return { muted: [], emotes: true, bubbles: true } }
}

/** An emote (2.7 s) or a bubble (3.4 s) on screen. */
export interface ActiveEmote { key: string; from: string; mood: DcEmoteMood }
export interface ActiveBubble { key: string; from: string; text: string }
export const EMOTE_MS = 2700
export const BUBBLE_MS = 3400
/** How long you hold YOU to open the picker. */
export const HOLD_MS = 400
/** A bubble that arrived while the game was covered still shows if the game is back within this long. */
export const HELD_FRESH_MS = 20000

/** What the seat strip draws of it: LOG's badge, the muted marks, the YOU disc's ring, the hold that opens the picker. */
export interface StripTalk {
  badge: number
  /** goes up with each message that raised the badge (LOG pops and knocks) */
  kick: number
  muted: ReadonlySet<string>
  you: 'press' | 'open' | 'cool' | ''
  /** cooling down: ms left, and the cooldown's length (the ring sweeps it) */
  coolLeft: number
  /** on YOU's pill: a hold of HOLD_MS opens the picker; the tap after one doesn't also open the menu */
  hold: {
    onPointerDown: (e: React.PointerEvent) => void
    onPointerMove: (e: React.PointerEvent) => void
    onPointerUp: () => void
    onPointerCancel: () => void
    onContextMenu: (e: React.MouseEvent) => void
    onClickCapture: (e: React.MouseEvent) => void
  }
}
export const StripTalkContext = createContext<StripTalk | null>(null)
export const useStripTalk = () => useContext(StripTalkContext)

/** The mute settings, for a player's view and the menu. */
export interface TalkSettings { enabled: boolean; prefs: TalkPrefs; setPrefs: (f: (p: TalkPrefs) => TalkPrefs) => void; toggleMute: (pid: string) => void }
export const TalkSettingsContext = createContext<TalkSettings | null>(null)
export const useTalkSettings = () => useContext(TalkSettingsContext)

export function useTableTalk({ talk, me, turn, chatOnScreen, noTip }: {
  talk: DcTalk | undefined; me: string
  /** whose turn it is (stamped on what you send, for CHAT's turn markers) */
  turn: string
  /** CHAT is on screen: nothing is unread */
  chatOnScreen: boolean
  /** no strip here to hold (the end screen): no tip */
  noTip?: boolean
}) {
  const [prefs, setPrefsState] = useState(loadPrefs)
  const setPrefs = useCallback((f: (p: TalkPrefs) => TalkPrefs) => setPrefsState(p => {
    const next = f(p)
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(next)) } catch { /* private mode */ }
    return next
  }), [])
  const prefsRef = useRef(prefs)
  prefsRef.current = prefs
  const muted = useRef<ReadonlySet<string>>(new Set())
  if ([...muted.current].join() !== prefs.muted.join()) muted.current = new Set(prefs.muted)

  // ── emotes arriving ──
  const [emotes, setEmotes] = useState<ActiveEmote[]>([])
  const seenEmotes = useRef(new Set<string>())
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const later = (ms: number, f: () => void) => { timers.current.push(window.setTimeout(f, ms)) }
  const coveredNow = useRef(false)
  useEffect(() => {
    for (const e of talk?.emotes ?? []) {
      const key = e.from + ':' + e.at
      if (seenEmotes.current.has(key)) continue
      seenEmotes.current.add(key)
      const p = prefsRef.current
      // your own always plays; others' unless muted, or Emotes is off
      if (e.from !== me && (!p.emotes || p.muted.includes(e.from) || coveredNow.current)) continue
      setEmotes(list => [...list, { key, from: e.from, mood: e.mood }])
      later(prefersReduced() ? 2300 : EMOTE_MS, () => setEmotes(list => list.filter(x => x.key !== key)))
    }
  }, [talk?.emotes, me])

  // ── messages arriving: a bubble for a short one, the badge for one from someone else ──
  const [bubbles, setBubbles] = useState<ActiveBubble[]>([])
  const [unread, setUnread] = useState(0)
  const [kick, setKick] = useState(0)
  // something is over the game (an attack, a shown card, a sheet): others' emotes are skipped, and bubbles wait for
  // the game to be back (the newest per seat, if still fresh). The layer says when (TalkLayer).
  const waiting = useRef<(ActiveBubble & { at: number })[]>([])
  const showBubble = useCallback((b: ActiveBubble) => {
    // a newer bubble from the same seat replaces the old one
    setBubbles(list => [...list.filter(x => x.from !== b.from), b])
    timers.current.push(window.setTimeout(() => setBubbles(list => list.filter(x => x.key !== b.key)), prefersReduced() ? 3240 : BUBBLE_MS))
  }, [])
  const setHeld = useCallback((on: boolean) => {
    if (coveredNow.current === on) return
    coveredNow.current = on
    if (on) return
    const fresh = waiting.current.filter(b => Date.now() - b.at < HELD_FRESH_MS)
    waiting.current = []
    for (const b of fresh) showBubble({ key: b.key, from: b.from, text: b.text })
  }, [showBubble])
  const seenChat = useRef<Set<string> | null>(null)
  const onScreen = useRef(chatOnScreen)
  onScreen.current = chatOnScreen
  useEffect(() => {
    if (!talk?.chatReady) return
    if (!seenChat.current) { seenChat.current = new Set(talk.chat.map(m => m.id)); return }
    for (const m of talk.chat) {
      if (seenChat.current.has(m.id)) continue
      seenChat.current.add(m.id)
      const p = prefsRef.current
      const isMuted = m.from !== me && p.muted.includes(m.from)
      if (m.from !== me && !isMuted && !onScreen.current) { setUnread(n => n + 1); setKick(k => k + 1) }
      if (m.text.length <= DC_BUBBLE_MAX && (m.from === me || (p.bubbles && !isMuted))) {
        const b = { key: m.id, from: m.from, text: m.text }
        if (coveredNow.current) waiting.current = [...waiting.current.filter(x => x.from !== m.from), { ...b, at: Date.now() }]
        else showBubble(b)
      }
    }
  }, [talk?.chat, talk?.chatReady, me, showBubble])
  useEffect(() => { if (chatOnScreen) setUnread(0) }, [chatOnScreen, talk?.chat])

  // ── the picker, its cooldown, the hold on YOU ──
  const [pickerOpen, setPickerOpen] = useState(false)
  // REACT | TAUNT | MEME: the last tab used, for the game (§7b)
  const [pickerTab, setPickerTab] = useState<'react' | 'taunt' | 'meme'>('react')
  const [pressing, setPressing] = useState(false)
  const [coolUntil, setCoolUntil] = useState(0)
  const [now, setNow] = useState(0)
  useEffect(() => {
    if (coolUntil <= Date.now()) return
    setNow(Date.now())
    const t = window.setInterval(() => { setNow(Date.now()); if (Date.now() >= coolUntil) clearInterval(t) }, 100)
    return () => clearInterval(t)
  }, [coolUntil])
  const coolLeft = coolUntil > now ? Math.min(DC_EMOTE_COOLDOWN_MS, coolUntil - now) : 0
  const sendEmote = useCallback((mood: DcEmoteMood) => {
    if (!talk || Date.now() < coolUntil) return
    setCoolUntil(Date.now() + DC_EMOTE_COOLDOWN_MS)
    void talk.sendEmote(mood)
  }, [talk, coolUntil])

  const holdTimer = useRef(0)
  const held = useRef(false)
  const start = useRef<{ x: number; y: number } | null>(null)
  const stopHold = () => { clearTimeout(holdTimer.current); setPressing(false); start.current = null }
  const hold: StripTalk['hold'] = {
    onPointerDown: e => {
      if (!talk) return
      // holding YOU dismisses the tip for good (it's already marked seen)
      setTip(false)
      held.current = false
      start.current = { x: e.clientX, y: e.clientY }
      setPressing(true)
      clearTimeout(holdTimer.current)
      holdTimer.current = window.setTimeout(() => {
        held.current = true
        setPressing(false)
        setPickerOpen(true)
        haptic('select')
      }, HOLD_MS)
    },
    onPointerMove: e => { if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) stopHold() },
    onPointerUp: stopHold,
    onPointerCancel: stopHold,
    onContextMenu: e => e.preventDefault(),
    onClickCapture: e => { if (held.current) { held.current = false; e.preventDefault(); e.stopPropagation() } },
  }

  // ── the one-time tip under the strip ──
  const [tip, setTip] = useState(false)
  const hasTalk = !!talk
  useEffect(() => {
    if (!hasTalk || noTip) return
    try { if (localStorage.getItem(TIP_KEY)) return; localStorage.setItem(TIP_KEY, '1') } catch { return }
    setTip(true)
    const t = window.setTimeout(() => setTip(false), 4000)
    return () => clearTimeout(t)
  }, [hasTalk, noTip])

  const sendChat = useCallback((text: string) => talk?.sendChat(text, turn), [talk, turn])
  const toggleMute = useCallback((pid: string) => setPrefs(p => ({ ...p, muted: p.muted.includes(pid) ? p.muted.filter(x => x !== pid) : [...p.muted, pid] })), [setPrefs])
  // for the screens' sheets (the player's view, the menu): changes only with the settings, so the game screen isn't
  // redrawn as the cooldown counts
  const settings = useMemo(() => ({ enabled: hasTalk, prefs, setPrefs, toggleMute }), [hasTalk, prefs, setPrefs, toggleMute])

  const strip: StripTalk = {
    badge: unread, kick, muted: muted.current, coolLeft,
    you: pressing ? 'press' : pickerOpen ? 'open' : coolLeft > 0 ? 'cool' : '',
    hold,
  }
  return {
    enabled: !!talk, strip, emotes, bubbles, unread, tip, setHeld,
    chat: (talk?.chat ?? []) as DcChatMsg[], sendChat,
    picker: { open: pickerOpen, close: () => setPickerOpen(false), coolLeft, send: sendEmote, tab: pickerTab, setTab: setPickerTab },
    prefs, setPrefs, toggleMute, settings,
  }
}
export type TableTalk = ReturnType<typeof useTableTalk>
