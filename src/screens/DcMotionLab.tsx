// The DC motion lab, at /#/dc-lab (the base set and Blackest Night), /#/dc-lab/jld (Justice League Dark), /#/dc-lab/wol
// (War of Light, the wl-* situations, its own lab since 2026-12-03):
// the real game screen on a
// local table (no Firebase, no room), set up in each of the situations Claude Design animated (dcLabScenarios.ts,
// dcJldLabScenarios.ts), to compare the live motion with its drawings. Pick a
// situation, tap ▶: the steps play through the real engine. Everything also works by hand, from any seat.
// Neither lab draws the motion monitor unless asked for (?dcmotion, or localStorage.dcMotionDebug = '1'): it sits over the
// top of the screen and takes the taps meant for what's under it (#219, #229).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { DcAnswer, DcState } from '../types/dc'
import type { useGame } from '../hooks/useGame'
import { DcGameScreen } from './DcGameScreen'
import { DcLiveWatchView } from './watch/DcLiveWatch'
import { DcEndScreen } from './DcEndScreen'
import { DcLobbyScreen } from './DcLobbyScreen'
import { ListingContext } from '../components/openRooms/Listing'
import { LAB_SEATS as BASE_SEATS, SCENARIOS as BASE_SCENARIOS } from './dcLabScenarios'
import { JLD_LAB_SEATS, JLD_SCENARIOS } from './dcJldLabScenarios'
import { answerDc, defaultAnswer, normalizeDc, promptOf, settleDc, waitingOn } from '../utils/dcLogic'
import { applyPaths } from './labPaths'
import { useLabTalk } from './labTalk'
import { DcAudio } from '../components/dc/DcAudio'
import { dcBed, dcFlavour } from '../audio/derive/dcCues'
import { DcSoundPanel } from './DcSoundPanel'

type GameHook = ReturnType<typeof useGame>

export type DcLabSet = 'base' | 'jld' | 'wol' | 'ed'
const SET_NAME: Record<DcLabSet, string> = { base: 'Base set', jld: 'Justice League Dark', wol: 'War of Light', ed: 'Emerald Dawn' }
const SET_SHORT: Record<DcLabSet, string> = { base: 'Base', jld: 'JL Dark', wol: 'War of Light', ed: 'Emerald Dawn' }
const SET_HASH: Record<DcLabSet, string> = { base: '#/dc-lab', jld: '#/dc-lab/jld', wol: '#/dc-lab/wol', ed: '#/ed-lab' }
const isEd = (id: string) => id.startsWith('wl-balanced') || id.startsWith('wlb-')
const isWol = (id: string) => id.startsWith('wl-') || id.startsWith('ages-') || id.startsWith('sr-')
/** which lab a situation id belongs to, for links that only say 'dc' */
export const dcLabSetOf = (id: string | undefined, jld: boolean): DcLabSet => (jld ? 'jld' : id && isEd(id) ? 'ed' : id && isWol(id) ? 'wol' : 'base')

