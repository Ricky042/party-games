import { memo, Profiler, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { useGame } from '../hooks/useGame'
import type { DcAnswer, DcPrompt, DcState } from '../types/dc'
import type { HeroId } from '../components/dc/types'
import type { LineUpProps } from '../components/dc/LineUp'
import { ConfirmRoomExit } from '../components/shared'
import { useIsAway } from '../design/roomCodeContext'
import { viewH, viewW } from '../design/simulate'
import { color, font } from '../components/dc/tokens'
import { buzz } from '../components/dc/Frame'
import { armSound, chime } from '../components/dc/sound'
import { DcNight } from '../components/dc/night'
import { LocationChips } from '../components/dc/LocationChips'
import { PrimaryButton, SecondaryButton, WaitingButton } from '../components/dc/BottomBar'
import { HappenedPanel, LogRows, LogSheet, TurnRecap } from '../components/dc/NewsViews'
import { AbilityChip, CharactersView, ScoreMedal, SealToast, SpellSheet, SpreadView, TransformView, WatchNight, ZoneSheet } from '../components/dc/JldViews'
import type { SpreadPile } from '../components/dc/JldViews'
import { JLD_TRANSFORMED } from '../data/dcJldCards'
import type { CharacterChoice } from '../components/dc/JldViews'
import {
  AttackView, CardView, ChoiceView, HandView, HeroView, MenuView, HeroesDealtView, PilesView, PlayerView, RackView, RevealView, WatchView, YourTurnBanner,
} from '../components/dc/Views'
import type { ChoiceCard, PileTab, TableCard } from '../components/dc/Views'
import { MotionRoot, MotionMonitor, monitor, motionDebug, useDcMotion, useExit, EXIT, A, T, ms } from '../components/dc/motion'
import type { DcMotionApi } from '../components/dc/motion'
import { StripTalkContext, TalkSettingsContext, useTableTalk, useTalkSettings } from '../components/dc/emotes/useTableTalk'
import { EmotePicker, TalkLayer } from '../components/dc/emotes/TalkLayer'
import { ChatPane, TalkSetRow } from '../components/dc/emotes/ChatPane'
import {
  actOf, askingCardOf, attackText, defenseLine, faceOf, happenedTo, heroName, heroText, logLine, logTurns, playerLabel, seatsOf, takeItLine,
  promptWaitsForPlay, turnRecap, untouchedBy,
} from '../components/dc/view'
import type { HappenedItem, TurnRecapData } from '../components/dc/view'
import { dcCard } from '../data/dcCards'
import {
  answerDc, attackOn, baseId, buyCard, canAct, undoTo, undoable, UNDO_MAX, cardOf, dcPatch, endTurn, foesOf, nextPlayAll, passAway, playCard, promptOf, riddlerGain,
  settleDc, superVillainCost, trackSettler, dcAbilities, activateDcAbility, transformReady, transformSource, vpOf, waitingOn,
} from '../utils/dcLogic'

type GameHook = ReturnType<typeof useGame>

/** A choice that comes with your play may turn in over the last of its beats, this long before they end (ms at 1×). */
const PROMPT_TAIL = 440
/** Play All: how long after one card the next is played (its motion starts beside the last card's), and how often it
 *  looks whether it can go (ms). */
const PLAY_ALL_GAP = 300
/** The panel of what was done to you waits for the motion that did it, at most this long (ms). */
const NEWS_WAIT = 1200
/** ... and nothing shows less than this after a takeover (or the news arriving), so what the takeover held back starts first (ms). */
const AFTER_TAKEOVER = 250
const PLAY_ALL_POLL = 60
/** The host's Skip is offered once the turn's player has been away this long without a break (ms): a phone closed for
 *  a moment put it under the host's thumb, and turns were skipped by a stray tap. */
const SKIP_AFTER = 30_000
const lastN = (st: DcState, pred: (e: DcState['log'][number]) => boolean) => [...st.log].reverse().find(pred)?.n ?? 0

/**
 * The DC Deck-Building Game (HANDOFF_DC.md S2–S7): your turn split over two screens (your hand, then the rack),
 * someone else's turn watched live, and the takeovers that come out of turn (an attack, a choice a card asks for, a
 * new Super-Villain). Moves go through the engine (utils/dcLogic.ts) and are written with dcPatch. Every phone settles
 * a prompt once everyone has answered (the engine is deterministic, so they agree). An away player is never answered for
 * on a timer: the game waits for them; on their own turn the host can press Skip.
 */
/** The motion lab (/#/dc-lab) starts a situation on the rack, or with reduced motion; the game never passes these.
 *  `monitor: false`: no motion monitor (Claude Design's previews of the real screen). */
export interface DcLabOptions { view?: 'hand' | 'rack'; reduced?: boolean; monitor?: false }

export function DcGameScreen({ game, lab }: { game: GameHook; lab?: DcLabOptions }) {
  const { dcGameState: gs, myPlayerId: me } = game
  const motion = useDcMotion({
    log: gs?.log, me, seats: gs?.seatOrder ?? [],
    face: inst => faceOf(inst), isWeakness: inst => baseId(inst).startsWith('weakness'),
    lineUp: gs?.lineUp ?? [], hand: gs?.players[me]?.hand ?? [], turn: gs?.turn?.pid ?? '',
    heroName: pid => heroName(gs?.players[pid]?.hero ?? ''),
    heroOf: pid => gs?.players[pid]?.hero ?? '',
    nameOf: pid => gs?.players[pid]?.name ?? '',
    night: gs?.set === 'jld',
  })
  // The motion monitor (components/dc/motion/monitor.tsx): in solo test mode, the lab, or with ?dcmotion
  const [watch] = useState(() => (!!lab && lab.monitor !== false) || game.isSoloMode || motionDebug())
  // noted as the new room renders (before the screen's layout effect plans its beats), so the move's timeline is in order
  const seenGs = useRef(gs)
  if (watch && seenGs.current !== gs) { seenGs.current = gs; monitor.room() }
  // the screen says when a takeover or a choice is up, so the news waits for it; and which cards you picked yourself
  const takeover = useRef(false)
  const picks = useRef(new Set<string>())
  const [logOpen, setLogOpen] = useState(false)
  // Table talk (final_A/dc-chat): emotes and bubbles over the game, CHAT in the LOG sheet, the picker on a hold of YOU.
  // The LOG sheet opens on CHAT if anything is unread, else on the tab used last.
  const [logTab, setLogTab] = useState<'log' | 'chat'>('log')
  const talk = useTableTalk({ talk: game.dcTalk, me, turn: gs?.turn?.pid ?? '', chatOnScreen: logOpen && logTab === 'chat' })
  const unreadRef = useRef(0)
  unreadRef.current = talk.unread
  const openLog = useCallback((open: boolean) => { if (open && unreadRef.current > 0) setLogTab('chat'); setLogOpen(open) }, [])
  const [covered, setCovered] = useState(false)
  const players = useMemo(() => Object.fromEntries((gs?.seatOrder ?? []).map(id => [id, { name: gs?.players[id]?.name ?? '', hero: gs?.players[id]?.hero || undefined }])), [gs?.seatOrder, gs?.players])
  const myHero = gs?.players[me]?.hero || undefined
  return (
    <DcNight.Provider value={gs?.set === 'jld'}>
    <TalkSettingsContext.Provider value={talk.enabled ? talk.settings : null}>
    <StripTalkContext.Provider value={talk.enabled ? talk.strip : null}>
      <MotionRoot {...motion.root} reduced={lab?.reduced}>
        {/* React's own timing of the screen's redraw, for the monitor (reported by development builds only) */}
        {watch ? (
          <Profiler id="dc" onRender={(_id, _phase, ms) => monitor.rendered(ms)}>
            <DcGameBody game={game} motion={motion.api} initialView={lab?.view} takeover={takeover} picks={picks} onLog={openLog} onCovered={setCovered} />
          </Profiler>
        ) : <DcGameBody game={game} motion={motion.api} initialView={lab?.view} takeover={takeover} picks={picks} onLog={openLog} onCovered={setCovered} />}
      </MotionRoot>
      {gs ? <TableNews gs={gs} me={me} takeover={takeover} picks={picks} motionLeft={motion.api.timeLeft} /> : null}
      {gs && talk.enabled ? <TalkLayer talk={talk} players={players} seatOrder={gs.seatOrder} me={me} covered={covered} /> : null}
      {talk.enabled && talk.picker.open ? <EmotePicker hero={myHero} heroName={heroName(myHero ?? '')} coolLeft={talk.picker.coolLeft} onSend={talk.picker.send} onClose={talk.picker.close}
        tab={talk.picker.tab} onTab={talk.picker.setTab} /> : null}
      {logOpen && gs ? <LogSheet turns={logTurns(gs)} onClose={() => setLogOpen(false)}
        chat={talk.enabled ? { tab: logTab, onTab: setLogTab, unread: talk.unread, pane: <ChatPane msgs={talk.chat} me={me} players={players} onSend={t => { void talk.sendChat(t) }} /> } : undefined} /> : null}
      {watch ? <MotionMonitor /> : null}
    </StripTalkContext.Provider>
    </TalkSettingsContext.Provider>
    </DcNight.Provider>
  )
}

/** What the table should hear about, over whatever screen is up: what was just done to your cards (a panel you dismiss) and
 *  what the last player took (a recap that goes by itself). Neither shows over a takeover or a choice, or cards being
 *  shown; the panel also waits, briefly, for the motion that did it (whenClear). Both start from now on loading, so a
 *  reload replays nothing. */
function TableNews({ gs, me, takeover, picks, motionLeft }: { gs: DcState; me: string; takeover: React.MutableRefObject<boolean>; picks: React.MutableRefObject<Set<string>>; motionLeft: () => number }) {
  const seen = useRef(gs.logCount)
  const lastTurn = useRef(lastN(gs, e => e.kind === 'turn'))
  const [items, setItems] = useState<HappenedItem[]>([])
  const [recap, setRecap] = useState<TurnRecapData | null>(null)
  const [clear, setClear] = useState(false)
  // attacks that hit you, kept until they've finished: one that did nothing to you says so
  const hits = useRef<number[]>([])
  useEffect(() => {
    const fresh = happenedTo(gs, me, seen.current, picks.current)
    for (const e of gs.log) if (e.n > seen.current && e.kind === 'hit' && e.by === me) hits.current.push(e.n)
    seen.current = gs.logCount
    hits.current = hits.current.filter(n => {
      if (!gs.log.some(e => e.n === n)) return false
      const what = untouchedBy(gs, me, n)
      if (typeof what === 'object') fresh.push({ n, card: what.card, line: `${dcCard(what.card).name} didn’t affect you.`, source: what.source })
      // kept while it's still going; let go once it's done, whatever it did
      return what === 'going'
    })
    if (fresh.length) setItems(x => [...x, ...fresh].sort((a, b) => a.n - b.n))
    const turnN = lastN(gs, e => e.kind === 'turn')
    if (turnN > lastTurn.current) {
      lastTurn.current = turnN
      const r = turnRecap(gs, me)
      setRecap(r)
    }
  }, [gs, me, picks])
  // Shown as soon as they can be (they waited for all the motion and a second more, so came late): never over a takeover
  // or cards being shown (a show panel); the recap, along the top, doesn't wait for the motion; the panel of what was
  // done to you waits for the motion that did it, at most NEWS_WAIT.
  const [panelClear, setPanelClear] = useState(false)
  const hasRecap = !!recap, hasItems = items.length > 0
  useEffect(() => whenClear(hasRecap, setClear, takeover, motionLeft, false), [hasRecap, takeover, motionLeft])
  // each new item waits again for the motion that brought it
  useEffect(() => { setPanelClear(false); return whenClear(hasItems, setPanelClear, takeover, motionLeft, true) }, [hasItems, items.length, takeover, motionLeft])
  if (hasItems) return panelClear ? <HappenedPanel items={items} onDone={() => setItems([])} /> : null
  return recap && clear ? <TurnRecap key={recap.pid + lastTurn.current} recap={recap} onDone={() => setRecap(null)} /> : null
}

/** Sets `set` once the news can show: nothing taking over the screen, no cards being shown (a show panel), and with
 *  `waitMotion` the motion done or NEWS_WAIT gone by. Checked now, then every 100 ms; returns the effect's cleanup. */
function whenClear(on: boolean, set: (v: boolean) => void, takeover: React.MutableRefObject<boolean>, motionLeft: () => number, waitMotion: boolean) {
  if (!on) { set(false); return }
  let t0 = Date.now()
  // a takeover closing lets what it held back start (cards shown after Parallax appears): a moment for it to begin
  const ready = () => {
    if (takeover.current) { t0 = Date.now(); return false }
    const t = Date.now() - t0
    return t >= AFTER_TAKEOVER && !document.querySelector('[data-dc-show]') && (!waitMotion || motionLeft() <= 0 || t >= NEWS_WAIT)
  }
  if (ready()) { set(true); return }
  const iv = window.setInterval(() => { if (ready()) { set(true); clearInterval(iv) } }, 100)
  return () => clearInterval(iv)
}

/** The screen itself; DcGameScreen wraps it in the motion layer (components/dc/motion). */
/** Memoised: it re-renders when the room (`game`) or its own state changes, not when a beat starts or ends. */
const DcGameBody = memo(function DcGameBody({ game, motion, initialView = 'hand', takeover, picks, onLog, onCovered }: { game: GameHook; motion: DcMotionApi; initialView?: 'hand' | 'rack'
  /** a sheet covers the game (the menu, your hero, piles, a player): table talk's layer hides under it */
  onCovered?: (covered: boolean) => void
  takeover: React.MutableRefObject<boolean>; picks: React.MutableRefObject<Set<string>>; onLog: (open: boolean) => void }) {
  const { dcGameState: gs, myPlayerId: me, dcAmHost, updateRoomPaths, leaveGame } = game
  const isAway = useIsAway()
  const gsRef = useRef(gs)
  gsRef.current = gs

  const [view, setView] = useState<'hand' | 'rack'>(initialView)
  const viewRef = useRef(view)
  viewRef.current = view
  const [zoom, setZoom] = useState<{ inst: string; from: 'hand' | 'lineUp' | 'kick' | 'superVillain' | 'look'; index?: number } | null>(null)
  const [sheet, setSheet] = useState<{ kind: 'piles'; tab: string } | { kind: 'player'; pid: string } | { kind: 'zone'; tab: string } | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [choiceTab, setChoiceTab] = useState('')
  const [leaving, setLeaving] = useState(false)
  const [heroOpen, setHeroOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  /** a card opened in full from a choice (READ), over the choice */
  const [reading, setReading] = useState<string | null>(null)
  // a choice waiting for you, stepped out of to look at your hand, the rack or your cards (a pill brings you back)
  const [peek, setPeek] = useState(false)
  // the same for an attack's takeover with nothing to answer (on its way to you, or the hit to acknowledge): which one
  // ('i:' pending id, 'h:' hit entry), so the pill brings you back to it and a new attack still takes over
  const [lookAway, setLookAway] = useState('')
  // round 3 §1: cards that joined the rack (your Surges) while you were on your table; TO THE RACK's badge
  const [rackNew, setRackNew] = useState(0)
  // round 3 §3: watching, the sheet of everything the turn's player has played (opened from the ribbon)
  const [spellOpen, setSpellOpen] = useState(false)
  const [spellTab, setSpellTab] = useState<'cards' | 'log'>('cards')
  // what was on screen last commit, so a sheet or the spread coming back from reading a card doesn't open again
  const shownLast = useRef('')
  // table talk: its layer hides under a sheet; MUTE in a player's view and TABLE TALK in the menu
  const talkSettings = useTalkSettings()
  useEffect(() => { onCovered?.(menuOpen || heroOpen || !!sheet) }, [menuOpen, heroOpen, sheet, onCovered])
  const muteRow = (pid: string) => talkSettings ? { on: talkSettings.prefs.muted.includes(pid), onToggle: () => talkSettings.toggleMute(pid) } : undefined
  useEffect(() => { setSpellOpen(false) }, [gs?.turn?.pid])
  // Hand ↔ rack: the page being left stays drawn underneath while the new one slides over it.
  const [under, setUnder] = useState<'hand' | 'rack' | null>(null)
  const underTimer = useRef<number>()
  useEffect(() => () => clearTimeout(underTimer.current), [])
  const turnPage = (to: 'hand' | 'rack') => {
    // what's playing on this page ends here: nothing of it comes over to the other
    motion.finish()
    if (to === 'rack') setRackNew(0)
    motion.page(to === 'rack' ? 1 : -1)
    setUnder(to === 'rack' ? 'hand' : 'rack')
    setView(to)
    clearTimeout(underTimer.current)
    underTimer.current = window.setTimeout(() => setUnder(null), ms(T.page) + 80)
  }
  // Justice League Dark: a choice, Seal mode or a Transform turns in over the screen you were on, and turns away after;
  // nothing simply replaces the screen. `screenNow` is what this render draws, among those; while rendering, the old
  // screen is still there to copy, for the turn (see "Which screen" below).
  const screenNow = useRef('other')
  screenNow.current = 'other'
  const lastScreen = useRef('other')
  const screenTurn = useRef<{ el: HTMLElement; how: 'enter' | 'wipe' | 'leave' | 'fade' } | null>(null)
  screenTurn.current = null
  useLayoutEffect(() => {
    lastScreen.current = screenNow.current
    if (screenTurn.current) motion.turnScreen(screenTurn.current.el, screenTurn.current.how)
  })
  // After every render of this screen (not only when the room changes): measure, compare, play the motion.
  useLayoutEffect(() => { motion.sync() })
  useEffect(() => { shownLast.current = (zoom ? 'zoom' : spellOpen ? 'spell' : sheet ? 'sheet:' + sheet.kind + ('pid' in sheet ? sheet.pid : '') : '') })
  type AttackProps = React.ComponentProps<typeof AttackView>
  const attackExit = useExit<AttackProps, 'blocked' | 'taken'>()
  const [busy, setBusy] = useState(false)
  // What this phone has already shown (log numbers), so a reload replays nothing old.
  const [seenReveal, setSeenReveal] = useState(() => (gs ? lastN(gs, e => e.kind === 'reveal' && !e.by) : 0))
  const [ackHit, setAckHit] = useState(() => (gs ? lastN(gs, e => e.kind === 'hit' && e.by === me) : 0))
  const [dealtSeen, setDealtSeen] = useState(() => !gs || gs.logCount > 1)
  const [turnBanner, setTurnBanner] = useState(0)
  const lastTurnSeen = useRef(gs ? lastN(gs, e => e.kind === 'turn' && e.by === me) : 0)
  // the attacks you've closed (their attack entries in the log): BLOCK or TAKE IT before it resolved. Its hit, when it
  // comes, has nothing more to show you. (A count of hits to skip came apart when the others' answers arrived out of
  // step, and the attack came up again.)
  const closedAttacks = useRef(new Set<number>())
  const attackN = (cardId: string, by: string) => gs ? lastN(gs, e => e.kind === 'attack' && e.card === cardId && e.by === by) : 0
  // how far your hand row is swiped (it's off screen while a card is read)
  const handScroll = useRef(0)
  const settling = useRef(0)
  const acting = useRef(false)
  const [, tick] = useState(0)

  const compact = viewH() < 740

  // Undo: the states before each of your undoable moves this turn, kept here (they're already in memory, so keeping
  // them costs nothing). The engine says whether a move can be taken back (undoable) and restores one (undoTo).
  const undoStack = useRef<DcState[]>([])
  useEffect(() => { if (gs?.turn?.pid !== me) undoStack.current = [] }, [gs?.turn?.pid, me])

  async function save(make: (st: DcState) => DcState | null, undoing = false) {
    const cur = gsRef.current
    if (!cur) return
    if (acting.current) { monitor.dropped(); return }
    const next = make(cur)
    if (!next) return
    monitor.tap()
    const stack = undoStack.current
    if (undoing) stack.pop()
    else if (cur.turn?.pid === me && next.turn?.pid === me && !next.turn.ending && (!cur.pending || cur.pending.prompts[me])) {
      if (cur.pending) {
        // your answer to your own card's question: the history stands only if it's still all takeable back
        if (stack.length && !undoable(stack[stack.length - 1], next, me)) undoStack.current = []
      } else if (undoable(cur, next, me)) {
        stack.push(cur)
        if (stack.length > UNDO_MAX) stack.shift()
      } else undoStack.current = []
    } else if (next.turn?.pid !== me || next.turn.ending) undoStack.current = []
    const patch = dcPatch(cur, next)
    if (cur.undo) patch.undo = null   // a room from before undo moved to the phone: drop the copies it carried
    acting.current = true
    setBusy(true)
    const t0 = performance.now()
    try { await updateRoomPaths(patch) } finally { acting.current = false; setBusy(false); monitor.write(performance.now() - t0) }
  }

  // Every phone carries on once the last answer is in (whoever answered last may have been on another phone).
  useEffect(() => {
    const pend = gs?.pending
    if (!gs || !pend || settling.current === pend.id) return
    const next = settleDc(gs)
    if (!next) return
    settling.current = pend.id
    void updateRoomPaths(dcPatch(gs, next))
  }, [gs, updateRoomPaths])
  // An attack of the turn's, once it's answered: only the turn's phone carries it on (core.ts, "The attack track"), so it
  // never crosses a move of that player's. `busy`: a write of theirs was under way when the last answer came in.
  useEffect(() => {
    if (!gs?.bg?.pending || gs.pending || busy || trackSettler(gs, isAway) !== me) return
    if (settleDc(gs)) void save(s => settleDc(s))
    // save reads the latest state through gsRef
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gs, busy, me, isAway])

  // Events in the log: your turn beginning, your hit skipped after a prompt.
  useEffect(() => {
    if (!gs) return
    const myTurn = lastN(gs, e => e.kind === 'turn' && e.by === me)
    if (myTurn > lastTurnSeen.current) {
      lastTurnSeen.current = myTurn
      chime('turn')
      setView('hand'); setZoom(null); setSheet(null)
      handScroll.current = 0
      setTurnBanner(myTurn)
      const t = setTimeout(() => setTurnBanner(0), 1400)
      return () => clearTimeout(t)
    }
  }, [gs, me])
  // a hit of an attack you've closed: seen
  useEffect(() => {
    if (!gs) return
    const hit = [...gs.log].reverse().find(e => e.kind === 'hit' && e.by === me)
    if (!hit || hit.n <= ackHit || !hit.card) return
    const n = lastN(gs, e => e.kind === 'attack' && e.n < hit.n && e.card === hit.card)
    if (closedAttacks.current.has(n)) setAckHit(hit.n)
  }, [gs, me, ackHit])

  // Away players are never answered for: whatever they're asked (a Defense, The Joker's pass, any choice) waits for
  // them to come back. Only on their own turn can the host pass them on (Skip, passAway), once they've been away
  // SKIP_AFTER without a break.
  const turnPid = gs?.turn?.pid
  const turnGone = !!turnPid && turnPid !== me && isAway(turnPid)
  const [skipReady, setSkipReady] = useState(false)
  useEffect(() => {
    setSkipReady(false)
    if (!turnGone) return
    const t = window.setTimeout(() => setSkipReady(true), SKIP_AFTER)
    return () => clearTimeout(t)
  }, [turnGone, turnPid])

  // The prompt waiting for you, and a fresh selection whenever it changes. One you've answered isn't asked again: if
  // it's still open, your answer didn't reach the room (refused while another write of this phone was under way, or
  // lost), and it goes again by itself (below). The attack takeover came back after TAKE IT, as the others answered.
  const sent = useRef<{ id: number; a: DcAnswer; tries: number } | null>(null)
  const asked = gs ? promptOf(gs, me) : null
  const mine = asked && sent.current?.id !== asked.pending.id ? asked : null
  const prompt: DcPrompt | undefined = mine?.prompt
  const promptKey = mine ? `${mine.pending.id}` : ''
  // your answer: a card you picked yourself isn't news to you
  const answerMe = (a: DcAnswer) => {
    a.cards.forEach(c => picks.current.add(c))
    if (mine) sent.current = { id: mine.pending.id, a, tries: 0 }
    return save(s => answerDc(s, me, a))
  }
  useEffect(() => {
    const s = sent.current
    if (!s || !gs || busy) return
    const open = promptOf(gs, me)
    if (!open || open.pending.id !== s.id) return
    // three goes, then it's asked again
    if (s.tries >= 3) { sent.current = null; tick(x => x + 1); return }
    s.tries += 1
    void save(st => answerDc(st, me, s.a))
    // save reads the latest state through gsRef
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gs, busy, me])
  // a question for you: a chime, unless it came of your own move on your turn (a card you just played asking)
  const promptChimed = useRef(promptKey)
  useEffect(() => {
    setSelected([]); setChoiceTab(''); setPeek(false)
    if (!promptKey || promptChimed.current === promptKey) return
    promptChimed.current = promptKey
    const t = gsRef.current?.turn
    if (!(t?.pid === me && !t.ending)) chime('call')
  }, [promptKey, me])
  // the last Seal mode's prompt: a Seal from the Line-Up keeps you on the rack (design: the card flies into the pill on the
  // LINE-UP line)
  const sealModeKey = useRef('')
  // Justice League Dark: a choice that comes with your own play waits for the card to land and its Power to reach the
  // count, not for the last spark to fade (they finish under the choice as it turns in). Decided while rendering, not in an effect: the commit that brings the play must draw
  // the table, or its beats are planned on the choice's screen (the card arrives with no flight, a Surge for the rack
  // plays over your hand).
  const [holdPrompt, setHoldPrompt] = useState('')
  const [promptWas, setPromptWas] = useState(promptKey)
  if (promptKey !== promptWas) {
    setPromptWas(promptKey)
    // Seal mode just ended: the rack, decided here so that what follows (its draw) is measured on it, not on your hand
    if (promptWas && sealModeKey.current === promptWas && gs?.turn?.pid === me) setView('rack')
    if (promptKey && gs?.set === 'jld' && promptWaitsForPlay(gs.log, me)) setHoldPrompt(promptKey)
  }
  useEffect(() => {
    if (!holdPrompt) return
    const key = holdPrompt
    let t = 0
    const after = (wait: number) => {
      t = window.setTimeout(() => {
        const left = motion.timeLeft() - ms(PROMPT_TAIL)
        if (left > 0) { after(left + 20); return }
        setHoldPrompt(h => (h === key ? '' : h))
      }, wait)
    }
    after(ms(T.play + 160))
    return () => clearTimeout(t)
    // the hold starting is what starts it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdPrompt])
  useEffect(() => { if (prompt?.kind === 'defend') buzz() }, [promptKey, prompt?.kind])
  // no Defense in hand: you still hear the attack as it's played, not when the others have finished deciding
  const incoming = gs ? attackOn(gs, me) : null
  const incomingId = incoming && incoming.by && !incoming.pending.prompts[me] ? incoming.pending.id : 0
  const [ackAttack, setAckAttack] = useState(0)
  useEffect(() => { if (incomingId) { buzz(); chime('call') } }, [incomingId])
  // the sound needs a tap first (sound.ts)
  useEffect(() => { armSound() }, [])

  // Play All: one card per move, so your hand stays and each card leaves it as it's played, the next one starting
  // PLAY_ALL_GAP after the last, beside its motion (overlapNext: neither cutting it short nor waiting for it), so each
  // +N POWER reaches the count as it lands. A round is the hand as it was when it began: a card drawn on the way joins
  // the next round as soon as it's face up in your hand (motion.dealing), not once the whole deal, and everything else,
  // has landed (the hand stood still for two seconds). A Location goes first; a card that asks something goes last,
  // alone, once the others have landed and been dealt, so its question doesn't cover them.
  const [playingAll, setPlayingAll] = useState(false)
  const playAllRound = useRef<string[] | null>(null)
  const playAllLast = useRef(0)
  useEffect(() => {
    playAllRound.current = null
    if (!playingAll) return
    const pid = me
    let t = 0
    // a timer of its own, reading the room through gsRef: waiting doesn't redraw the screen
    const step = () => {
      const st = gsRef.current
      const again = () => { t = window.setTimeout(step, PLAY_ALL_POLL) }
      if (!st || st.turn?.pid !== pid || st.turn.ending) { setPlayingAll(false); return }
      if (!canAct(st, pid) || acting.current) { again(); return }
      let pick = playAllRound.current ? nextPlayAll(st, pid, playAllRound.current) : null
      if (!pick || pick.asks) {
        // a new round: the hand as it is now, once the last round has landed. Also when all this round has left is a card
        // that asks something but cards drawn since don't: those go first
        const all = st.players[pid].hand
        const hand = all.filter(k => !motion.dealing(k))
        const dealing = hand.length < all.length
        const whole = nextPlayAll(st, pid, hand)
        if (!whole) { if (dealing) again(); else setPlayingAll(false); return }
        // a card that asks waits for the cards still being dealt, which go before it
        if (whole.asks && dealing) { again(); return }
        if (!pick || !whole.asks) {
          pick = whole
          playAllRound.current = hand
        }
      }
      if (pick.asks ? motion.timeLeft() > 0 : Date.now() - playAllLast.current < PLAY_ALL_GAP) { again(); return }
      playAllLast.current = Date.now()
      if (!pick.asks) motion.overlapNext()
      const card = pick.card
      void save(s => playCard(s, pid, card))
      again()
    }
    step()
    return () => clearTimeout(t)
    // save and motion read the latest state through refs; it starts and stops with the button
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playingAll, me])
  useEffect(() => { setPlayingAll(false) }, [gs?.turn?.pid])

  const seats = useMemo(() => (gs ? seatsOf(gs, me, isAway) : []), [gs, me, isAway])

  // ── Justice League Dark ──
  const [charPick, setCharPick] = useState<string | null>(null)
  // a Transform or Revert of yours this phone hasn't shown yet (the takeover waits for its button)
  const [seenTf, setSeenTf] = useState(() => (gs ? lastN(gs, e => (e.kind === 'transform' || e.kind === 'revert') && e.by === me) : 0))
  // a Revert that comes with your play (from your table) waits for the card to land too, as a choice does
  const tfN = gs?.set === 'jld' ? lastN(gs, e => (e.kind === 'transform' || e.kind === 'revert') && e.by === me) : 0
  const tfKey = tfN > seenTf ? 'tf:' + tfN : ''
  const [tfWas, setTfWas] = useState(tfKey)
  if (tfKey !== tfWas) {
    setTfWas(tfKey)
    // (played from a card read in full, the screen before was that card; answering a choice, there's nothing left to land)
    if (tfKey && gs && !/^(prompt|seal)/.test(lastScreen.current) && promptWaitsForPlay(gs.log, me)) setHoldPrompt(tfKey)
  }
  const tfHeld = !!tfKey && holdPrompt === tfKey
  const held = tfHeld || (!!promptKey && holdPrompt === promptKey)
  // the Sealed toast (yours), and others' Transforms, for 1.6 s
  const [toast, setToast] = useState<{ n: number; title: string; line: string } | null>(null)
  // a dashed gap where a card was just Sealed from your hand (README 06)
  const [sealGap, setSealGap] = useState(false)
  const sealGapTimer = useRef<number>()
  useEffect(() => () => clearTimeout(sealGapTimer.current), [])
  const closeToast = (n: number) => setToast(x => (x && x.n === n ? null : x))
  // a card just Transformed into your hand: it pops in with a glow (README §5, "on INTO YOUR HAND")
  const [glowKey, setGlowKey] = useState<string | undefined>()
  const glowTimer = useRef<number>()
  useEffect(() => () => clearTimeout(glowTimer.current), [])
  const seenToast = useRef(gs?.logCount ?? 0)
  useEffect(() => {
    if (!gs || gs.set !== 'jld') return
    const fresh = gs.log.filter(e => e.n > seenToast.current)
    seenToast.current = gs.logCount
    const seals = fresh.filter(e => e.kind === 'seal' && e.by === me)
    const others = fresh.filter(e => (e.kind === 'transform' || e.kind === 'revert') && e.by !== me)
    const surges = fresh.filter(e => e.kind === 'surge' && e.by === me)
    if (surges.length && view === 'hand') setRackNew(x => x + surges.length)
    if (fresh.some(e => e.kind === 'turn')) setRackNew(0)
    if (seals.some(e => e.from === 'hand')) {
      setSealGap(true)
      clearTimeout(sealGapTimer.current)
      sealGapTimer.current = window.setTimeout(() => setSealGap(false), ms(760) + 1600)
    }
    // on your own turn the flights say it; a banner as well only got in the way
    const mine = gs.turn?.pid === me
    let next: { title: string; line: string } | null = null
    if (seals.length && !mine) {
      const last = seals[seals.length - 1]
      const pile = gs.players[me]?.scorePile ?? []
      next = {
        title: seals.length > 1 ? `${seals.length} SEALED` : `SEALED · ${last.card ? cardOf(last.card).name.toUpperCase() : ''}`,
        line: `${fromWord(last.from)} · ${pile.length} in your score pile · ${vpOf(pile)} VP at the end`,
      }
    } else if (others.length) {
      const e = others[others.length - 1]
      next = { title: `${(gs.players[e.by]?.name ?? '').toUpperCase()} ${e.kind === 'transform' ? 'TRANSFORMED' : 'REVERTED'}`, line: logLine(gs, e) }
    }
    if (!next) return
    setToast({ n: gs.logCount, ...next })
    // view: read for the badge only; the effect runs on the room's change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gs, me])

  // ── Justice League Dark · 02 · Characters dealt: everyone keeps one before the first turn ──
  if (gs && gs.set === 'jld' && !gs.turn) {
    const pend = gs.pending
    const p = gs.players[me]
    if (!pend || pend.cont.card !== '_setup' || !p) return null
    const mine = pend.prompts[me]
    const kept = pend.answers[me]?.option
    const ids = p.dealt ?? mine?.options?.map(o => o.id) ?? []
    const choices: CharacterChoice[] = ids.map(id => {
      const lines = heroText(id).split('\n')
      const paid = lines.find(l => /^Discard [^:]+: /.test(l))
      return { id, name: heroName(id), text: lines.filter(l => l !== paid).join(' '), ...(paid ? { paid } : {}) }
    })
    const choosing = Object.keys(pend.prompts).filter(id => !pend.answers[id])
    const status = gs.seatOrder.filter(id => id !== me).map(id => {
      const name = gs.players[id]?.name ?? ''
      return pend.answers[id] ? `${name} has chosen` : isAway(id) ? `${name} is away · waiting for them` : `${name} is choosing`
    }).join(' · ')
    return (
      <CharactersView seats={seats} choices={choices} selected={kept ?? charPick} onSelect={setCharPick} status={status}
        waitingFor={kept || !mine ? choosing.map(id => gs.players[id]?.name ?? '') : undefined}
        onKeep={() => { if (charPick) void save(s => answerDc(s, me, { cards: [], option: charPick })) }} />
    )
  }
  if (!gs || !gs.turn) return null
  const t = gs.turn
  const p = gs.players[me]
  if (!p) return null
  takeover.current = false
  const myTurn = t.pid === me
  // your cards show what you played while your turn is in play; once it's ending (a Super-Villain's First Appearance
  // asking you to choose, Black Manta's discard your hand), your new hand, which you need to see to choose
  const playing = myTurn && !t.ending
  const can = canAct(gs, me)
  const jld = gs.set === 'jld'

  // ── Pieces every view uses ──
  const played: TableCard[] = t.playedInsts.filter(inst => cardOf(inst).type !== 'location' && !cardOf(inst).ongoing
    // Justice League Dark: only what's still in play, borrowed, or left it by a Seal or a destroy (a dashed place);
    // a card that went back to the hand or a stack (a Weakness played to return it) isn't on the table
    && (!jld || t.played.includes(inst) || t.borrowed.some(b => b.inst === inst) || !!gs.players[t.pid]?.scorePile.includes(inst) || gs.destroyed.includes(inst))).map((inst, i) => ({
    key: inst + '@' + i, card: faceOf(inst),
    ...(jld && !t.played.includes(inst) && !t.borrowed.some(b => b.inst === inst) && (gs.players[t.pid]?.scorePile.includes(inst) || gs.destroyed.includes(inst)) ? { gone: true } : {}),
  }))
  // Justice League Dark's rack: the stacks row (also under Seal mode), and how far Surges have grown the Line-Up
  const rackStacks = () => ({
    sv: gs.superVillains[0] ? {
      card: gs.svFaceUp ? faceOf(gs.superVillains[0]) : undefined, faceDown: !gs.svFaceUp, cost: superVillainCost(gs) ?? cardOf(gs.superVillains[0]).cost,
      count: gs.superVillains.length, affordable: can && (superVillainCost(gs) ?? 99) <= t.power,
    } : null,
    ritual: gs.kicks.length ? { face: faceOf(gs.kicks[gs.kicks.length - 1]), count: gs.kicks.length, affordable: can && t.power >= 3 } : null,
    zone: gs.transformZone?.length ?? 0, power: t.power,
    onOpen: (what: 'superVillain' | 'kick' | 'zone') => {
      motion.finish()
      if (what === 'zone') return setSheet({ kind: 'zone', tab: 'zone' })
      if (what === 'kick') { const k = gs.kicks[gs.kicks.length - 1]; if (k) { motion.zoomFrom(A.kick); setZoom({ inst: k, from: 'kick' }) } }
      else { const sv = gs.superVillains[0]; if (sv && gs.svFaceUp) { motion.zoomFrom(A.superVillain); setZoom({ inst: sv, from: 'superVillain' }) } }
    },
  })
  const surgedCount = Math.max(0, gs.lineUp.filter(Boolean).length - 5)
  // this turn's Surges and Seals from the Line-Up, for the SURGED tag and the gap a Seal leaves (README 03, 06)
  const turnN = lastN(gs, e => e.kind === 'turn')
  const surgedNow = new Set(jld ? gs.log.filter(e => e.n > turnN && e.kind === 'surge' && e.card).map(e => e.card!) : [])
  const sealedSlots = new Set(jld ? gs.log.filter(e => e.n > turnN && e.kind === 'seal' && e.from === 'lineUp' && e.slot !== undefined).map(e => e.slot!) : [])
  const lineUp = (mine: boolean): LineUpProps => {
    const svCost = superVillainCost(gs)
    const top = gs.superVillains[0]
    return {
      slots: gs.lineUp.map((c, i) => {
        if (c) return { kind: 'card' as const, card: surgedNow.has(c) ? { ...faceOf(c), surged: true } : faceOf(c), affordable: mine && cardOf(c).cost <= t.power, need: cardOf(c).cost - t.power }
        // the refill only tops the Line-Up up to five, so a Surged Line-Up may not fill this place
        const refills = gs.lineUp.slice(0, i).filter(x => !x).length < 5 - gs.lineUp.filter(Boolean).length
        const then = refills ? ' · refills at the end of the turn' : ''
        return { kind: 'gap' as const, ...(!gs.mainDeck.length ? { note: 'Main deck is empty · this slot stays empty' } : sealedSlots.has(i) ? { note: 'Sealed' + then } : jld ? { note: 'Bought' + then } : {}) }
      }),
      kick: { count: gs.kicks.length, cost: 3, affordable: mine && t.power >= 3, need: 3 - t.power },
      superVillain: top ? {
        count: gs.superVillains.length, cost: svCost ?? cardOf(top).cost, faceDown: !gs.svFaceUp,
        ...(gs.svFaceUp ? { card: { ...faceOf(top), cost: svCost ?? cardOf(top).cost } } : {}),
        affordable: mine && svCost !== null && svCost <= t.power, need: (svCost ?? 0) - t.power,
      } : null,
      weaknessCount: gs.weaknesses.length, mainDeckCount: gs.mainDeck.length,
      ...(jld ? {
        kickCard: { id: 'mysticRitual', name: 'Mystic Ritual', text: '+2 Power · Surge', empty: 'No Mystic Rituals left' },
        zone: { count: gs.transformZone?.length ?? 0, onOpen: () => setSheet({ kind: 'zone', tab: 'zone' }) },
      } : {}),
      onOpen: target => {
        motion.finish()
        if (target === 'kick') { const k = gs.kicks[gs.kicks.length - 1]; if (k) { motion.zoomFrom(A.kick); setZoom({ inst: k, from: 'kick' }) } }
        else if (target === 'superVillain') { const sv = gs.superVillains[0]; if (sv && gs.svFaceUp) { motion.zoomFrom(A.superVillain); setZoom({ inst: sv, from: 'superVillain' }) } }
        else { const c = gs.lineUp[target]; if (c) { motion.zoomFrom(A.lineUp(target)); setZoom({ inst: c, from: 'lineUp', index: target }) } }
      },
      onBuy: target => {
        if (!can || busy) return
        motion.finish()
        // the bought card flies as a copy of itself, taken now (the slot is refilled by the time its beat plans)
        if (target === 'kick') { motion.keepFrom(A.kick, A.kick, true); void save(s => buyCard(s, me, { from: 'kick' })) }
        else if (target === 'superVillain') void save(s => buyCard(s, me, { from: 'superVillain' }))
        else { const c = gs.lineUp[target]; if (c) { motion.keepFrom(A.lineUp(target), A.lineUp(target), true); void save(s => buyCard(s, me, { from: 'lineUp', inst: c })) } }
      },
    }
  }
  // YOU opens the menu (room code, your cards, your hero, leave); another seat opens that player
  const onSeat = (id: string) => (id === me ? setMenuOpen(true) : setSheet({ kind: 'player', pid: id }))
  const locations = p.locations.map(l => faceOf(l))
  const openLocation = (id: string) => { const inst = p.locations.find(l => baseId(l) === id); if (inst) setZoom({ inst, from: 'look' }) }
  // Atrocitus: the cards under your hero, readable
  const underCards = p.underHero.map(c => ({ key: c, card: faceOf(c) }))
  const readUnder = (key: string) => setZoom({ inst: key, from: 'look' })
  // the attack takeovers waiting for you (S4, below): on its way to you, and a hit to acknowledge
  const incomingOpen = !!incomingId && incomingId !== ackAttack && !!incoming && !closedAttacks.current.has(attackN(incoming.cardId, incoming.by))
  const hitOpen = (() => {
    const hit = [...gs.log].reverse().find(e => e.kind === 'hit' && e.by === me)
    if (!hit || hit.n <= ackHit || !hit.card) return null
    const attack = [...gs.log].reverse().find(e => e.kind === 'attack' && e.n < hit.n && e.card === hit.card)
    return attack && !closedAttacks.current.has(attack.n) ? { hit, attack, card: hit.card } : null
  })()
  const lookingFrom = prompt?.kind === 'defend' ? null
    : incomingOpen && lookAway === 'i:' + incomingId ? incoming!.cardId
    : hitOpen && lookAway === 'h:' + hitOpen.hit.n ? hitOpen.card : null
  const banner = (
    <>
      {lookingFrom ? <BackToCall name={dcCard(lookingFrom).name} onPress={() => { setZoom(null); setSheet(null); setLookAway('') }} /> : null}
      {turnBanner && !jld ? <YourTurnBanner key={turnBanner} /> : null}
      {/* After BLOCK or TAKE IT the takeover plays its exit over the screen beneath (it was drawn alone, and the screen
          went blank under it as it drained) */}
      {attackExit.exiting ? <AttackView {...attackExit.exiting.props} exit={attackExit.exiting.kind} blockedKey={attackExit.exiting.detail} /> : null}
      {peek && prompt ? <BackToCall name={faceOf(askingCardOf(prompt)).name} onPress={() => { setZoom(null); setSheet(null); setPeek(false) }} /> : null}
    </>
  )
  // Justice League Dark: your score pile, your abilities, what's in front of you (and Locations taken for the turn)
  const borrowedChips = (pid: string) => (t.pid === pid ? t.borrowed.filter(b => b.control) : []).map(b => ({
    card: faceOf(b.inst), note: b.owner ? `${gs.players[b.owner]?.name ?? ''}'s · till end of turn` : 'Line-Up · till end of turn',
  }))
  const lentChips = (pid: string) => t.borrowed.filter(b => b.control && b.owner === pid && t.pid !== pid).map(b => ({
    card: faceOf(b.inst), note: `Lent to ${gs.players[t.pid]?.name ?? ''} · till end of turn`,
  }))
  const openInPlay = (id: string) => {
    const inst = [...p.locations, ...t.borrowed.map(b => b.inst), ...gs.seatOrder.flatMap(x => gs.players[x].locations)].find(l => baseId(l) === id)
    if (inst) setZoom({ inst, from: 'look' })
  }
  const chipsOf = (withMedal: boolean) => (
    <LocationChips locations={locations} onOpen={openInPlay} label={['IN FRONT', 'OF YOU']} borrowed={myTurn ? borrowedChips(me) : lentChips(me)}
      before={<>
        {withMedal ? <ScoreMedal count={p.scorePile.length} onOpen={() => setSheet({ kind: 'piles', tab: 'score' })} /> : null}
        {myTurn ? dcAbilities(gs, me).map(a => <AbilityChip key={a.key} a={a} onUse={key => { motion.finish(); void save(s => activateDcAbility(s, me, key)) }} />) : null}
      </>} />
  )
  const myChips = jld ? chipsOf(false) : undefined
  const medalFill = (pid: string) => {
    const top = Math.max(0, ...gs.seatOrder.map(id => vpOf(gs.players[id].scorePile)))
    return top > 0 ? Math.max(0, vpOf(gs.players[pid].scorePile)) / top : 0
  }
  const myMedal = jld ? { count: p.scorePile.length, onOpen: () => setSheet({ kind: 'piles', tab: 'score' }), label: 'yours', fill: medalFill(me) } : undefined
  // Back from a card read in full: Justice League Dark's card shrinks back onto the tile it was opened from
  const closeZoom = () => {
    const from = !jld || !zoom ? null : zoom.from === 'hand' ? A.hand(zoom.inst) : zoom.from === 'lineUp' ? A.lineUp(zoom.index ?? gs.lineUp.indexOf(zoom.inst))
      : zoom.from === 'kick' ? A.kick : zoom.from === 'superVillain' ? A.superVillain : null
    if (from) motion.closeZoom(from)
    setZoom(null)
  }
  const toastEl = toast ? <SealToast key={toast.n} title={toast.title} line={toast.line} onDone={() => closeToast(toast.n)} /> : null

  // ── 1c · Heroes dealt, once, at the start ──
  if (!dealtSeen && p.hero) {
    return (
      <HeroesDealtView hero={p.hero as HeroId} heroName={heroName(p.hero)} ability={heroText(p.hero)}
        others={gs.seatOrder.filter(id => id !== me).map(id => `${gs.players[id].name.toUpperCase()} · ${heroName(gs.players[id].hero).toUpperCase()}`)}
        onGo={() => setDealtSeen(true)} />
    )
  }

  // ── S7 · A Super-Villain revealed (every phone) ──
  const reveal = [...gs.log].reverse().find(e => e.kind === 'reveal' && !e.by)
  if (reveal && reveal.n > seenReveal && reveal.card) {
    const sv = reveal.card
    const pend = gs.pending
    const chips = gs.seatOrder.map(id => {
      const pr = pend?.prompts[id]
      const a = pend?.answers[id]
      const status = pr && !a ? (id === me ? '▶ Your call' : isAway(id) ? 'Away · waiting' : '… Choosing')
        : a && pr?.kind === 'defend' && a.cards.length ? '✓ Blocked' : '✓ Done'
      return { name: gs.players[id].name, status, you: id === me }
    })
    takeover.current = true
    return (
      <RevealView card={faceOf(sv, false)} left={gs.superVillains.length} firstAppearance={attackText(baseId(sv), true)} chips={chips} compact={compact}
        reward={cardOf(sv).reward} unavoidable={!!cardOf(sv).unavoidable}
        track={jld ? (() => {
          const defeated = gs.seatOrder.reduce((n, id) => n + gs.players[id].scorePile.filter(c => cardOf(c).superVillain).length, 0)
          return { defeated, total: defeated + gs.superVillains.length }
        })() : undefined}
        action={prompt ? 'YOUR CALL' : 'OK'} onAction={() => setSeenReveal(reveal.n)} />
    )
  }

  // ── S4 · An attack: your Defense prompt, or (no Defense in hand) a hit to acknowledge ──
  // After BLOCK or TAKE IT the takeover stays drawn, with the props it had, for its exit (motion/useExit).
  if (prompt?.kind === 'defend' && !peek) {
    takeover.current = true
    const fa = prompt.by === ''
    const attackName = dcCard(prompt.cardId).name
    const attackProps: AttackProps = {
      compact, attackCard: faceOf(prompt.cardId, false), attackText: attackText(prompt.cardId, fa),
      caption: fa ? `${attackName} attacks every player.` : `${playerLabel(gs, prompt.by)} played ${attackName} on you.`,
      defenses: prompt.cards.map(c => ({ key: c, card: faceOf(c), line: defenseLine(c, attackName) })),
      others: othersLine(gs, me, isAway), takeIt: takeItLine(prompt.cardId, fa, gs), onTake: () => {},
    }
    return (
      <AttackView {...attackProps} onLook={() => { setZoom(null); setPeek(true) }}
        onBlock={key => { closedAttacks.current.add(attackN(prompt.cardId, prompt.by)); attackExit.start(attackProps, 'blocked', EXIT.blocked, key); void answerMe({ cards: [key] }) }}
        onTake={() => { closedAttacks.current.add(attackN(prompt.cardId, prompt.by)); attackExit.start(attackProps, 'taken', EXIT.taken); void answerMe({ cards: [] }) }} />
    )
  }
  // No Defense, and the others are still deciding: it's on its way to you too, so you see it with them, now
  if (incomingOpen && incoming && lookAway !== 'i:' + incomingId) {
    takeover.current = true
    const name = dcCard(incoming.cardId).name
    const props: AttackProps = {
      compact, attackCard: faceOf(incoming.cardId, false), attackText: attackText(incoming.cardId, false),
      caption: `${playerLabel(gs, incoming.by)} played ${name} on you.`, defenses: [], others: othersLine(gs, me, isAway),
      takeIt: takeItLine(incoming.cardId, false, gs), onTake: () => {},
    }
    return <AttackView {...props} onLook={() => { setZoom(null); setLookAway('i:' + incomingId) }}
      onTake={() => { closedAttacks.current.add(attackN(incoming.cardId, incoming.by)); attackExit.start(props, 'taken', EXIT.taken); setAckAttack(incomingId) }} />
  }
  if (hitOpen && lookAway !== 'h:' + hitOpen.hit.n) {
    const { hit, attack, card } = hitOpen
    const hitProps: AttackProps = {
      compact, attackCard: faceOf(card, false), attackText: attackText(card, false),
      caption: `${playerLabel(gs, attack.by)} played ${dcCard(card).name} on you.`, defenses: [], others: othersLine(gs, me, isAway),
      takeIt: takeItLine(card, false, gs), onTake: () => {},
    }
    takeover.current = true
    return <AttackView {...hitProps} onLook={() => { setZoom(null); setLookAway('h:' + hit.n) }} onTake={() => { attackExit.start(hitProps, 'taken', EXIT.taken); setAckHit(hit.n) }} />
  }

  // ── Which screen, and how you get to it (Justice League Dark): read while rendering, as the old screen is still drawn.
  // The earlier takeovers (a reveal, an attack) have entrances of their own, and return before this.
  const sealMode = !!prompt && prompt.kind === 'choose' && prompt.verb === 'SEAL' && !!prompt.cards.length && prompt.cards.every(c => gs.lineUp.includes(c))
  if (jld) {
    const k = tfKey && !tfHeld ? tfKey : prompt && !peek && !held ? (sealMode ? 'seal' : 'prompt:' + promptKey) : menuOpen || heroOpen || zoom || sheet ? 'other' : myTurn && !t.ending ? 'table' : 'watch'
    screenNow.current = k
    const was = lastScreen.current
    const plain = k === 'table' || k === 'watch'
    if (k !== was && k !== 'other' && (was !== 'other' || !plain)) {
      const how = k.startsWith('tf:') ? 'wipe' as const
        // END TURN: the watching screen slides in over the rack
        : k.startsWith('prompt:') || (k === 'seal' && (was !== 'table' || view === 'hand')) || (k === 'watch' && was === 'table') ? 'enter' as const
        : plain && was.startsWith('prompt:') ? 'leave' as const
        : plain && was.startsWith('tf:') ? 'fade' as const : null
      const el = how && motion.takeScreen()
      if (how && el) screenTurn.current = { el, how }
    }
  }

  // ── Justice League Dark · 05 · Transforming / Reverting: your card, on your phone, until you press on ──
  const tfEntry = jld ? [...gs.log].reverse().find(e => (e.kind === 'transform' || e.kind === 'revert') && e.by === me) : undefined
  if (tfEntry && tfEntry.n > seenTf && tfEntry.card && !tfHeld) {
    const from = faceOf(tfEntry.card, false)
    const to = tfEntry.to ? faceOf(tfEntry.to, false) : null
    takeover.current = true
    const toHand = !!tfEntry.to && p.hand.some(c => baseId(c) === tfEntry.to)
    const tf = tfEntry.kind === 'transform'
    const where = !to ? '' : to.character ? 'in front of you for the rest of the game' : toHand ? 'into your hand' : 'into your discard pile'
    const captions = tf
      ? [`${from.name} → Sealed in your score pile`, to ? `${to.name} → ${fromWord(tfEntry.from).toLowerCase()}, ${where}` : 'None left to gain: you gain nothing.']
      : [`${from.name} → ${baseId(tfEntry.card) === 'darkRaven' ? 'back to the Transformation Zone' : 'Sealed in your score pile'}`, to ? `${to.name} → out of your score pile, into your discard pile` : 'It wasn’t in your score pile: nothing comes back.']
    return <TransformView sealed={p.scorePile.length} kind={tf ? 'transform' : 'revert'} from={from} to={to} captions={captions} action={toHand ? 'INTO YOUR HAND ✓' : 'OK ✓'} onDone={() => {
      setSeenTf(tfEntry.n)
      const got = toHand ? p.hand.find(c => baseId(c) === tfEntry.to) : undefined
      if (got) { setGlowKey(got); clearTimeout(glowTimer.current); glowTimer.current = window.setTimeout(() => setGlowKey(undefined), 1400) }
    }} />
  }

  // ── Justice League Dark · Seal mode (README 06): Sealing from the Line-Up is picked on the rack's rows ──
  if (jld && prompt && !peek && !held && sealMode && prompt.kind === 'choose') {
    takeover.current = true
    sealModeKey.current = promptKey
    const eligible = prompt.cards.map(c => gs.lineUp.indexOf(c))
    const picks = selected.filter(c => prompt.cards.includes(c))
    const n = picks.length
    const valid = n >= prompt.min && n <= prompt.max
    const source = faceOf(askingCardOf(prompt)).name.toUpperCase()
    const toggle = (slot: number) => {
      motion.finish()
      const c = gs.lineUp[slot]
      setSelected(sel => sel.includes(c) ? sel.filter(x => x !== c) : prompt.max === 1 ? [c] : sel.length >= prompt.max ? sel : [...sel, c])
    }
    // the rack is drawn first, on its own (not with the answer: the beat would be measured from the card read in full,
    // and the big card would fly), then the small tiles are kept as they're drawn and the answer is written
    const sealNow = (cards: string[]) => {
      motion.finish()
      flushSync(() => { setZoom(null); if (myTurn) setView('rack') })
      cards.forEach((c, i) => { const a = A.lineUp(gs.lineUp.indexOf(c)); motion.keepFrom(a, a, true, i > 0) })
      void answerMe({ cards })
    }
    const sealBar = (
      <>
        <div style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.06em', color: color.mutedOnInk, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{source} · SEAL {prompt.min === prompt.max ? prompt.max : 'UP TO ' + prompt.max}</div>
          <div style={{ fontFamily: font.display, fontSize: 19, letterSpacing: '.04em', color: color.card, whiteSpace: 'nowrap' }}>{n} / {prompt.max}{viewW() < 375 ? '' : ' PICKED'}</div>
        </div>
        <SecondaryButton tight onPress={() => { setZoom(null); setPeek(true) }}>Look</SecondaryButton>
        {prompt.min === 0 ? <SecondaryButton tight onPress={() => { setZoom(null); void answerMe({ cards: [] }) }}>Skip</SecondaryButton> : null}
        {valid && n > 0 ? <PrimaryButton onPress={() => sealNow(picks)}>SEAL{viewW() < 375 ? '' : ' ' + (n === 1 ? cardOf(picks[0]).name.toUpperCase() : n)}</PrimaryButton>
          : <WaitingButton>{viewW() < 375 ? 'PICK' : 'PICK A ROW'}</WaitingButton>}
      </>
    )
    // a row tapped is read in full first, as when buying: SEAL IT from there (or pick it, when you may Seal several)
    if (zoom && zoom.from === 'lineUp' && gs.lineUp.includes(zoom.inst)) {
      const c = zoom.inst
      const slot = gs.lineUp.indexOf(c)
      const can = prompt.cards.includes(c)
      const on = picks.includes(c)
      const action = !can ? null
        : prompt.max === 1 ? { label: 'SEAL IT', onPress: () => sealNow([c]) }
        : { label: on ? 'UNPICK' : picks.length >= prompt.max ? `${prompt.max} PICKED ALREADY` : 'PICK TO SEAL', onPress: () => { if (on || picks.length < prompt.max) toggle(slot); setZoom(null) } }
      return (
        <CardView card={faceOf(c, false)} where={`LINE-UP · ${slot + 1} OF ${gs.lineUp.length} · ${source} SEALS`} power={t.power} onBack={closeZoom} action={action}
          footer={can ? undefined : <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 13, lineHeight: 1.25, color: color.muted }}>{source[0] + source.slice(1).toLowerCase()} can’t Seal this one.</div>} />
      )
    }
    return (
      <div data-dc="page" style={{ position: 'relative' }}>
        <RackView seats={seats} onSeat={onSeat} handCount={p.hand.length} power={t.power} onHand={() => {}} toast={toastEl}
          lineUp={{ ...lineUp(false), seal: { eligible, picked: picks.map(c => gs.lineUp.indexOf(c)), onToggle: toggle } }} bought={[]} frozen={false} banner={banner}
          onHero={() => setHeroOpen(true)} onEndTurn={() => {}} sealBar={sealBar}
          stacks={rackStacks()} surged={surgedCount} medal={myMedal} />
      </div>
    )
  }

  // ── S5 · A choice a card asks for ──
  if (prompt && !peek && !held) {
    takeover.current = true
    const act = actOf(prompt)
    // an option about cards (a Transform, a look at a deck) shows them; a choice offers its cards
    const cards: ChoiceCard[] = (prompt.kind === 'option' ? prompt.show ?? [] : prompt.cards).map(c => ({ key: c, card: faceOf(c, prompt.kind !== 'option'), pile: pileOf(gs, me, c) }))
    const piles = [...new Set(cards.map(c => c.pile))]
    const tab = piles.includes(choiceTab) ? choiceTab : piles[0] ?? ''
    const answer = (cardsChosen: string[], option?: string) => void answerMe({ cards: cardsChosen, ...(option ? { option } : {}) })
    const source = askingCardOf(prompt)
    const readInst = reading === 'source' ? source : reading && (prompt.cards.includes(reading) || prompt.show?.includes(reading)) ? reading : null
    return (
      <>
      {readInst ? (
        // READ: the card in full over the choice; Back returns to it with your picks kept
        <div style={{ position: 'fixed', inset: 0, zIndex: 48 }}>
          <CardView card={faceOf(readInst, false)} power={t?.power ?? 0} onBack={() => setReading(null)}
            where={reading === 'source' ? 'THE CARD ASKING' : (cards.find(c => c.key === readInst)?.pile ?? '').toUpperCase()} />
        </div>
      ) : null}
      <ChoiceView compact={compact} onRead={setReading} onLook={() => { setReading(null); setPeek(true) }} source={faceOf(askingCardOf(prompt), false)} ask={prompt.text} verb={act.verb} stamp={act.stamp}
        min={prompt.min} max={prompt.max} counts={prompt.counts} cards={cards} selected={selected} tab={tab} onTab={setChoiceTab}
        onToggle={key => motion.finish() ?? setSelected(s => s.includes(key) ? s.filter(k => k !== key) : s.length >= (prompt.counts ? Math.max(...prompt.counts) : prompt.max) ? (prompt.max === 1 ? [key] : s) : [...s, key])}
        onConfirm={() => answer(selected)}
        onSkip={prompt.kind === 'choose' && (prompt.min === 0 || prompt.counts?.includes(0)) ? () => answer([]) : undefined}
        options={prompt.kind === 'option' ? prompt.options : undefined} onOption={id => answer([], id)} />
      </>
    )
  }

  // ── The menu ──
  if (menuOpen) {
    return (
      <>
        <MenuView roomCode={gs.roomCode} onBack={() => setMenuOpen(false)}
          talk={talkSettings ? { emotes: talkSettings.prefs.emotes, bubbles: talkSettings.prefs.bubbles,
            onEmotes: () => talkSettings.setPrefs(x => ({ ...x, emotes: !x.emotes })), onBubbles: () => talkSettings.setPrefs(x => ({ ...x, bubbles: !x.bubbles })) } : undefined}
          onCards={() => { setMenuOpen(false); setSheet({ kind: 'piles', tab: playing ? 'played' : 'hand' }) }}
          onHero={() => { setMenuOpen(false); setHeroOpen(true) }} onLeave={() => setLeaving(true)} />
        {leaving && (
          <ConfirmRoomExit kind="leave" onCancel={() => setLeaving(false)} onConfirm={async () => { setLeaving(false); setMenuOpen(false); await leaveGame() }} />
        )}
      </>
    )
  }

  // ── Your hero, read in full ──
  if (heroOpen && p.hero) {
    return <HeroView hero={p.hero as HeroId} heroName={heroName(p.hero)} ability={heroText(p.hero)} frozen={!!p.heroDown} onBack={() => setHeroOpen(false)} />
  }

  // ── S6a · A card read in full ──
  if (zoom) {
    const c = zoom.inst
    const inHand = zoom.from === 'hand' && p.hand.includes(c)
    const inLine = zoom.from === 'lineUp' && gs.lineUp.includes(c)
    const cost = cardOf(c).cost
    const isKick = zoom.from === 'kick'
    const isSv = zoom.from === 'superVillain' && gs.superVillains[0] === c && gs.svFaceUp
    const price = isSv ? superVillainCost(gs) ?? cost : cost
    const buy = (b: Parameters<typeof buyCard>[2]) => ({ label: `${isSv ? 'DEFEAT' : 'BUY'} FOR ${price}`, onPress: () => { motion.finish(); setZoom(null); void save(s => buyCard(s, me, b)) } })
    const affordable = can && price <= t.power
    const pw = faceOf(c).power
    const isWeak = jld && baseId(c) === 'weaknessJld'
    const playable = inHand && can && (!isWeak || p.hand.length >= 3)
    const action = playable ? { label: isWeak ? 'RETURN IT · DISCARD 2' : `PLAY IT${pw ? ' · +' + pw : ''}`, onPress: () => { motion.finish(); motion.keepFrom(A.cover, A.hand(c)); setZoom(null); void save(s => playCard(s, me, c)) } }
      : inLine && affordable ? buy({ from: 'lineUp', inst: c })
      : isKick && affordable && gs.kicks.length ? buy({ from: 'kick' })
      : isSv && affordable ? buy({ from: 'superVillain' })
      : null
    const where = inHand ? `YOUR HAND · ${p.hand.indexOf(c) + 1} OF ${p.hand.length}`
      : inLine ? `LINE-UP · ${(zoom.index ?? gs.lineUp.indexOf(c)) + 1} OF ${gs.lineUp.length}`
      : isKick ? `${jld ? 'MYSTIC RITUAL' : 'KICK'} · ${gs.kicks.length} LEFT`
      : isSv ? `SUPER-VILLAIN · ${gs.superVillains.length} LEFT` : typeWord(c)
    const fa = isSv ? cardOf(c).firstAppearance : undefined
    const note = jld ? zoomNote(gs, me, c, isSv) : fa ? `First Appearance (already happened): ${attackText(baseId(c), true)}` : ''
    return (
      <CardView card={isSv ? { ...faceOf(c, false), cost: price } : faceOf(c, false)} where={where} power={myTurn ? t.power : 0} onBack={closeZoom} action={action}
        footer={note ? <div style={{ whiteSpace: 'pre-line', fontFamily: font.body, fontWeight: 600, fontSize: 13, lineHeight: 1.25, color: cardOf(c).transformed ? color.mutedOnInk : color.muted }}>{note}</div> : undefined} />
    )
  }

  // ── S6b / S6c · Piles and players ──
  // Justice League Dark (round 3 §4): the spread, every pile a stack across the top, the one picked as one big card
  const cardsOf = (list: string[]) => list.map(c => ({ key: c, card: faceOf(c) }))
  const byName = (list: string[]) => [...list].sort((a, b) => cardOf(a).name.localeCompare(cardOf(b).name))
  if (jld && sheet?.kind === 'piles') {
    const piles: SpreadPile[] = [
      playing ? { id: 'played', label: 'PLAYED', cards: cardsOf(t.played) } : { id: 'hand', label: 'HAND', cards: cardsOf(p.hand) },
      // the deck in no order (its real order is what you'll draw next)
      { id: 'deck', label: 'DECK', cards: cardsOf(byName(p.deck)), note: 'In no order' },
      { id: 'discard', label: 'DISCARD', cards: cardsOf([...p.discard].reverse()), note: 'Others see only this one' },
      { id: 'score', label: 'SCORE', cards: [...p.scorePile].reverse().map(c => ({ key: c, card: faceOf(c), note: sealedHow(p.sealedFrom?.[c.replace(/#/g, '_')]) })), note: `Newest first · ${vpOf(p.scorePile)} VP at the end` },
      { id: 'inPlay', label: 'IN PLAY', cards: cardsOf(p.locations) },
      ...(p.underHero.length ? [{ id: 'under', label: 'UNDER HERO', cards: cardsOf(p.underHero) }] : []),
    ]
    return <SpreadView title="YOUR CARDS" from={A.seat(me)} still={shownLast.current === 'zoom' || shownLast.current === 'sheet:piles'} piles={piles} start={sheet.tab} onCard={key => setZoom({ inst: key, from: 'look' })} onClose={() => setSheet(null)} onMenu={() => setMenuOpen(true)} />
  }
  if (jld && sheet?.kind === 'player' && gs.players[sheet.pid]) {
    const q = gs.players[sheet.pid]
    const top = q.discard[q.discard.length - 1]
    // their hand and deck stay hidden; their discard shows its top card; their score pile is public
    const piles: SpreadPile[] = [
      { id: 'hand', label: 'HAND', cards: [], hidden: q.hand.length },
      { id: 'deck', label: 'DECK', cards: [], hidden: q.deck.length },
      { id: 'discard', label: 'DISCARD', cards: top ? cardsOf([top]) : [], note: q.discard.length > 1 ? `The top card of ${q.discard.length}` : undefined },
      { id: 'score', label: 'SCORE', cards: cardsOf([...q.scorePile].reverse()), note: `Newest first · ${vpOf(q.scorePile)} VP at the end` },
      { id: 'inPlay', label: 'IN PLAY', cards: cardsOf(q.locations) },
    ].map(x => (x.hidden === 0 ? { ...x, hidden: undefined } : x))
    return <SpreadView key={sheet.pid} from={A.seat(sheet.pid)} still={shownLast.current === 'zoom' || shownLast.current === 'sheet:player' + sheet.pid} title={`${q.name.toUpperCase()}’S CARDS`} sub={q.hero ? `${heroName(q.hero)} · ${heroText(q.hero).split('\n').join(' ')}` : undefined}
      piles={piles} start="score" onCard={key => setZoom({ inst: key, from: 'look' })} onClose={() => setSheet(null)}
      extra={(() => { const m = muteRow(sheet.pid); return m ? <TalkSetRow title={'MUTE ' + q.name.toUpperCase()} note={'Hides ' + q.name + '’s emotes and chat bubbles. ' + q.name + '’s messages still land in CHAT, without the badge.'} on={m.on} onToggle={m.onToggle} top bottom /> : undefined })()} />
  }
  if (sheet?.kind === 'piles') {
    const group = (list: string[]) => {
      const m = new Map<string, { key: string; card: ReturnType<typeof faceOf>; count: number }>()
      for (const c of list) { const id = baseId(c); const g = m.get(id); if (g) g.count += 1; else m.set(id, { key: c, card: faceOf(c), count: 1 }) }
      return [...m.values()]
    }
    const tabs: PileTab[] = [
      ...(playing ? [{ id: 'played', label: 'Played', cards: group(t.played) }] : [{ id: 'hand', label: 'Hand', cards: group(p.hand) }]),
      { id: 'discard', label: 'Discard', cards: group(p.discard), note: p.discard.length ? `Top card: ${cardOf(p.discard[p.discard.length - 1]).name}. Others see only that one.` : undefined },
      { id: 'deck', label: 'Deck', cards: group(p.deck), note: 'Your deck, in no order: what’s left to draw before the next shuffle.' },
      ...(p.underHero.length ? [{ id: 'under', label: 'Under hero', cards: group(p.underHero), note: 'Atrocitus put these under your hero. They go back on top of your deck when he’s defeated.' }] : []),
    ]
    return (
      <>
        <PilesView title="YOUR CARDS" tabs={tabs} tab={sheet.tab} onTab={tab => setSheet({ kind: 'piles', tab })} onBack={() => setSheet(null)}
          onCard={key => setZoom({ inst: key, from: 'look' })} />
      </>
    )
  }
  if (sheet?.kind === 'zone') {
    // where every copy of each Transformed card is: in the zone, with a player (hand, deck, play), in a score pile, destroyed
    const where = (id: string): string => {
      const parts: string[] = []
      const inZone = (gs.transformZone ?? []).filter(c => baseId(c) === id).length
      if (inZone) parts.push(`${inZone} left`)
      for (const pid of gs.seatOrder) {
        const q = gs.players[pid]
        const name = pid === me ? 'You' : q.name
        if ([...q.hand, ...q.deck, ...q.discard, ...q.locations, ...(t.pid === pid ? t.played : [])].some(c => baseId(c) === id)) parts.push(pid === me ? 'You have it' : `${name} has it`)
        if (q.scorePile.some(c => baseId(c) === id)) parts.push(pid === me ? 'In your score pile' : `In ${name}'s score pile`)
      }
      if (gs.destroyed.some(c => baseId(c) === id)) parts.push('Destroyed')
      return parts.join(' · ') || 'None left'
    }
    const rows = [...JLD_TRANSFORMED].sort((a, b) => a.name.localeCompare(b.name)).map(c => {
      const face = faceOf(c.id, false)
      const inst = [...(gs.transformZone ?? []), ...gs.seatOrder.flatMap(id => ownedOf(gs.players[id])), ...gs.destroyed].find(x => baseId(x) === c.id) ?? c.id + '#0'
      return { key: inst, card: face, from: face.from ?? '', where: where(c.id) }
    })
    return <ZoneSheet seats={seats} rows={rows} onCard={key => setZoom({ inst: key, from: 'look' })} onClose={() => setSheet(null)} />
  }
  if (sheet?.kind === 'player' && gs.players[sheet.pid]) {
    const q = gs.players[sheet.pid]
    const top = q.discard[q.discard.length - 1]
    return (
      <PlayerView seats={seats} name={q.name} hero={(q.hero || undefined) as HeroId | undefined} heroName={heroName(q.hero)} ability={heroText(q.hero)} frozen={!!q.heroDown}
        deck={q.deck.length} hand={q.hand.length} discard={q.discard.length} locations={q.locations.map(l => faceOf(l))} discardTop={top ? faceOf(top) : null}
        scorePile={jld ? { cards: q.scorePile.map(c => faceOf(c)), vp: vpOf(q.scorePile) } : undefined}
        onCard={id => { const inst = [...q.locations, ...q.discard, ...q.scorePile].find(c => baseId(c) === id); if (inst) setZoom({ inst, from: 'look' }) }}
        onBack={() => setSheet(null)} mute={muteRow(sheet.pid)} />
    )
  }

  // ── S2 · Your turn ── (once you've pressed END TURN, what's left of it (a Reward, the next Super-Villain's reveal and
  // attack) plays out over the watching screen, on the player who's next, not over your hand)
  if (myTurn && !t.ending) {
    const waitNames = waitingOn(gs).map(id => gs.players[id]?.name).filter(Boolean)
    const note = waitNames.length ? `Waiting for ${waitNames.join(' and ')}…`
      : p.heroDown ? `No ${heroName(p.hero)} bonus: frozen`
      : t.playedIds.length ? `${heroName(p.hero)} · ${heroText(p.hero)}` : undefined
    // Undo: your last move, while it revealed nothing and touched no one else (dcLogic.ts, "Undo")
    const before = undoStack.current[undoStack.current.length - 1]
    const onUndo = before && can && !busy ? () => void save(s => undoTo(before, s, me), true) : undefined
    const rackEl = (
      <RackView seats={seats} onSeat={onSeat} handCount={p.hand.length} power={t.power} onHand={() => turnPage('hand')} toast={toastEl} onLog={() => onLog(true)}
        endWait={gs.bg ? (waitNames.length === 1 ? `WAITING ON ${waitNames[0].toUpperCase()}` : `WAITING ON ${waitNames.length || ''}`.trim()) : undefined}
        stacks={jld ? rackStacks() : undefined}
        surged={jld ? surgedCount : undefined} medal={myMedal}
        lineUp={lineUp(true)} bought={t.gained.map(c => faceOf(c))} frozen={!!p.heroDown} banner={banner} onHero={() => setHeroOpen(true)} onUndo={onUndo}
        riddler={t.riddler ? { canPay: can && t.power >= 3 && gs.mainDeck.length > 0, onPay: () => void save(s => riddlerGain(s, me)) } : undefined}
        onEndTurn={() => {
          if (!can || busy) return
          // Justice League Dark: the watching screen slides in over this one ("Which screen" above)
          if (jld) motion.finish()
          else setView('hand')
          void save(s => endTurn(s, me))
        }} />
    )
    const handEl = (
      <HandView seats={seats} onSeat={onSeat} played={played} power={t.power} note={note} compact={compact} onLog={() => onLog(true)}
        playingAll={playingAll} onPlayAll={playingAll || (can && !busy && p.hand.filter(c => jld ? baseId(c) !== 'weaknessJld' : true).length >= 2) ? () => setPlayingAll(x => !x) : undefined}
        hand={p.hand.map(c => ({ key: c, card: jld ? { ...faceOf(c), ...footOf(gs, me, c) } : faceOf(c) }))} onCard={key => { motion.finish(); motion.zoomFrom(A.hand(key)); setZoom({ inst: key, from: 'hand' }) }}
        chipRow={myChips} toast={toastEl} medal={myMedal} handGap={sealGap} handGlow={glowKey}
        deck={p.deck.length} discard={p.discard.length} onRack={() => turnPage('rack')}
        discardTop={p.discard.length ? faceOf(p.discard[p.discard.length - 1]) : null} rackNew={jld ? rackNew : 0}
        locations={locations} onLocation={openLocation} frozen={!!p.heroDown} banner={banner} onHero={() => setHeroOpen(true)} onUndo={onUndo}
        underHero={underCards} onUnder={readUnder} handScroll={handScroll} />
    )
    // The page you're turning to slides over the one you're leaving, which stays drawn underneath (taps off) until it's
    // covered. The wrapper is always there, so ending the slide doesn't remount the page.
    return (
      <>
        {under && under !== view ? (
          <div key="under" aria-hidden style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }}>{under === 'rack' ? rackEl : handEl}</div>
        ) : null}
        <div key="page" data-dc="page" style={{ position: 'relative', zIndex: 1, boxShadow: under ? '0 0 22px rgba(0,0,0,.45)' : undefined }}>
          {view === 'rack' ? rackEl : handEl}
        </div>
      </>
    )
  }

  // ── S3 · Someone else's turn ── (or yours ending: the player who's next, with nothing played yet)
  const ending = myTurn
  const wid = ending ? foesOf(gs, me)[0] ?? me : t.pid
  const wp = gs.players[wid]
  const next = foesOf(gs, wid)[0]
  const live = [...gs.log].reverse().filter(e => e.n > lastN(gs, x => x.kind === 'turn') && e.kind !== 'turn').slice(0, 2).reverse().map(e => logLine(gs, e)).join(' ')
  const turnAway = isAway(wid)
  const liveLine = live || (ending ? 'Your turn is ending.' : `${wp?.name ?? ''} is choosing what to play.`)
  const skip = !ending && dcAmHost && turnAway && skipReady && passAway(gs, t.pid) ? () => void save(s => passAway(s, t.pid, me)) : undefined
  // ── Justice League Dark (round 3 §3): the ribbon, the stacks as icons, the Line-Up as a grid; no bottom bar ──
  if (jld) {
    const shown = ending ? [] : played
    const latest = [...shown].reverse().find(c => !c.gone)?.card
    const readPlayed = (key: string) => setZoom({ inst: key.split('@')[0], from: 'look' })
    const sv = gs.superVillains[0]
    const icons = {
      sv: sv ? { card: gs.svFaceUp ? faceOf(sv) : undefined, faceDown: !gs.svFaceUp, cost: gs.svFaceUp ? (superVillainCost(gs) ?? cardOf(sv).cost) : '?',
        ...(gs.svFaceUp ? { onOpen: () => { motion.finish(); setZoom({ inst: sv, from: 'superVillain' }) } } : {}) } : null,
      ritual: gs.kicks.length ? { face: faceOf(gs.kicks[gs.kicks.length - 1]), count: gs.kicks.length, onOpen: () => { motion.finish(); setZoom({ inst: gs.kicks[gs.kicks.length - 1], from: 'kick' }) } } : null,
      zone: { count: gs.transformZone?.length ?? 0, onOpen: () => setSheet({ kind: 'zone', tab: 'zone' }) },
      mainDeck: gs.mainDeck.length,
    }
    return (
      <div data-dc="page" style={{ position: 'relative' }}>
        <WatchNight seats={seats} note={next === me ? 'You’re next' : undefined} name={wp?.name ?? ''} onLog={() => onLog(true)} bought={!ending && t.gained.length ? faceOf(t.gained[t.gained.length - 1]) : null}
          // your hand is a tap on your seat pill (no bottom bar); another seat opens that player
          onSeat={id => (id === me ? setSheet({ kind: 'piles', tab: 'hand' }) : setSheet({ kind: 'player', pid: id }))}
          power={ending ? 0 : t.power} played={shown} live={liveLine} latest={latest}
          away={turnAway ? 'Away · phone closed' : undefined} onSkip={skip}
          onRibbon={() => { motion.finish(); setSpellOpen(true) }}
          lineUp={lineUp(false)} surged={surgedCount} icons={icons}
          medal={wp ? { count: wp.scorePile.length, onOpen: () => setSheet({ kind: 'player', pid: wid }), label: 'theirs', fill: medalFill(wid) } : undefined}
          toast={toastEl} banner={banner} />
        {spellOpen ? <SpellSheet still={shownLast.current === 'zoom'} name={wp?.name ?? ''} played={shown} power={ending ? 0 : t.power} onCard={readPlayed} onClose={() => setSpellOpen(false)}
          tab={spellTab} onTab={setSpellTab} log={<LogRows turns={logTurns(gs)} onCard={inst => setZoom({ inst, from: 'look' })} />} /> : null}
      </div>
    )
  }
  return (
    <div data-dc="page" style={{ position: 'relative' }}>
    <WatchView seats={seats} onSeat={onSeat} note={next === me ? 'You’re next' : undefined} name={wp?.name ?? ''} onLog={() => onLog(true)}
      onRibbon={() => { motion.finish(); setSpellOpen(true) }} latest={ending ? undefined : [...played].reverse().find(c => !c.gone)?.card}
      heroLine={wp?.hero ? `${heroName(wp.hero)} · ${heroText(wp.hero)}` : ''}
      away={turnAway}
      power={ending ? 0 : t.power} played={ending ? [] : played} bought={!ending && t.gained.length ? faceOf(t.gained[t.gained.length - 1]) : null}
      live={liveLine} lineUp={lineUp(false)}
      youHero={heroName(p.hero)} handCount={p.hand.length} onHand={() => setSheet({ kind: 'piles', tab: 'hand' })} underHero={underCards} onUnder={readUnder}
      chipRow={jld ? (
        <LocationChips locations={wp ? wp.locations.map(l => faceOf(l)) : []} onOpen={openInPlay} label={['IN FRONT', 'OF ' + (wp?.name ?? '').toUpperCase()]}
          borrowed={ending ? [] : borrowedChips(t.pid).map(b => (b.note.startsWith(p.name + "'s") ? { ...b, note: 'Yours · lent till end of turn' } : b))} />
      ) : undefined} toast={toastEl}
      medal={jld && wp ? { count: wp.scorePile.length, onOpen: () => setSheet({ kind: 'player', pid: wid }), label: 'theirs', fill: medalFill(wid) } : undefined}
      onSkip={skip}
      banner={banner} onHero={() => setHeroOpen(true)} />
    {spellOpen ? <SpellSheet still={shownLast.current === 'zoom'} name={wp?.name ?? ''} played={ending ? [] : played} power={ending ? 0 : t.power} onCard={key => setZoom({ inst: key.split('@')[0], from: 'look' })} onClose={() => setSpellOpen(false)}
      tab={spellTab} onTab={setSpellTab} log={<LogRows turns={logTurns(gs)} onCard={inst => setZoom({ inst, from: 'look' })} />} /> : null}
    </div>
  )
})

/** Stepped out of a choice: a gold pill above the bar, back to it. */
function BackToCall({ name, onPress }: { name: string; onPress: () => void }) {
  return (
    // placed by the wrapper; the button rises (an animated element never carries its own transform)
    <div style={{ position: 'fixed', left: 12, right: 12, bottom: 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 82px)', zIndex: 46, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
    <button onClick={onPress} className="dc-anim dc-rise dc-ease-out"
      style={{ pointerEvents: 'auto', maxWidth: '100%', minHeight: 44, padding: '0 16px', background: color.gold, color: color.ink, border: '2.5px solid ' + color.ink, borderRadius: 24,
        boxShadow: '3px 3px 0 #000', fontFamily: font.display, fontSize: 18, letterSpacing: '.04em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', cursor: 'pointer' }}>
      ▶ BACK TO YOUR CALL · {name.toUpperCase()}
    </button>
    </div>
  )
}

/** Which pile a card a prompt offers is in, from the asked player's side: a tab label. */
function pileOf(st: DcState, me: string, inst: string): string {
  const p = st.players[me]
  if (p.hand.includes(inst)) return 'Hand'
  if (p.discard.includes(inst)) return 'Discard'
  if (st.lineUp.includes(inst)) return 'Line-Up'
  if (p.scorePile.includes(inst)) return 'Score pile'
  if (p.locations.includes(inst)) return 'In play'
  if (p.deck.includes(inst)) return 'Deck'
  if (st.turn?.playedInsts.includes(inst)) return 'Played'
  if (st.destroyed.includes(inst)) return 'Destroyed'
  return 'Revealed'
}

/** How a card got into the score pile, for its row (README 07). */
function sealedHow(from: string | undefined): string {
  if (from === 'defeated') return 'Defeated'
  if (from === 'played') return 'Sealed from your play area'
  return from ? fromWord(from).replace(/^From /, 'Sealed from ') : 'Sealed'
}

/** Every card a player holds, anywhere but the score pile's companions in play. */
const ownedOf = (q: DcState['players'][string]) => [...q.hand, ...q.deck, ...q.discard, ...q.locations, ...q.scorePile]

/** Where a Sealed or Transformed card came from, in words. */
function fromWord(from: string | undefined): string {
  switch (from) {
    case 'hand': return 'From your hand'
    case 'discard': return 'From your discard pile'
    case 'deck': return 'From your deck'
    case 'played': case 'locations': return 'From your play area'
    case 'lineUp': return 'From the Line-Up'
    case 'mainDeck': return 'From the main deck'
    case 'destroyed': return 'From the destroyed pile'
    case 'scorePile': return 'From your score pile'
    case 'transformZone': return 'From the Transformation Zone'
    case 'kick': return 'From the Mystic Ritual stack'
    default: return 'Sealed'
  }
}

/** Justice League Dark: the strip at the foot of a card in your hand (TRANSFORM READY, or a Weakness to return). */
function footOf(st: DcState, me: string, inst: string): Partial<ReturnType<typeof faceOf>> {
  if (baseId(inst) === 'weaknessJld') {
    const enough = st.players[me].hand.length >= 3
    return { foot: { text: enough ? '↩ DISCARD 2 TO RETURN' : 'NEED 2 OTHER CARDS', tone: 'muted' } }
  }
  return transformReady(st, me, inst) ? { foot: { text: 'TRANSFORM READY', tone: 'mystic' } } : {}
}

/** Justice League Dark: the line under a card read in full: what it Transforms into and where that is, what it Reverts
 *  to, a Nemesis's Reward. */
function zoomNote(st: DcState, me: string, inst: string, isSv: boolean): string {
  const c = cardOf(inst)
  const parts: string[] = []
  // a Nemesis's attack and Reward are left out of its text drawn in full (view.ts textOf): they're here, a line each
  if (c.superVillain && c.firstAppearance) parts.push(`First Appearance${isSv ? ' (already happened)' : ''} — Attack: ${c.firstAppearance}`)
  if (c.superVillain && c.reward) parts.push(`Reward: ${c.reward}`)
  for (const into of c.transformsInto ?? []) {
    const src = transformSource(st, me, into)
    const name = into === 'mysticRitual' ? 'a Mystic Ritual' : faceOf(into).name
    parts.push(`Transforms into ${name}: ${src === 'character' ? 'put in front of you' : src ? (src.from === 'scorePile' ? 'from your score pile' : src.from === 'transformZone' ? 'from the Transformation Zone' : src.from === 'kick' ? 'from its stack' : 'from the destroyed pile') : 'none left'}.`)
  }
  if (c.revertsTo) parts.push(`Reverts to ${faceOf(c.revertsTo).name}, from your score pile.`)
  return parts.join('\n')
}

const typeWord = (inst: string) => {
  const c = cardOf(inst)
  return c.superVillain ? 'SUPER-VILLAIN' : c.type.toUpperCase()
}

/** "Priya blocked with Lasso of Truth · Jo is deciding", for the attack screen. */
function othersLine(st: DcState, me: string, isAway: (id: string) => boolean): string {
  const pend = promptOf(st, me)?.pending ?? attackOn(st, me)?.pending
  if (!pend) return ''
  const parts: string[] = []
  for (const id of Object.keys(pend.prompts)) {
    if (id === me) continue
    const name = st.players[id]?.name ?? ''
    const a = pend.answers[id]
    if (a) parts.push(a.cards.length && pend.prompts[id].kind === 'defend' ? `${name} blocked with ${cardOf(a.cards[0]).name}` : `${name} took it`)
    else if (isAway(id)) parts.push(`${name} is away · waiting for them`)
    else parts.push(`${name} is deciding`)
  }
  return parts.join(' · ')
}
