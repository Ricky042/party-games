// Tend's play screen: the neighbor phase, the task choice, then the round on the Valley Road stage (components/tend/Play.tsx,
// decision 377). Every mark goes through the engine and is saved as this player's own sheet; Finish round flips
// the guide card, and the host turns the round once everyone has finished. (docs/games/tend.md)
import { useEffect, useMemo, useRef, useState } from 'react'
import { HelperLayer, HelperMenuRows } from '../helper/HelperLayer'
import { useHelper } from '../helper/useHelper'
import { TEND_HELP } from '../helper/content/tend'
import { TEND_HELPER_SKIN } from '../components/tend/valley/HelperSkin'
import { VR, VR_FONT } from '../components/tend/valley/palette'
import { tendHelperCtx } from '../utils/helper/tendHelperCtx'
import type { useGame } from '../hooks/useGame'
import { ConfirmRoomExit } from '../components/shared'
import { TendPlay } from '../components/tend/Play'
import { SoundSheet } from '../components/tend/valley/sheets/SoundSheet'
import { advanceRound, chooseTasks, everyoneDone, finishRound, resetTend, setPlay } from '../utils/tend/tendLogic'
import {
  NEIGHBOR_CARD_BY_ID, claimGifts, drawOffer, finishNeighbor, giftCard, pendingGifts, pickOffer, swapCard, type NeighborSide,
} from '../utils/tend/tendNeighbors'
import { giftNeighbor, normalizeSheet } from '../utils/tend/tendSheet'
import { FINAL_NEIGHBOR_ROUND, finalScores, seasonOf } from '../utils/tend/tendRound'
import { seasonToShow } from '../utils/tend/tendPhases'
import { lobbySeen, tendAuto, tendCue } from '../components/tend/sound'
import { flipAt } from '../utils/tend/tendBeats'

type GameHook = ReturnType<typeof useGame>

/** The stop the player stands at and whether Energy is open: read off the stage (they are its own state). */
function useStageFacts(): { stop: string | null; canEnergy: boolean } {
  const [f, setF] = useState<{ stop: string | null; canEnergy: boolean }>({ stop: null, canEnergy: false })
  useEffect(() => {
    const read = () => {
      const stop = document.querySelector<HTMLElement>('[data-stop][aria-current="location"]')?.dataset.stop ?? null
      const canEnergy = !!document.querySelector('[data-tend="energy"]:not(:disabled)')
      setF(was => (was.stop === stop && was.canEnergy === canEnergy ? was : { stop, canEnergy }))
    }
    read()
    const t = window.setInterval(read, 400)
    return () => clearInterval(t)
  }, [])
  return f
}

/** A tutorial's guide waits this long after a new phase or round: the Morning post's deal and flips, the stage's rise. */
const PHASE_SETTLE_MS = 450
const DEAL_SETTLE_MS = flipAt(4) + 450

