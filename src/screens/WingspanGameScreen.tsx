// Wingspan Pocket, the table: your Party, the Tall Grass, the goals, your Bag and the dock where the turn is taken
// (three Nest actions, then the Moves). Every rule is in src/utils/wingspan/; this screen works out what is tappable
// and sends each move through game.wingspanMove. The host's phone answers for players who are away.
import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { WingspanState } from '../types/wingspan'
import { ConfirmRoomExit } from '../components/shared'
import { greensFor } from '../utils/wingspan/wingspanLogic'
import {
  activatePower, anyoneStarting, chooseCopiedGreen, chooseStartingPokemon, currentPowerAt, discardMatchingFood, drawCards, drawPicks,
  eggTargets, endTurn, layEggs, passAction, playPokemon, resolveChoice, skipPower, skipTurn,
} from '../utils/wingspan/wingspanLogic'
import { scoreWingspanPlayer } from '../utils/wingspan/wingspanScore'
import { stepsText } from '../utils/wingspan/powers'
import { pokemonName } from '../utils/wingspan/cards'
import { canAfford } from '../utils/wingspan/cost'
import { autoAnswer, cardPowerText, copyableGreens, logLine, pendingPrompt, whyDisabled } from '../utils/wingspan/wingspanView'
import type { WingspanAction } from '../utils/wingspan/wingspanView'
import { PokeCard } from '../components/wingspan/PokeCard'
import { WS, WS_FONT, R, dz } from '../components/wingspan/theme'
import { getLook } from '../components/wingspan/looks'
import { BagTray, GoalChips, PartyRow, SeatBar, TallGrass } from '../components/wingspan/TableParts'
import { CardSheet, CopySheet, DiscardSheet, MenuSheet, PartySheet, PaySheet } from '../components/wingspan/Sheets'
import { Btn, Cap, Hit, Tag, WsScreen, useBox } from '../components/wingspan/ui'

type GameHook = ReturnType<typeof useGame>
type Mode = null | 'play' | 'draw' | 'eggs'
type SheetState =
  | { kind: 'card'; id: string; side: 'pokemon' | 'item'; eggs?: number; xp?: number; action?: { label: string; onClick: () => void } }
  | { kind: 'pay'; index: number }
  | { kind: 'party'; id: string; pick?: boolean }
  | { kind: 'menu' } | { kind: 'discard' } | { kind: 'copy' }

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