export function DcMotionLabView({ set, initial, guide, notes, shot }: { set: DcLabSet; initial?: string
  /** over the panel's own controls: where you are in the changes lab */
  guide?: ReactNode
  /** under Run: what to look for, with Run still in reach */
  notes?: ReactNode
  /** start with the panel hidden (screenshots) */
  shot?: boolean }) {
  const jld = set === 'jld'
  const SCENARIOS = jld ? JLD_SCENARIOS : BASE_SCENARIOS.filter(s => set === 'ed' ? isEd(s.id) : isWol(s.id) === (set === 'wol') && !isEd(s.id))
  const LAB_SEATS = jld ? JLD_LAB_SEATS : BASE_SEATS
  const [id, setId] = useState(initial ?? SCENARIOS[0].id)
  const sc = SCENARIOS.find(s => s.id === id) ?? SCENARIOS[0]
  const [st, setSt] = useState<DcState>(() => { const b = sc.build(); sc.seed?.(b); return b })
  const [me, setMe] = useState(sc.me)
  const [reduced, setReduced] = useState(false)
  // the passive draft (2026-11-28): on unless ?pvdraft=0, so the old chips can be compared
  const [pvDraft, setPvDraft] = useState(() => !/[?&]pvdraft=0/.test(window.location.hash))
  const [auto, setAuto] = useState(true)
  const [open, setOpen] = useState(!shot)
  const [round, setRound] = useState(0)
  const [listed, setListed] = useState<'on' | 'off'>(sc.listing ?? 'off')
  const [msg, setMsg] = useState('')
  // a watching situation: what the watcher's screens tried to write (the answer is always 0)
  const [wrote, setWrote] = useState(0)
  const spyWrite = useCallback(async () => { setWrote(n => n + 1); (window as unknown as { __dcWatchWrites?: number }).__dcWatchWrites = ((window as unknown as { __dcWatchWrites?: number }).__dcWatchWrites ?? 0) + 1 }, [])
  const stRef = useRef(st)
  stRef.current = st
  // table talk on this one phone (labTalk.ts): your own emotes and messages, and the other seats' from the steps
  const labTalk = useLabTalk(me, () => stRef.current.turn?.pid ?? '')
  const timers = useRef<number[]>([])
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = [] }
  useEffect(() => clear, [])

  function load(scId: string) {
    clear()
    const s = SCENARIOS.find(x => x.id === scId) ?? SCENARIOS[0]
    const b = s.build(); s.seed?.(b)
    setId(s.id); setSt(b); setMe(s.me); setMsg(''); setRound(r => r + 1); labTalk.reset(); setListed(s.listing ?? 'off')
  }
  function run() {
    load(sc.id)
    setOpen(false)
    let t = 300
    sc.steps.forEach((step, i) => {
      t += step.wait
      timers.current.push(window.setTimeout(() => {
        if (step.say) labTalk.inject(step.say)
        const next = step.run(stRef.current)
        if (next) setSt(next)
        else setMsg(`Step ${i + 1} couldn't run here (waiting on an answer?)`)
      }, t))
    })
  }

  // The other seats answer for themselves: a Defense if they hold one (so blocks show), else the plainest answer.
  useEffect(() => {
    if (!auto) return
    const pid = waitingOn(st).find(p => p !== me)
    // everyone has answered (you last): the turn's phone would carry the attack on, and the lab is every phone
    if (!pid) {
      if (waitingOn(st).length || !settleDc(st)) return
      const t = window.setTimeout(() => { const next = settleDc(stRef.current); if (next) setSt(next) }, 300)
      return () => clearTimeout(t)
    }
    const t = window.setTimeout(() => {
      const pr = promptOf(stRef.current, pid)?.prompt
      if (!pr) return
      const a: DcAnswer = pr.kind === 'defend' && pr.cards.length ? { cards: [pr.cards[0]] } : defaultAnswer(pr)
      const next = answerDc(stRef.current, pid, a)
      // the lab is every phone at once: it carries the attack track on, whoever you're watching as
      if (next) setSt(settleDc(next) ?? next)
    }, 900)
    return () => clearTimeout(t)
  }, [st, me, auto])

  const game = useMemo(() => ({
    dcGameState: st, myPlayerId: me, dcAmHost: me === 'p0', dcTalk: labTalk.talk,
    updateRoomPaths: async (paths: Record<string, unknown>) => { setSt(s => applyPaths(s, paths, normalizeDc)) },
    leaveGame: async () => { window.location.hash = '' }, closeRoom: async () => { window.location.hash = '' },
  }) as unknown as GameHook, [st, me, labTalk.talk])

  const btn: React.CSSProperties = { minHeight: 36, padding: '0 12px', borderRadius: 8, border: '1.5px solid #2b2119', background: '#f6eedb', color: '#2b2119', fontWeight: 700, fontSize: 14, cursor: 'pointer' }
  const runRow = (
    <div style={{ display: 'flex', gap: 8 }}>
      <button style={{ ...btn, flex: 1, background: '#f4cd4b' }} onClick={run}>▶ Run</button>
      <button style={btn} onClick={() => load(sc.id)}>↺ Reset</button>
      {guide && <button style={btn} onClick={() => setOpen(false)}>Hide</button>}
    </div>
  )
  return (
    <div>
      <DcAudio bed={dcBed(st)} flavour={dcFlavour(st)} />
      <DcSoundPanel round={round} />
      {st.phase === 'lobby'
        // a lobby: Open rooms stands in from the situation (the host's switch flips it here, as the real one would)
        ? <ListingContext.Provider value={{ state: listed, isHost: me === 'p0', hostName: 'You', toggle: () => setListed(l => (l === 'on' ? 'off' : 'on')) }}>
            <DcLobbyScreen key={`${round}-${me}`} game={game} />
          </ListingContext.Provider>
        : sc.watching
        ? <DcLiveWatchView key={round} gs={st} onLeave={() => { window.location.hash = '#/labs' }} write={spyWrite} />
        : st.phase === 'ended'
        ? <DcEndScreen key={`${round}-${me}`} game={game} />
        : <DcGameScreen key={`${round}-${me}`} game={game} lab={{ view: sc.view, reduced, monitor: false, pvDraft, ...(sc.grades ? { grades: sc.grades } : {}), ...(sc.hints ? { hints: sc.hints } : {}), ...(sc.hintWhy ? { hintWhy: sc.hintWhy } : {}), ...(sc.zoom ? { zoom: sc.zoom } : {}), ...(sc.pickPlay ? { pickPlay: sc.pickPlay } : {}), ...(sc.cmds ? { cmds: true } : {}), ...(sc.intro ? { intro: true } : {}) }} />}

      {open ? (
        <div data-sfx-ignore="" style={{ position: 'fixed', left: 8, right: 8, bottom: 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 8px)', zIndex: 95,
          background: 'rgba(246,238,219,.97)', border: '2px solid #2b2119', borderRadius: 12, boxShadow: '0 6px 24px rgba(0,0,0,.35)', padding: 10,
          display: 'flex', flexDirection: 'column', gap: 8, fontFamily: 'system-ui, sans-serif', color: '#2b2119', maxHeight: '60%', overflowY: 'auto' }}>
          {guide}
          {guide && runRow}
          {notes}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {!guide && <button style={btn} onClick={() => { window.location.hash = '#/labs' }}>‹ Labs</button>}
            <strong style={{ flex: 1, fontSize: 15 }}>{set === 'ed' ? 'Emerald Dawn motion lab' : set === 'wol' ? 'War of Light motion lab' : `DC motion lab · ${SET_NAME[set]}`}</strong>
            {!guide && <button style={btn} onClick={() => setOpen(false)}>Hide</button>}
          </div>
          {!guide && (
            <div style={{ display: 'flex', gap: 6 }}>
              {(['base', 'jld', 'wol', 'ed'] as DcLabSet[]).map(k => (
                <button key={k} style={{ ...btn, flex: 1, minHeight: 30, padding: '0 6px', background: set === k ? '#2b2119' : '#f6eedb', color: set === k ? '#f6eedb' : '#2b2119' }}
                  onClick={() => { if (k !== set) { window.location.hash = SET_HASH[k]; window.location.reload() } }}>{SET_SHORT[k]}</button>
              ))}
            </div>
          )}
          <select value={id} onChange={e => load(e.target.value)} style={{ ...btn, width: '100%' }}>
            {SCENARIOS.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
          <div style={{ fontSize: 13, lineHeight: 1.35 }}>{sc.note}</div>
          {msg ? <div style={{ fontSize: 13, color: '#b30006', fontWeight: 700 }}>{msg}</div> : null}
          {sc.watching ? <div data-testid="watch-writes" style={{ fontSize: 13, fontWeight: 700 }}>Writes by the watcher: {wrote}</div> : null}
          {!guide && runRow}
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', fontSize: 13 }}>
            <span>Watch as</span>
            {LAB_SEATS.map(s => (
              <button key={s.id} style={{ ...btn, minHeight: 30, padding: '0 9px', background: me === s.id ? '#2b2119' : '#f6eedb', color: me === s.id ? '#f6eedb' : '#2b2119' }}
                onClick={() => setMe(s.id)}>{s.name}</button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 14, fontSize: 13 }}>
            <label><input type="checkbox" checked={reduced} onChange={e => setReduced(e.target.checked)} /> Reduced motion</label>
            <label><input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)} /> Others answer</label>
            <label><input type="checkbox" checked={pvDraft} onChange={e => setPvDraft(e.target.checked)} /> Passive draft</label>
          </div>
          <div style={{ fontSize: 12, opacity: 0.75 }}>Local only: nothing is saved. Run plays the steps; you can also play by hand. Hide the panel to see the whole screen.</div>
        </div>
      ) : (
        <button data-sfx-ignore="" onClick={() => setOpen(true)} aria-label="Open the motion lab"
          style={{ position: 'fixed', left: 0, top: '42%', zIndex: 95, writingMode: 'vertical-rl', padding: '12px 6px', borderRadius: '0 8px 8px 0',
            border: '2px solid #2b2119', borderLeft: 0, background: '#f4cd4b', color: '#2b2119', fontWeight: 800, fontSize: 12, letterSpacing: '.1em', cursor: 'pointer' }}>
          LAB
        </button>
      )}
    </div>
  )
}

/** /#/dc-lab?s=<situation> (or /#/dc-lab/wol?s=…) opens that situation; &shot starts with the panel hidden (for screenshots). */
export default function DcMotionLab() {
  const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
  const h = window.location.hash
  return <DcMotionLabView set={h.startsWith('#/ed-lab') ? 'ed' : h.startsWith('#/dc-lab/jld') ? 'jld' : h.startsWith('#/dc-lab/wol') ? 'wol' : 'base'}
    initial={q.get('s') ?? undefined} shot={q.has('shot')} />
}
