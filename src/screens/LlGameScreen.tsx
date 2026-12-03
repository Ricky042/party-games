// Last Light's run, after the lobby: the muster, the fights (everyone plays at once; the host's phone reveals each
// round), the Reaction, the Respite, and the run's end. Moves are the pure ones in utils/lastLight/llLogic.ts, written
// through game.llMove; the host's phone (or solo test mode) takes each shared step through llHostStep.
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import type { LlState } from '../types/lastLight'
import { ConfirmRoomExit } from '../components/shared'
import { setWolView } from '../components/dc/view'
import { CardFace } from '../components/dc/CardFace'
import { faceOf } from '../components/dc/view'
import { dcCard } from '../data/dcCards'
import { llFoe, llFoeOrNull } from '../data/llFoes'
import { wlInfo } from '../data/dcWolCards'
import {
  batteryShown, callCost, claimed, hasReactChoice, LL_CHARGE_COST, LL_OVERCHARGE, llAnswer, llBuy, llBuyThin, llCall, llCharge, llEndRound,
  llHostStep, llOvercharge, llPickReward, llPlay, llPlayAgain, llPour, llReact, llRespiteDone, llReroll, llThin, llUndoEnd, llUndying, llUse,
  llWeapon, pickCommander,
} from '../utils/lastLight/llLogic'
import { playsLeft, seated } from '../utils/lastLight/bonds'
import { canUndying, cardOf, isDark, isWeakness } from '../utils/lastLight/ops'
import { viewH } from '../design/simulate'
import { ClimbStrip } from '../components/lastLight/ClimbStrip'
import { FoeStage } from '../components/lastLight/FoeStage'
import { TeamRow } from '../components/lastLight/TeamRow'
import { LineUpRow } from '../components/lastLight/LineUpRow'
import { YouArea } from '../components/lastLight/Hand'
import { AskSheet, ReactSheet } from '../components/lastLight/AskSheet'
import { Reveal } from '../components/lastLight/Reveal'
import { Respite } from '../components/lastLight/Respite'
import { RunEnd } from '../components/lastLight/RunEnd'
import { Muster } from '../components/lastLight/Muster'
import { Btn, CardSheet, Sheet } from '../components/lastLight/Sheet'
import { corpsName, corpsOfId, F, LL, SKY, safeBottom, safeTop } from '../components/lastLight/llLook'
import '../components/lastLight/ll.css'

type GameHook = ReturnType<typeof useGame>
type Pile = 'deck' | 'discard' | 'crypt' | 'inPlay'
const revealKey = (st: LlState) => (st.reveal ? `${st.reveal.foe}:${st.reveal.round}:${st.at}` : '')

/** The host's phone (or solo test mode) takes every shared step: begin the run, reveal the round, land the Reaction,
 *  start the next fight. Reads the room through a ref; one step at a time. A player this phone has seen disconnected
 *  for AWAY_GRACE is stood in for (llHostStep's `away`), so a dropped phone never stalls the run. When this phone is the
 *  table's and itself sleeps, nothing moves until it wakes (a known gap: the host runs the clocks). */
const AWAY_GRACE = 20_000
function useHostSteps(game: GameHook, on: boolean) {
  const st = game.lastLightGameState
  const ref = useRef(st)
  ref.current = st
  const busy = useRef(false)
  // pid → when this phone first saw them disconnected (never in Firebase)
  const goneSince = useRef(new Map<string, number>())
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!on || !st) return
    const gone = goneSince.current
    const now = Date.now()
    for (const p of Object.values(st.players)) {
      if (p.connected === false && p.id !== game.myPlayerId) { if (!gone.has(p.id)) gone.set(p.id, now) } else gone.delete(p.id)
    }
    const pending = [...gone.values()].map(t => t + AWAY_GRACE - now).filter(ms => ms > 0)
    if (!pending.length) return
    const t = setTimeout(() => setTick(n => n + 1), Math.min(...pending) + 50)
    return () => clearTimeout(t)
  }, [st, on, tick, game.myPlayerId])
  useEffect(() => {
    const away = () => [...goneSince.current].filter(([, t]) => Date.now() - t >= AWAY_GRACE).map(([id]) => id)
    if (!on || !st || busy.current || !llHostStep(st, away())) return
    busy.current = true
    let fired = false
    const t = setTimeout(() => {
      fired = true
      const now = ref.current
      if (!now || !llHostStep(now, away())) { busy.current = false; return }
      game.llMove(s => llHostStep(s, away())).catch(() => {}).finally(() => { busy.current = false })
    }, 450)
    return () => { if (!fired) { clearTimeout(t); busy.current = false } }
  }, [st, on, tick, game])
}