export function WingspanGameScreen({ game }: { game: GameHook }) {
  const st = game.wingspanGameState
  const meId = game.myPlayerId
  const { w, vh } = useBox()
  const latest = useRef<WingspanState | null>(st)
  latest.current = st
  const [mode, setMode] = useState<Mode>(null)
  const [eggSel, setEggSel] = useState<number[]>([])
  const [flash, setFlash] = useState<string | null>(null)
  const [sheet, setSheet] = useState<SheetState | null>(null)
  const [startSel, setStartSel] = useState<string[]>([])
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const firedFor = useRef('')
  const [bagEl, setBagEl] = useState<HTMLDivElement | null>(null)
  const [bagH, setBagH] = useState(0)
  useEffect(() => {
    if (!bagEl) return
    const ro = new ResizeObserver(() => setBagH(bagEl.clientHeight))
    ro.observe(bagEl)
    setBagH(bagEl.clientHeight)
    return () => ro.disconnect()
  }, [bagEl])
  const [fresh, setFresh] = useState<number | null>(null)   // the Bag place of a card just taken

  const me = st?.players[meId]
  const t = st?.turn
  const live = !!st && st.phase === 'playing' && !!t
  const myTurn = live && t!.player === meId
  const hostRuns = game.wingspanAmHost || game.isSoloMode

  useEffect(() => { if (!myTurn) { setMode(null); setEggSel([]) } }, [myTurn])
  const bagLen = st?.players[meId]?.bag.length ?? 0
  const prevBag = useRef(bagLen)
  useEffect(() => {
    if (bagLen > prevBag.current) {
      setFresh(bagLen - 1)
      const id = window.setTimeout(() => setFresh(null), 2600)
      prevBag.current = bagLen
      return () => window.clearTimeout(id)
    }
    prevBag.current = bagLen
  }, [bagLen])
  useEffect(() => {
    if (!flash) return
    const id = window.setTimeout(() => setFlash(null), 3600)
    return () => window.clearTimeout(id)
  }, [flash])

  // The host's phone answers for a player who is away: their pending question, or their two starting Pokémon.
  const pending = t?.pending
  const awayKey = !st || !hostRuns ? '' : pending && st.players[pending.who]?.connected === false
    ? `ask-${pending.who}-${st.log.length}-${t!.marker}`
    : anyoneStarting(st) ? `start-${st.seatOrder.map(id => (st.players[id]?.connected === false ? st.players[id]?.starting?.length ?? 0 : 0)).join('')}` : ''
  useEffect(() => {
    if (!awayKey) return
    const id = window.setTimeout(() => {
      const now = latest.current
      if (!now || firedFor.current === awayKey) return
      if (now.turn?.pending && now.players[now.turn.pending.who]?.connected === false) {
        const who = now.turn.pending.who
        const a = autoAnswer(now)
        if (a) { firedFor.current = awayKey; void game.wingspanMove(s => resolveChoice(s, who, a)) }
        return
      }
      const away = now.seatOrder.find(pid => now.players[pid]?.connected === false && (now.players[pid]?.starting?.length ?? 0) > 0)
      if (away) { firedFor.current = awayKey; void game.wingspanMove(s => chooseStartingPokemon(s, away, s.players[away].starting!.slice(0, 2))) }
    }, 4000)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [awayKey])

  if (!st || !me) return null

  const act = (fn: (s: WingspanState) => WingspanState | null, after?: () => void) => {
    game.wingspanMove(fn).then(ok => { if (ok) after?.(); else setFlash('That move isn’t allowed right now.') })
      .catch(() => setFlash('That didn’t save. Check your connection and try again.'))
  }
  const no = (a: WingspanAction) => whyDisabled(st, meId, a)

  const pad = w < 400 ? 8 : 10
  const inner = w - pad * 2
  const gapP = 3
  const colW = Math.floor((inner - 6 * gapP) / 7)
  const bigGrass = vh >= 780
  const grassW = bigGrass ? Math.floor((inner - 18) / 4) - 6 : Math.floor((inner - 6) / 4)
  const g = vh < 700 ? 5 : 8
  // the middle grows with the phone: a tall phone stacks the Tall Grass items under larger Pokémon and gets bigger Bag cards
  const big = vh >= 780
  const grassH = big ? grassW * 1.42 + 44 + 34 : 96
  const fixedH = 58 + 34 + 150 + g * 7 + (colW * 1.42 + 32) + grassH + (st.settings.goals ? 42 : 0) + 28
  // the Bag takes whatever room is left: its box is measured, so the cards grow until the dock
  const bagW = clamp(Math.floor(((bagH || vh - fixedH - 64) - 44) / 1.42), 56, 210)
  const score = scoreWingspanPlayer(st, me)
  const turnName = t ? st.players[t.player]?.name ?? 'Someone' : ''

  // ── what the engine is asking me ──
  const prompt = pendingPrompt(st, meId)
  const answering = !!prompt && prompt.who === meId
  const ans = answering ? prompt!.answers.filter(a => a.kind !== 'skip') : []
  const task = t?.pending
  const faceSet = new Set(ans.flatMap(a => (a.kind === 'faceUp' ? [a.slot] : [])))
  const deckSet = new Set(ans.flatMap(a => (a.kind === 'deck' ? [a.deck] : [])))
  const bagSet = new Set(ans.flatMap(a => (a.kind === 'bag' ? [a.index] : [])))
  const eggSet = new Set(ans.flatMap(a => (a.kind === 'egg' ? [a.target] : [])))
  const partySet = new Set(ans.flatMap(a => (a.kind === 'party' ? [a.index] : [])))
  const discardChoices = ans.flatMap(a => (a.kind === 'discard' ? [a.index] : []))
  const optionAns = ans.flatMap(a => (a.kind === 'option' ? [a.index] : []))
  const copyRight = answering && task?.t === 'copyRight'

  // ── my Nest action ──
  const actionStep = myTurn && t!.step === 'action' && !answering
  const drawingNow = actionStep && (t!.action === 'draw' ? (t!.drawsLeft ?? 0) > 0 : mode === 'draw')
  const playMode = actionStep && !t!.action && mode === 'play'
  const eggMode = actionStep && !t!.action && mode === 'eggs'
  const picks = drawPicks(st)
  const pickFace = new Set(picks.flatMap(p => (p.kind === 'faceUp' ? [p.slot] : [])))
  const pickDeck = new Set(picks.flatMap(p => (p.kind === 'deck' ? [p.deck] : [])))
  const room = eggTargets(me)
  const greens = greensFor(st, meId)
  const catchable = (i: number) => me.bag[i]?.side === 'bird' && canAfford(me, i, greens) && me.party.length < 6

  const hotFace = (s: number) => faceSet.has(s) || (drawingNow && pickFace.has(s))
  const hotDeck = (d: number) => deckSet.has(d) || (drawingNow && pickDeck.has(d))
  const hotBag = (i: number) => bagSet.has(i) || (playMode && catchable(i))
  const hotParty = (p: number) => (answering && (eggSet.has(p) || (p >= 0 && partySet.has(p) && !copyRight)))
    || (eggMode && room.includes(p) && (eggSel.includes(p) || eggSel.length < 3))
  const anyHotFace = faceSet.size > 0 || drawingNow
  const anyHotDeck = deckSet.size > 0 || drawingNow
  const anyHotBag = bagSet.size > 0 || playMode
  const anyHotParty = (answering && (eggSet.size > 0 || (partySet.size > 0 && !copyRight))) || eggMode

  const answer = (a: Parameters<typeof resolveChoice>[2]) => act(s => resolveChoice(s, meId, a))
  const toggleEgg = (p: number) => setEggSel(sel => (sel.includes(p) ? sel.filter(x => x !== p) : sel.length < 3 ? [...sel, p] : sel))

  const tapParty = (p: number) => {
    if (answering && eggSet.has(p)) return answer({ kind: 'egg', target: p })
    if (answering && partySet.has(p) && !copyRight) return answer({ kind: 'party', index: p })
    if (eggMode && room.includes(p)) return toggleEgg(p)
    if (p >= 0) setSheet({ kind: 'card', id: me.party[p].card, side: 'pokemon', eggs: me.party[p].eggs, xp: me.party[p].xp.length })
  }
  const tapFace = (s: number) => {
    if (answering && faceSet.has(s)) return answer({ kind: 'faceUp', slot: s })
    if (drawingNow && pickFace.has(s)) return act(x => drawCards(x, meId, { kind: 'faceUp', slot: s }), () => setMode('draw'))
    setSheet({ kind: 'card', id: st.faceUp[s], side: 'pokemon' })
  }
  const tapDeck = (d: number) => {
    const top = st.decks[(['d0', 'd1', 'd2', 'd3'] as const)[d]][0]
    if (answering && deckSet.has(d)) return answer({ kind: 'deck', deck: d })
    if (drawingNow && pickDeck.has(d)) return act(x => drawCards(x, meId, { kind: 'deck', deck: d }), () => setMode('draw'))
    if (top) setSheet({ kind: 'card', id: top, side: 'item' })
  }
  const tapBag = (i: number) => {
    const c = me.bag[i]
    if (answering && bagSet.has(i)) return answer({ kind: 'bag', index: i })
    if (playMode && catchable(i)) return setSheet({ kind: 'pay', index: i })
    setSheet({ kind: 'card', id: c.card, side: c.side === 'bird' ? 'pokemon' : 'item',
      action: actionStep && !t!.action && catchable(i) ? { label: 'Catch this Pokémon', onClick: () => setSheet({ kind: 'pay', index: i }) } : undefined })
  }

  // ── the coach line: one sentence on what to do next ──
  const pendingWho = task ? st.players[task.who]?.name ?? 'Someone' : ''
  let coach: string
  if (me.starting?.length) coach = 'Pick two of your six cards to be your starting Pokémon. The other four become items in your Bag.'
  else if (anyoneStarting(st)) coach = 'Waiting for everyone to pick their starting Pokémon.'
  else if (answering) coach = prompt!.text
  else if (task) coach = `Waiting for ${pendingWho} to answer.`
  else if (!myTurn) coach = `${turnName} is ${t!.step === 'action' ? 'choosing an action' : 'using their Moves'}. Watch, or tap a player at the top to look at their Party.`
  else if (t!.step === 'action') {
    coach = playMode ? 'Tap a glowing Pokémon in your Bag to catch it.'
      : drawingNow ? `Take ${t!.action === 'draw' ? 'one more card' : 'two cards'}: tap a Pokémon in the Tall Grass or an item deck.`
        : eggMode ? `Tap up to 3 cards with room, then lay the eggs. Chosen: ${eggSel.length}.`
          : 'Your turn: catch a Pokémon, draw 2 cards, or lay 3 eggs.'
  } else coach = currentPowerAt(st) >= 0 ? `Move ready: ${pokemonName(me.party[currentPowerAt(st)].card)}. Use it or skip it.` : 'All Moves done. End your turn.'

  // ── the dock ──
  const lastLines = st.log.slice(-2).map(e => logLine(st, e))
  const Trio = ({ small }: { small?: boolean }) => {
    const reasons = { play: no('play'), draw: no('draw'), eggs: no('eggs') }
    const off = !myTurn || answering || !!me.starting
    const mk = (a: 'play' | 'draw' | 'eggs', top: string, sub: string, m: Mode) => (
      <Btn key={a} kind={mode === m && !off ? 'glass' : 'shell'} active={mode === m && !off} small={small} disabled={off || !!reasons[a]}
        onDisabled={() => setFlash(off ? coach : reasons[a])}
        onClick={() => { setMode(m); setEggSel([]) }} style={{ flex: 1, minWidth: 0 }}>
        <span style={{ fontSize: small ? 13 : 15 }}>{top}</span><span style={{ fontSize: 10.5, fontWeight: 500, opacity: 0.9 }}>{sub}</span>
      </Btn>
    )
    return <div style={{ display: 'flex', gap: 8 }}>{mk('play', 'Catch', 'a Pokémon', 'play')}{mk('draw', 'Draw', '2 cards', 'draw')}{mk('eggs', 'Lay', '3 eggs', 'eggs')}</div>
  }

  let dock: React.ReactNode
  if (me.starting?.length) {
    dock = <div style={{ display: 'flex', flexDirection: 'column' }}><Btn disabled={startSel.length !== 2} onDisabled={() => setFlash('Tap two cards to keep as your Pokémon first.')} onClick={() => act(s => chooseStartingPokemon(s, meId, startSel))}>Keep these two as my Pokémon ({startSel.length}/2)</Btn></div>
  } else if (answering) {
    const showCard = prompt!.card
    dock = (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <PokeCard id={showCard} width={36} selected />
          <div style={{ flex: 1, minWidth: 0 }}>
            <Cap style={{ fontSize: 14 }}>Move · {pokemonName(showCard)}</Cap>
            <div style={{ fontSize: 11, lineHeight: 1.25, color: WS.inkDim, marginTop: 2 }}>{cardPowerText(showCard)}</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {optionAns.map(i => <Btn key={i} small onClick={() => answer({ kind: 'option', index: i })} style={{ flex: '1 1 140px', minHeight: 44 }}><span style={{ fontSize: 11.5, fontWeight: 600 }}>{String.fromCharCode(65 + i)}: {stepsText(task!.options![i])}</span></Btn>)}
          {discardChoices.length > 0 && <Btn small kind="glass" onClick={() => setSheet({ kind: 'discard' })} style={{ flex: 1 }}>Open the discard pile</Btn>}
          {copyRight && <Btn small kind="glass" onClick={() => setSheet({ kind: 'party', id: prompt!.who === meId ? rightOf(st, meId) : '', pick: true })} style={{ flex: 1 }}>Look at their Party</Btn>}
          <Btn small kind="ghost" onClick={() => answer({ kind: 'skip' })} style={{ flex: 1 }}>{task?.t === 'pay' ? 'No thanks' : 'Skip'}</Btn>
        </div>
      </div>
    )
  } else if (myTurn && t!.step === 'powers' && !task) {
    const at = currentPowerAt(st)
    const copyOk = !no('copyGreen')
    dock = (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {at >= 0 && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <PokeCard id={me.party[at].card} width={36} selected />
            <div style={{ flex: 1, minWidth: 0 }}>
              <Cap style={{ fontSize: 14 }}>Move {at + 1} · {pokemonName(me.party[at].card)}</Cap>
              <div style={{ fontSize: 11, lineHeight: 1.25, color: WS.inkDim, marginTop: 2 }}>{cardPowerText(me.party[at].card)}</div>
            </div>
          </div>
        )}
        <div style={{ display: 'flex', gap: 6 }}>
          {at >= 0 && <><Btn small onClick={() => act(s => activatePower(s, meId))} style={{ flex: 1.3 }}>Use Move</Btn>
            <Btn small kind="glass" onClick={() => act(s => skipPower(s, meId))} style={{ flex: 1 }}>Skip</Btn></>}
          {copyOk && <Btn small kind="glass" onClick={() => setSheet({ kind: 'copy' })} style={{ flex: 1 }}>Copy Ability</Btn>}
          <Btn small kind={at >= 0 ? 'ghost' : 'shell'} disabled={!!no('endTurn')} onDisabled={() => setFlash(no('endTurn'))} onClick={() => act(s => endTurn(s, meId))} style={{ flex: 1 }}>End turn</Btn>
        </div>
      </div>
    )
  } else if (playMode || drawingNow || eggMode) {
    const took = t!.action === 'draw' ? 2 - (t!.drawsLeft ?? 0) : 0
    const lastE = st.log[st.log.length - 1]
    dock = (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {drawingNow && (
          <div style={{ fontSize: 12.5, lineHeight: 1.3 }}>
            <b style={{ fontFamily: WS_FONT.dot, fontSize: dz(17), color: WS.glow }}>CARD {Math.min(took + 1, 2)} OF 2</b>
            {took > 0 ? <> · {took} taken{lastE && lastE.p === meId ? `: ${logLine(st, lastE)}` : ''} <b>{2 - took} more to take.</b> The gaps in the Tall Grass refill when your turn ends.</> : ' · take two cards, from the Tall Grass or the decks.'}
          </div>
        )}
        <div style={{ display: 'flex', gap: 6 }}>
        {!(t!.action === 'draw') && <Btn kind="ghost" small onClick={() => { setMode(null); setEggSel([]) }} style={{ flex: 1 }}>Cancel</Btn>}
        {drawingNow && !no('clearFood') && <Btn kind="glass" small onClick={() => act(s => discardMatchingFood(s, meId))} style={{ flex: 2 }}>Clear 3 matching items</Btn>}
        {eggMode && <Btn small disabled={eggSel.length === 0} onClick={() => act(s => layEggs(s, meId, eggSel), () => { setMode(null); setEggSel([]) })} style={{ flex: 2 }}>Lay {eggSel.length || ''} egg{eggSel.length === 1 ? '' : 's'}</Btn>}
        {playMode && <div style={{ flex: 2, fontSize: 12, color: WS.inkDim, alignSelf: 'center' }}>Items in your Bag pay the cost.</div>}
        </div>
      </div>
    )
  } else if (myTurn && actionStep && !no('pass')) {
    dock = <Btn onClick={() => act(s => passAction(s, meId))}>Nothing to do: move on to your Moves</Btn>
  } else if (myTurn) {
    const why = (['play', 'draw', 'eggs'] as const).filter(a => no(a)).map(a => `${a === 'play' ? 'Catch' : a === 'draw' ? 'Draw' : 'Lay eggs'}: ${no(a)}`)
    dock = <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}><Trio />{why.map(l => <div key={l} style={{ fontSize: 11, lineHeight: 1.25, color: WS.disabledInk }}>{l}</div>)}</div>
  } else {
    const active = t ? st.players[t.player] : undefined
    dock = (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Tag kind="turn" /><span style={{ fontSize: 12, fontWeight: 700 }}>{turnName}</span>
          {active && <div style={{ display: 'flex', gap: 3, marginLeft: 'auto' }}>
            {active.party.map((m, i) => (
              <Hit key={i} label={`${pokemonName(m.card)}${t!.step === 'powers' && t!.marker === i ? ', Move up next' : ''}`} onClick={() => setSheet({ kind: 'party', id: active.id })}>
                <PokeCard id={m.card} width={28} selected={t!.step === 'powers' && t!.marker === i} />
              </Hit>
            ))}
          </div>}
        </div>
        <div style={{ fontSize: 11.5, lineHeight: 1.3, color: WS.inkDim, minHeight: 30 }}>{lastLines.map((l, i) => <div key={i} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l}</div>)}</div>
        {hostRuns && active && active.connected === false && <Btn small kind="glass" onClick={() => act(s => skipTurn(s))}>Skip {active.name}'s turn (away)</Btn>}
        <Trio small />
      </div>
    )
  }

  // ── the middle of the screen ──
  const dealt = me.starting
  // six cards in 3 columns or 2, whichever gives the bigger cards for the room there is
  // (the grid's own box is measured, below the goals and above the dock, so nothing is cut off)
  const gridH = (bagH || vh - 58 - 34 - 70 - (st.settings.goals ? 54 : 0) - g * 4) - 6
  const w3 = Math.min(Math.floor((inner - 16) / 3), Math.floor(((gridH - 8) / 2 - 20) / 1.42))
  const w2 = Math.min(Math.floor((inner - 8) / 2), Math.floor(((gridH - 16) / 3 - 20) / 1.42))
  const startW = Math.max(60, w2 > w3 ? w2 : w3)
  const startCols = w2 > w3 ? 2 : 3
  const middle = dealt?.length ? (
    <>
    <GoalChips st={st} player={me} />
    <div ref={setBagEl} style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', maxWidth: startCols * (startW + 8) }}>
      {dealt.map(id => {
        const on = startSel.includes(id)
        return (
          <Hit key={id} label={`${pokemonName(id)}${on ? ', kept as a Pokémon' : ''}`} onClick={() => setStartSel(sel => (sel.includes(id) ? sel.filter(x => x !== id) : sel.length < 2 ? [...sel, id] : sel))}>
            <PokeCard id={id} width={startW} selected={on} dim={startSel.length === 2 && !on} />
            <div style={{ textAlign: 'center', fontFamily: WS_FONT.dot, fontSize: dz(14), color: on ? WS.glow : WS.inkDim }}>{on ? 'KEEP: POKÉMON' : 'ITEM'}</div>
          </Hit>
        )
      })}
    </div>
    </div>
    </>
  ) : (
    <>
      <PartyRow player={me} colW={colW} gap={gapP} marker={myTurn && t!.step === 'powers' ? currentPowerAt(st) : undefined}
        hot={hotParty} anyHot={anyHotParty} selected={eggMode ? eggSel : undefined} onCard={tapParty} onDayCare={() => tapParty(-1)} label="Your Party" />
      <TallGrass st={st} colW={grassW} big={bigGrass} hotFace={hotFace} hotDeck={hotDeck} anyHot={anyHotFace || anyHotDeck}
        onFace={tapFace} onDeck={tapDeck} />
      <GoalChips st={st} player={me} />
      <div style={{ flex: 'none', display: 'flex', gap: 10, alignItems: 'center', minHeight: 24, fontSize: 11.5, color: WS.inkDim }}>
        <span style={{ fontFamily: WS_FONT.dot, fontSize: dz(18), color: WS.glow, lineHeight: 1, whiteSpace: 'nowrap' }}>{score.total} PTS</span>
        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{score.printed} Pokémon · {score.eggs} eggs · {score.xp} XP{score.goals.length ? ` · ${score.goals.reduce((a, b) => a + b, 0)} goals` : ''}{vh >= 720 && st.log.length ? ` · ${logLine(st, st.log[st.log.length - 1])}` : ''}</span>
      </div>
      <div ref={setBagEl} style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <BagTray flash={fresh} player={me} cardW={bagW} hot={hotBag} anyHot={anyHotBag} onCard={tapBag} catchable={actionStep && !t!.action ? catchable : undefined} />
      </div>
    </>
  )

  return (
    <WsScreen>
      <SeatBar st={st} me={meId} onSeat={id => setSheet({ kind: 'party', id })} onMenu={() => setSheet({ kind: 'menu' })} />
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: g, padding: `${g}px ${pad}px 0`, overflow: 'hidden' }}>
        <div role="status" aria-live="polite" style={{ flex: 'none', display: 'flex', gap: 8, alignItems: 'center', minHeight: 34, padding: '5px 8px', boxShadow: getLook().s.fx.panel, borderRadius: R(8), background: WS.banner, borderLeft: `4px solid ${myTurn || answering ? getLook().s.rule : WS.glowDim}` }}>
          {(myTurn || answering) && <Tag kind="turn">{answering && !myTurn ? 'YOUR ANSWER' : 'YOUR TURN'}</Tag>}
          <div style={{ fontSize: 12.5, lineHeight: 1.25, color: flash ? WS.warn : WS.ink }}>{flash ?? coach}</div>
        </div>
        {middle}
      </div>
      <div style={{ flex: 'none', padding: `8px ${pad}px 8px`, background: WS.glassRaised, borderTop: `3px solid ${myTurn || answering ? getLook().s.rule : WS.glassLine}` }}>{dock}</div>

      {sheet?.kind === 'card' && <CardSheet id={sheet.id} side={sheet.side} eggs={sheet.eggs} xp={sheet.xp} action={sheet.action} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'pay' && me.bag[sheet.index] && (
        <PaySheet me={me} bagIndex={sheet.index} greens={greens} onClose={() => setSheet(null)}
          onConfirm={pay => act(s => playPokemon(s, meId, sheet.index, pay), () => { setSheet(null); setMode(null) })} />
      )}
      {sheet?.kind === 'party' && (
        <PartySheet st={st} id={sheet.id} pick={sheet.pick ? [...partySet] : undefined} onClose={() => setSheet(null)}
          onPick={i => { setSheet(null); answer({ kind: 'party', index: i }) }} />
      )}
      {sheet?.kind === 'menu' && <MenuSheet st={st} amHost={game.wingspanAmHost} onClose={() => setSheet(null)} onLeave={() => { setSheet(null); setConfirming(game.wingspanAmHost ? 'close' : 'leave') }} />}
      {sheet?.kind === 'discard' && <DiscardSheet st={st} choices={discardChoices} onClose={() => setSheet(null)} onPick={i => { setSheet(null); answer({ kind: 'discard', index: i }) }} />}
      {sheet?.kind === 'copy' && <CopySheet st={st} options={copyableGreens(st, meId)} onClose={() => setSheet(null)} onPick={(o, a) => act(s => chooseCopiedGreen(s, meId, o, a), () => setSheet(null))} />}
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? game.closeRoom() : game.leaveGame()) }} />
      )}
    </WsScreen>
  )
}

/** The player on your right (the one before you in turn order). */
function rightOf(st: WingspanState, pid: string): string {
  const n = st.seatOrder.length
  return st.seatOrder[(st.seatOrder.indexOf(pid) + n - 1) % n]
}
