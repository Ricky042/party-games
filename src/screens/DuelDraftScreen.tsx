import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { Wonder } from '../types/duel'
import { NileDraft, WonderCardN } from '../components/duel/nile/Draft'
import { WonderReadPanel } from '../components/duel/Lift'
import { an } from '../components/lotr/motion'
import { WONDERS } from '../data/duelCards'
import { duelPatch, opponentOf, pickWonder, shortName } from '../utils/duelLogic'
import { DuelGameScreen } from './DuelGameScreen'
import { DuelMenu } from './DuelMenu'
import { DuelEndScreen, EndingCinema } from './DuelEndScreen'
import { picksBetween } from './duelMoments'
import { useDuelBot } from '../hooks/useDuelBot'
import { cue as playCue } from '../audio/useSound'
import { lobbySeen } from '../components/duel/useDuelSfx'
import type { DraftPick } from './duelMoments'

type GameHook = ReturnType<typeof useGame>
type Box = { x: number; y: number; w: number; h: number }

/** A Wonder's flight from the offer to its slot: as long as the game's own card flights, plus the rise it starts with. */
const FLIGHT_MS = 620

/** The draft, then the table. A phone that watched the draft stays on it after the last pick (both sets, until "On to
 *  Age I"); one that opens the room later goes straight to the table. */