export function TendGameScreen({ game, onSettled }: { game: GameHook; /** a tutorial's guide: whether the screen has settled (nothing dealing or rising). Tend has no bots to stand down. */ onSettled?: (settled: boolean) => void }) {
  const st = game.tendGameState
  const me = game.tendMyPlayer
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [soundOpen, setSoundOpen] = useState(false)
  const sheet = useMemo(() => normalizeSheet(me?.sheet), [me?.sheet])
  const facts = useStageFacts()
  const helperCtx = st && st.table && me ? tendHelperCtx({
    ended: st.phase === 'ended', nbOpen: !(me.doneRound >= st.table.round) && me.nbRound < st.table.round && (st.table.round < FINAL_NEIGHBOR_ROUND || pendingGifts(st, me.id).length > 0),
    picking: st.table.round < FINAL_NEIGHBOR_ROUND && (me.picks ?? []).length < 2 && !(me.doneRound >= st.table.round),
    done: me.doneRound >= st.table.round, round: st.table.round, stop: facts.stop, workLeft: me.work?.left ?? null, trayCount: me.tray?.length ?? 0, canEnergy: facts.canEnergy,
  }) : { phase: 'none', myTurn: false, flags: {} }
  const helper = useHelper(TEND_HELP, helperCtx, { roomKey: st ? `${st.roomCode}:${st.createdAt}` : '', enabled: !!st && !game.isSoloMode })
  // The opening plays only for a phone that watched the lobby.
  const room = st?.roomCode
  useEffect(() => { try { if (room && lobbySeen.delete(room)) tendCue('startGame') } catch { /* ignore */ } }, [room])
  // The shared turns, read off state changes (Tend has no log). Refs start at the first real value, so a reload is silent;
  // a solo-test seat switch only re-bases them.
  const snd = useRef<{ me: string; round: number; done: Set<string>; all: boolean } | null>(null)
  useEffect(() => {
    if (!st || !st.table || !me) return
    try {
      const rd = st.table.round
      const doneIds = new Set(st.seatOrder.filter(id => (st.players[id]?.doneRound ?? 0) >= rd))
      const all = st.seatOrder.length > 0 && doneIds.size === st.seatOrder.length
      const was = snd.current
      snd.current = { me: me.id, round: rd, done: doneIds, all }
      if (!was || was.me !== me.id || st.phase === 'ended') return
      const base = `${st.roomCode}:${st.createdAt}`
      if (rd !== was.round) {
        // round 1 is the opening, a season scoring plays its own sound, the extra round and the end are not new rounds
        if (rd > 1 && rd < FINAL_NEIGHBOR_ROUND && !seasonToShow(rd, false)) tendAuto('roundStart', `${base}:round:${rd}`)
        return
      }
      if (!doneIds.has(me.id)) return
      const fresh = [...doneIds].filter(id => id !== me.id && !was.done.has(id))
      if (all && !was.all) tendAuto('allDone', `${base}:all:${rd}`)
      else if (fresh.length) tendAuto('otherDone', `${base}:done:${rd}:${fresh.join('+')}`)
    } catch { /* sound is never worth a broken screen */ }
  })
  // a tutorial's guide: unsettled while a new phase (neighbors, the Morning post's deal, the stage) comes in
  const phaseKey = st?.table && me ? `${st.table.round}|${me.nbRound < st.table.round}|${(me.picks ?? []).length >= 2}|${me.doneRound >= st.table.round}|${st.phase}` : 'none'
  const dealing = !!st?.table && !!me && (me.picks ?? []).length < 2
  useEffect(() => {
    if (!onSettled) return
    onSettled(false)
    const t = window.setTimeout(() => onSettled(true), dealing ? DEAL_SETTLE_MS : PHASE_SETTLE_MS)
    return () => window.clearTimeout(t)
  }, [phaseKey]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!st || !st.table || !me) return null
  const amHost = game.tendAmHost
  const round = st.table.round
  const final = round >= FINAL_NEIGHBOR_ROUND
  const done = me.doneRound >= round
  const doneCount = st.seatOrder.filter((id) => (st.players[id]?.doneRound ?? 0) >= round).length
  const myId = me.id
  const pending = pendingGifts(st, myId)
  // The neighbor phase opens each round. In the extra round it only lasts until the gifts are taken (the goods are then
  // spent on the sheets before the player finishes).
  const nbOpen = !done && me.nbRound < round && (!final || pending.length > 0)
  const ended = st.phase === 'ended'
  // The table, for the Round done sheet, season scoring (shown once per season, remembered for the tab) and the results.
  const seats = st.seatOrder.map((id) => st.players[id]).filter(Boolean)
  const table = {
    seats: seats.map((p) => ({ id: p.id, name: p.name, you: p.id === myId, host: p.isHost, done: p.doneRound >= round, seasonPoints: p.seasonPoints })),
    objectives: st.table.objectives, ended, memory: `${st.roomCode}:${st.createdAt}:${st.table.objectives.join('.')}`,
    final: ended ? finalScores(seats.map((p) => normalizeSheet(p.sheet)), seats.map((p) => p.seasonPoints)) : undefined,
    onPlayAgain: amHost ? () => { void game.tendMove((s) => resetTend(s)) } : undefined,
  }
  const deckEmpty = st.table.neighborDeck.length + st.table.neighborDiscard.length === 0
  return (
    <>
      <TendPlay
        round={Math.min(round, 12)} season={seasonOf(st.table)} sheet={sheet} done={done} amHost={amHost} final={final}
        faceUp={st.table.faceUp} picks={me.picks ?? []} onPick={(ids) => { void game.tendMove((s) => chooseTasks(s, myId, ids)) }}
        allDone={everyoneDone(st)} doneCount={doneCount} seatCount={st.seatOrder.length}
        tray={me.tray} work={me.work} cards={me.cards} free={me.free} onPlay={(change) => { void game.tendMove((s) => setPlay(s, myId, change)) }}
        onFinish={() => { void game.tendMove((s) => (final ? finishNeighbor(s, myId) : finishRound(s, myId))) }}
        onNext={() => { void game.tendMove((s) => advanceRound(s)) }}
        table={table}
        extra={<>
          <HelperMenuRows helper={helper} button={(label, onClick) => (
            <button key={label} type="button" onClick={onClick} style={{ appearance: 'none', height: 44, borderRadius: 12, border: `1.5px solid ${VR.ink}`, background: VR.cream, color: VR.ink, fontFamily: VR_FONT.display, fontWeight: 800, fontSize: 15, cursor: 'pointer' }}>{label}</button>
          )} />
          <button type="button" data-sfx="sheetOpen" onClick={() => setSoundOpen(true)} style={{ appearance: 'none', height: 44, borderRadius: 12, border: `1.5px solid ${VR.ink}`, background: VR.cream, color: VR.ink, fontFamily: VR_FONT.display, fontWeight: 800, fontSize: 15, cursor: 'pointer' }}>Sound</button>
        </>}
        onExit={() => setConfirming(amHost ? 'close' : 'leave')} exitLabel={amHost ? 'Close' : 'Leave'}
        nb={nbOpen ? {
          round, final, hand: me.hand, offer: me.offer, pending: pending.map((g) => ({ side: g.side, card: g.card })), deckEmpty,
          onClaim: (choices) => { void game.tendMove((s) => claimGifts(s, myId, choices)?.state ?? null) },
          onDraw: () => { void game.tendMove((s) => drawOffer(s, myId)) },
          onPick: (card) => { void game.tendMove((s) => pickOffer(s, myId, card)) },
          onSwap: (side: NeighborSide) => { void game.tendMove((s) => swapCard(s, myId, side)) },
          onFinish: () => { void game.tendMove((s) => finishNeighbor(s, myId)) },
        } : null}
        neighbors={{
          hand: me.hand,
          onGift: (side) => {
            const card = NEIGHBOR_CARD_BY_ID[me.hand[side === 'left' ? 0 : 1]]
            if (!card || !giftCard(st, myId, side)) return null
            const goods = giftNeighbor(sheet, side, card.bonus).goods
            void game.tendMove((s) => giftCard(s, myId, side)?.state ?? null)
            return goods
          },
        }}
      />
      <HelperLayer helper={helper} skin={TEND_HELPER_SKIN} />
      {soundOpen && <SoundSheet isHostOrSolo={amHost || !!game.isSoloMode} onClose={() => setSoundOpen(false)} />}
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? game.closeRoom() : game.leaveGame()) }} />
      )}
    </>
  )
}