export function LlGameScreen({ game }: { game: GameHook }) {
  setWolView(true)
  const st = game.lastLightGameState
  const meId = game.myPlayerId
  const amHost = !!game.lastLightAmHost
  useHostSteps(game, amHost || game.isSoloMode)
  const [read, setRead] = useState<{ inst: string; from: 'hand' | 'discard' | 'lineUp' | 'other' } | null>(null)
  const [pile, setPile] = useState<Pile | null>(null)
  const [cmdOpen, setCmdOpen] = useState(false)
  const [menu, setMenu] = useState(false)
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [seen, setSeen] = useState(() => (st && st.phase === 'play' ? revealKey(st) : ''))
  useEffect(() => () => setWolView(false), [])
  if (!st) return null
  const me = st.players[meId]
  if (!me) return null
  const move = (f: (s: LlState) => LlState | null) => { void game.llMove(f) }
  const H = viewH()
  const stageH = Math.round(Math.max(196, Math.min(330, H * 0.36 - 18)))
  const leaveLabel = amHost ? 'Close the room' : 'Leave'
  const env = { dark: st.dark }

  const showReveal = !!st.reveal && revealKey(st) !== seen && st.phase !== 'muster'
  const shell = (children: ReactNode, foot?: ReactNode) => (
    <div className="ll-root" style={{ ...SKY, height: 'var(--pg-app-h, 100dvh)', display: 'flex', flexDirection: 'column' }}>
      <div className="ll-stars" aria-hidden />
      {children}
      {foot}
      {sheets()}
    </div>
  )

  // ── the card read in full, with what can be done with it ──
  function readActions(inst: string, from: string): { actions?: ReactNode; note?: ReactNode } {
    const s = st!
    const close = () => setRead(null)
    const playing = s.phase === 'play' && !me.done && !me.ask
    if (llFoeOrNull(inst)) {
      const f = llFoe(inst)
      return { note: <>{f.clock} rounds. Every round: {f.reactionText}{f.passiveText ? <><br />{f.passiveText}</> : null}{f.faText ? <><br />When he arrives: {f.faText}</> : null}</> }
    }
    if (from === 'hand' && playing) {
      if (isWeakness(inst)) return { note: 'A Weakness does nothing; it only takes up room. Thin it away in a Respite.' }
      const dark = isDark(env, inst)
      const capped = playsLeft(s) <= 0
      return {
        note: [dark ? `${corpsName(corpsOfId(inst)!)} is dark this round: its Power still counts, its keywords don’t.` : '', capped ? 'Krona’s Shared Clock: no more cards this round.' : '', cardOf(inst).defense ? 'A Defense: keep it in hand to stop a Reaction, or play it for its effect.' : ''].filter(Boolean).join(' ') || undefined,
        actions: <Btn lit disabled={capped} style={{ flex: 1 }} onPress={() => { close(); move(x => llPlay(x, meId, inst)) }}>Play {cardOf(inst).name}</Btn>,
      }
    }
    if (from === 'discard' && playing && canUndying(me, env, inst)) {
      return { note: 'Undying: you may play one card from your discard pile each round.', actions: <Btn lit style={{ flex: 1 }} onPress={() => { close(); setPile(null); move(x => llUndying(x, meId, inst)) }}>Play it from your pile</Btn> }
    }
    if (from === 'lineUp') {
      const cost = cardOf(inst).cost
      const by = claimed(s).get(inst)
      if (by) return { note: `${s.players[by]?.name ?? 'Someone'} has claimed it this round.` }
      if (s.phase !== 'play') return {}
      return {
        note: me.power >= cost ? 'It goes into your discard pile at the reveal. If someone else claimed it first, your Power goes to the Battery.' : `You need ${cost - me.power} more Power.`,
        actions: <Btn lit disabled={!playing || me.power < cost} style={{ flex: 1 }} onPress={() => { close(); move(x => llBuy(x, meId, inst, Date.now())) }}>Buy for {cost} Power</Btn>,
      }
    }
    return {}
  }

  function sheets() {
    const s = st!
    const out: ReactNode[] = []
    if (read) {
      const { actions, note } = readActions(read.inst, read.from)
      out.push(<CardSheet key="read" inst={read.inst} note={note} actions={actions} onClose={() => setRead(null)} />)
    }
    if (pile) {
      const cards = pile === 'deck' ? [...me.deck].sort() : me[pile]
      const title = { deck: 'Your deck', discard: 'Your discard pile', crypt: 'Your Crypt', inPlay: 'Played this round' }[pile]
      const sub = { deck: 'In no order: the order stays hidden.', discard: 'A card with Undying can be played from here, once a round.', crypt: 'Destroyed cards. Tithe counts their costs.', inPlay: 'Into your discard pile at the end of the round.' }[pile]
      out.push(
        <Sheet key="pile" title={`${title} · ${cards.length}`} sub={sub} onClose={() => setPile(null)}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            {cards.map(c => (
              <div key={c} style={{ position: 'relative' }}>
                <CardFace card={faceOf(c)} variant="mini" onPress={() => setRead({ inst: c, from: pile === 'discard' ? 'discard' : 'other' })} />
                {pile === 'discard' && s.phase === 'play' && canUndying(me, env, c) && (
                  <span style={{ position: 'absolute', left: 0, right: 0, bottom: -6, textAlign: 'center', fontFamily: F.num, fontWeight: 700, fontSize: 10, color: '#1a1029' }}>
                    <span style={{ padding: '1px 6px', borderRadius: 6, background: '#b7a8ff' }}>Play</span>
                  </span>
                )}
              </div>
            ))}
            {cards.length === 0 && <div style={{ padding: 20, color: LL.dim }}>Nothing here.</div>}
          </div>
        </Sheet>,
      )
    }
    if (cmdOpen && me.commander) {
      const cost = callCost(me)
      const use = wlInfo(me.commander)?.use
      const playing = s.phase === 'play' && !me.done && !me.ask
      out.push(
        <CardSheet key="cmd" inst={me.commander} onClose={() => setCmdOpen(false)}
          note={me.cmdCalled ? (use ? (me.mem.use ? 'Used this round.' : 'Once a round.') : 'In play for the rest of the run.') : `Call it into play for ${cost} Power; it stays for the whole run.`}
          actions={!me.cmdCalled
            ? <Btn lit disabled={!playing || me.power < cost} style={{ flex: 1 }} onPress={() => { setCmdOpen(false); move(x => llCall(x, meId)) }}>Call for {cost} Power</Btn>
            : use ? <Btn lit disabled={!playing || !!me.mem.use} style={{ flex: 1 }} onPress={() => { setCmdOpen(false); move(x => llUse(x, meId)) }}>{use.label?.split(': ')[1] ?? 'Use it'}</Btn> : undefined} />,
      )
    }
    if (menu) {
      const foe = s.fight ? llFoe(s.fight.foe) : null
      const canOver = s.phase === 'play' && !!s.fight && !s.fight.overcharged && !me.done
      out.push(
        <Sheet key="menu" title="The run" onClose={() => setMenu(false)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {foe?.passive === 'raid' && s.phase === 'play' && (
              <Btn lit disabled={me.done || me.power < 1} onPress={() => { setMenu(false); move(x => llPour(x, meId, x.players[meId].power)) }}>Pour all {me.power} Power into him</Btn>
            )}
            {s.phase === 'play' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <Btn lit={me.overcharge} disabled={!canOver || (!me.overcharge && batteryShown(s) < LL_OVERCHARGE)} onPress={() => move(x => llOvercharge(x, meId, !me.overcharge))}>
                  {me.overcharge ? '✓ Overcharge asked' : `Overcharge · ${LL_OVERCHARGE} Charge`}
                </Btn>
                <span style={{ fontSize: 13, color: LL.dim, lineHeight: 1.35 }}>{s.fight?.overcharged ? 'Used this fight.' : 'One more round on his clock, once a fight. Paid at the reveal.'}</span>
              </div>
            )}
            <div style={{ fontSize: 13, color: LL.dim, lineHeight: 1.45, maxHeight: 160, overflowY: 'auto' }}>
              {[...s.log].reverse().slice(0, 12).map((l, i) => <div key={i}>{l.t}</div>)}
            </div>
            <Btn danger onPress={() => { setMenu(false); setConfirming(amHost ? 'close' : 'leave') }}>{leaveLabel}</Btn>
          </div>
        </Sheet>,
      )
    }
    // the reveal over everything; then a choice the player owes
    if (showReveal) out.push(<Reveal key="reveal" st={s} onDone={() => setSeen(revealKey(s))} />)
    else if (me.ask && (s.phase === 'play' || s.phase === 'react')) out.push(<AskSheet key={'ask' + me.ask.src + me.ask.kind + me.ask.cards.join()} ask={me.ask} onAnswer={picks => move(x => llAnswer(x, meId, picks))} />)
    else if (s.phase === 'react' && !me.react && hasReactChoice(s, me)) out.push(<ReactSheet key="react" st={s} me={me} onReact={r => move(x => llReact(x, meId, r))} />)
    if (confirming) {
      out.push(<ConfirmRoomExit key="exit" kind={confirming} onCancel={() => setConfirming(null)}
        onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? game.closeRoom() : game.leaveGame()) }} />)
    }
    return out
  }

  const page = (children: ReactNode, foot?: ReactNode) => shell(
    <>
      <div style={{ position: 'relative', flex: 'none', paddingTop: safeTop }}><ClimbStrip st={st} onRead={id => setRead({ inst: id, from: 'other' })} /></div>
      <div className="ll-scroll" style={{ position: 'relative', flex: 1, minHeight: 0, padding: '8px 16px 0' }}>{children}</div>
    </>,
    foot && <div style={{ position: 'relative', flex: 'none', display: 'flex', gap: 10, padding: `10px 16px calc(${safeBottom} + 10px)` }}>{foot}</div>,
  )

  // ── the muster ──
  if (st.phase === 'muster') {
    return page(<Muster st={st} me={me} onPick={id => move(x => pickCommander(x, meId, id))} onRead={id => setRead({ inst: id, from: 'other' })} />,
      <div style={{ flex: 1, textAlign: 'center', fontSize: 14, color: LL.dim, lineHeight: '48px' }}>
        {me.commander ? `Waiting for ${seated(st).filter(p => !p.commander).map(p => p.name).join(', ') || 'the run to begin'}` : 'Pick one to begin'}
      </div>)
  }

  // ── the run's end ──
  if (st.phase === 'won' || st.phase === 'lost') {
    if (showReveal) return shell(null)
    return page(<RunEnd st={st} canAgain={amHost || game.isSoloMode} onAgain={() => move(llPlayAgain)} onLeave={() => setConfirming(amHost ? 'close' : 'leave')} leaveLabel={leaveLabel} />)
  }

  // ── the Respite ──
  if (st.phase === 'respite') {
    const ps = seated(st)
    const waiting = ps.filter(p => !p.respiteDone).length
    return page(
      <>
        <h1 style={{ margin: '4px 0 14px', fontFamily: F.disp, fontWeight: 700, fontSize: 28 }}>Respite</h1>
        <Respite st={st} me={me} act={{
          weapon: on => move(x => llWeapon(x, meId, on)),
          pick: c => move(x => llPickReward(x, meId, c)),
          reroll: () => move(x => llReroll(x, meId)),
          thin: c => move(x => llThin(x, meId, c)),
          buyThin: () => move(x => llBuyThin(x, meId)),
          ready: on => move(x => llRespiteDone(x, meId, on)),
          read: c => setRead({ inst: c, from: 'other' }),
        }} />
      </>,
      me.respiteDone
        ? <><Btn onPress={() => move(x => llRespiteDone(x, meId, false))} style={{ flex: 'none' }}>Not yet</Btn>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, color: LL.dim }}>{waiting ? `Waiting for ${waiting} more` : 'On to the next fight'}</div></>
        : <Btn lit style={{ flex: 1, minHeight: 52 }} onPress={() => move(x => llRespiteDone(x, meId, true))}>Ready for {st.ascent[st.at + 1] ? dcCard(st.ascent[st.at + 1].foe).name : 'the next fight'}</Btn>,
    )
  }

  // ── a fight (play, react) ──
  const playing = st.phase === 'play' && !me.done && !me.ask
  const others = seated(st).filter(p => p.id !== meId && !p.done).length
  const actionBar = st.phase === 'react'
    ? <div style={{ flex: 1, textAlign: 'center', fontSize: 14, color: LL.dim, lineHeight: '48px' }}>{me.react ? 'Waiting for the others to answer the Reaction' : 'The Reaction is coming'}</div>
    : me.done
      ? <>{others > 0 && <Btn onPress={() => move(x => llUndoEnd(x, meId))} style={{ flex: 'none' }}>Undo</Btn>}
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, color: LL.dim, textAlign: 'center' }}>{others ? `Waiting for ${others} more` : 'Revealing…'}</div></>
      : <>
          <Btn onPress={() => setMenu(true)} label="The run: Overcharge, the log, leave" style={{ flex: 'none', width: 48, padding: 0, fontSize: 20 }}>⋯</Btn>
          <Btn disabled={!playing || me.power < LL_CHARGE_COST} onPress={() => move(x => llCharge(x, meId))} style={{ flex: 1, padding: '0 8px' }}>
            Charge <span style={{ fontWeight: 500, fontSize: 12, opacity: .8 }}>{LL_CHARGE_COST} Power → 1</span>
          </Btn>
          <Btn lit disabled={!playing} onPress={() => move(x => llEndRound(x, meId))} style={{ flex: 1 }}>End round</Btn>
        </>
  return shell(
    <>
      <div style={{ position: 'relative', flex: 'none', paddingTop: safeTop }}><ClimbStrip st={st} onRead={id => setRead({ inst: id, from: 'other' })} /></div>
      <FoeStage st={st} height={stageH} onReadFoe={id => setRead({ inst: id, from: 'other' })} />
      <div style={{ position: 'relative' }}><TeamRow st={st} me={meId} /></div>
      <div style={{ position: 'relative', paddingTop: 2 }}><LineUpRow st={st} onRead={inst => setRead({ inst, from: 'lineUp' })} /></div>
      <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex' }}>
        <YouArea st={st} me={me} onRead={inst => setRead({ inst, from: 'hand' })} onPile={setPile} onCommander={() => setCmdOpen(true)} />
      </div>
    </>,
    <div style={{ position: 'relative', flex: 'none', height: `calc(56px + ${safeBottom})`, display: 'flex', alignItems: 'flex-start', gap: 8, padding: '4px 10px 0' }}>{actionBar}</div>,
  )
}