export function DuelDraftThenTable({ game }: { game: GameHook }) {
  // a bot seat's draft picks, turns and choices are played from the host's phone
  useDuelBot(game)
  const [onDraft, setOnDraft] = useState(game.duelGameState?.phase === 'draft')
  // Begin Age I from the draft's end screen: the table opens with Age I's cinematic (a phone that opens the room later gets none)
  const [began, setBegan] = useState(false)
  // The ending (#409): a phone that watched the game stays on the table when its last move ends it, so the move plays out (the card's show, the
  // war track walking to the capital, the last pillar) before the ending's cinematic (stage 'cin'), which fades out over the end screen ('end');
  // a phone that opens a finished room goes straight to the end screen.
  const phase = game.duelGameState?.phase
  // sound: the game began while this phone was in the lobby (the host's own Start button has its sound already)
  const roomCode = game.duelGameState?.roomCode
  useEffect(() => {
    if (!roomCode || !lobbySeen.delete(roomCode)) return
    if (!game.duelAmHost) playCue('duel', 'startGame')
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [watching, setWatching] = useState(phase !== 'ended')
  const [stage, setStage] = useState<'play' | 'cin' | 'end' | 'done'>('play')
  if (phase !== 'ended' && phase !== 'lobby') { if (!watching) setWatching(true); if (stage !== 'play') setStage('play') }
  const toCinema = useCallback(() => setStage('cin'), [])
  const toEnd = useCallback(() => setStage(s => (s === 'cin' ? 'end' : s)), [])
  if (phase === 'ended') {
    const onTable = watching && (stage === 'play' || stage === 'cin')
    return (
      <>
        {onTable ? <DuelGameScreen game={game} onFinale={toCinema} /> : <DuelEndScreen game={game} noCinema={watching} />}
        {watching && (stage === 'cin' || stage === 'end') && <EndingCinema game={game} onLeave={toEnd} onDone={() => setStage('done')} />}
      </>
    )
  }
  return game.duelGameState?.phase === 'draft' || onDraft
    ? <DuelDraftScreen game={game} onDone={() => { setOnDraft(false); setBegan(true) }} />
    : <DuelGameScreen game={game} opening={began} />
}

/**
 * 7 Wonders Duel's Wonder draft (HANDOFF_SEVENWONDERS.md §4 D1–D4, §9 step 5). Four Wonders face up; round 1 goes
 * you, them twice, you, round 2 the other way round, and every Wonder is chosen, the last of a round too. Choosing two
 * selects both before the button takes them, in one write. The last pick of round 2 deals Age I.
 *
 * Each Wonder taken, by either player, flies from the offer to its slot, one at a time (`picksBetween` compares each
 * state with the one before, so a reload replays nothing). Until it lands the screen still draws the offer it left.
 */
export function DuelDraftScreen({ game, onDone }: { game: GameHook; onDone?: () => void }) {
  const { duelGameState: gs, myPlayerId, updateRoomPaths } = game
  const [picked, setPicked] = useState<string[]>([])
  const [menu, setMenu] = useState(false)
  const [busy, setBusy] = useState(false)
  // a Wonder read in full (the "i" on a plaque, or a taken one)
  const [reading, setReading] = useState<string | null>(null)
  // the Wonders still to fly, decided in the render that brings them (#213), so the screen they're measured on is the one before
  const [queue, setQueue] = useState<DraftPick[]>([])
  const [was, setWas] = useState(gs)
  if (gs !== was) {
    setWas(gs)
    const found = was && gs ? picksBetween(was, gs) : []
    if (found.length) setQueue(q => [...q, ...found])
  }
  const [flight, setFlight] = useState<{ id: string; from: Box; to: Box } | null>(null)
  const [landed, setLanded] = useState<string | undefined>()
  const root = useRef<HTMLDivElement>(null)
  const flyer = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const tops = useRef(new Map<string, number>())

  const head = queue[0]
  const themId = gs ? opponentOf(gs, myPlayerId) : ''
  const flyingIds = queue.map(q => q.id)
  const has = (pid: string) => (gs?.players[pid]?.wonders ?? []).filter(w => !flyingIds.includes(w.wonderId))
  const land = (id: string) => { setQueue(q => q.slice(1)); setFlight(null); setLanded(id); playCue('duel', 'draftPick') }

  // the next Wonder in the queue: from its place in the offer to the first empty slot on its owner's side
  const headId = head?.id
  useLayoutEffect(() => {
    if (!head) return
    const scene = root.current?.parentElement
    const base = scene?.getBoundingClientRect()
    const from = scene?.querySelector(`[data-offer="${head.id}"]`)?.getBoundingClientRect()
    const to = scene?.querySelector(`[data-wslot="${head.by === myPlayerId ? 'you' : 'them'}-${has(head.by).length}"]`)?.getBoundingClientRect()
    if (!base || !from || !to) { land(head.id); return }
    const box = (b: DOMRect): Box => ({ x: b.x - base.x, y: b.y - base.y, w: b.width, h: b.height })
    setFlight({ id: head.id, from: box(from), to: box(to) })
  }, [headId]) // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    if (!flight) return
    const { from, to, id } = flight
    const s = to.w / from.w
    const away = `translate(${to.x + to.w / 2 - from.x - from.w / 2}px,${to.y + to.h / 2 - from.y - from.h / 2}px) scale(${s})`
    // it rises a little where it stood, as a lifted card does, travels, and hands over to the slot as it arrives
    const a = an(flyer.current, [
      { transform: 'none', opacity: 1 },
      { transform: 'translateY(-4px) scale(1.03)', opacity: 1, offset: 0.2 },
      { transform: away, opacity: 1, offset: 0.85 },
      { transform: away, opacity: 0 },
    ], FLIGHT_MS, 0, 'cubic-bezier(.65,0,.35,1)')
    if (!a) { land(id); return }
    let live = true
    a.finished.then(() => { if (live) land(id) }).catch(() => null)
    return () => { live = false; a.cancel() }
  }, [flight])

  // what's left in the offer closes up when a Wonder has gone (pg-7w-reflow's 360 ms)
  const offerIds = (head ? head.offer : gs?.draft?.offer ?? []).join()
  useLayoutEffect(() => {
    const was = tops.current
    const now = new Map<string, number>()
    list.current?.querySelectorAll<HTMLElement>('[data-offer]').forEach(el => {
      const id = el.dataset.offer!
      now.set(id, el.offsetTop)
      const old = was.get(id)
      if (old !== undefined && old !== el.offsetTop) an(el, [{ transform: `translateY(${old - el.offsetTop}px)` }, { transform: 'none' }], 360, 0, 'cubic-bezier(.3,.7,.2,1)')
    })
    tops.current = now
  }, [offerIds])

  if (!gs) return null
  const d = head ? { round: head.round, offer: head.offer, picker: head.by, picksLeft: head.picksLeft } : gs.draft
  const done = !d
  const them = gs.players[themId]
  const me = gs.players[myPlayerId]
  const theirName = them ? shortName(them.name) : 'They'
  const wondersOf = (ids: { wonderId: string }[]) => ids.map(w => WONDERS[w.wonderId]).filter(Boolean) as Wonder[]
  const yourPick = d?.picker === myPlayerId
  const offer = d?.offer ?? []
  const round = d?.round ?? 2
  const pick = (round - 1) * 4 + (4 - offer.length)
  const choosing = head ? (head.by === myPlayerId ? flyingIds.filter(id => offer.includes(id)) : []) : picked.filter(id => offer.includes(id))

  function toggle(id: string) {
    playCue('duel', picked.includes(id) ? 'unselect' : 'select')
    setPicked(prev => prev.includes(id) ? prev.filter(x => x !== id)
      : d?.picksLeft === 2 ? [...prev.filter(x => offer.includes(x)), id].slice(-2) : [id])
  }

  async function take() {
    if (!gs || busy || head) return
    let next = gs
    for (const id of choosing) {
      const after = pickWonder(next, myPlayerId, id, Math.random)
      if (!after) return
      next = after
    }
    setBusy(true)
    try { await updateRoomPaths(duelPatch(gs, next)); setPicked([]) } finally { setBusy(false) }
  }

  return (
    <>
      <NileDraft
        round={round} pick={pick} offer={offer.map(id => WONDERS[id]).filter(Boolean)} picked={choosing}
        yours={wondersOf(has(myPlayerId))} theirs={wondersOf(has(themId))} theirName={theirName}
        yourPick={yourPick} picks={d?.picksLeft ?? 1} code={gs.roomCode}
        flying={flight?.id} landed={landed} listRef={list}
        heading={head ? (head.by === myPlayerId ? 'You take one' : `${theirName} takes one`) : undefined}
        onGo={done ? onDone : undefined}
        onPick={toggle} onTake={take} onMenu={() => setMenu(true)} onRead={setReading} theirAway={them?.connected === false}
      >
        <div ref={root} aria-hidden style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0 }} />
        {flight && WONDERS[flight.id] && (
          <div ref={flyer} aria-hidden style={{ position: 'absolute', left: flight.from.x, top: flight.from.y, width: flight.from.w, height: flight.from.h, zIndex: 30, pointerEvents: 'none' }}>
            <WonderCardN wonder={WONDERS[flight.id]} className="fillcell" />
          </div>
        )}
        {reading && WONDERS[reading] && <WonderReadPanel wonder={WONDERS[reading]} theirName={theirName}
          owner={me?.wonders.some(w => w.wonderId === reading) ? 'Yours' : them?.wonders.some(w => w.wonderId === reading) ? `${theirName}’s` : undefined}
          onClose={() => setReading(null)} />}
      </NileDraft>
      <DuelMenu game={game} open={menu} setOpen={setMenu} />
    </>
  )
}
