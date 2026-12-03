import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import type { AnimalCard as Card, HarmoniesState } from '../types/harmonies'
import { viewW } from '../design/simulate'
import {
  takeDish, placeToken, discardToken, takeCard, placeCube, undo, endTurn, canUndo, canEndTurn, legalSpaces, habitatMatches,
  heldCount, harmoniesPatch, turnsLeft, skipTurn, pickSpirit, couldTakeCard, MAX_HELD_CARDS,
} from '../utils/harmoniesLogic'
import { botStep, botFinishTurn } from '../utils/harmoniesBot'
import { scorePlayer } from '../utils/harmoniesScore'
import type { ScoreCategory } from '../utils/harmoniesScore'
import { harmoniesSeats, watchLine, listWords, breakdownRows, scoredView } from '../utils/harmoniesView'
import { CARD_BY_ID, SPIRIT_BY_ID, cardScore, isSpirit } from '../data/harmoniesCards'
import { ConfirmRoomExit } from '../components/shared'
import { Screen, TopStrip, ActionTray, WaitingTray, IconButton, PrimaryButton, SecondaryButton, DangerButton, Sheet, Toast } from '../design/components'
import { C, T, chalkA } from '../design/tokens'
import { useGameTheme } from '../design/theme'
import { GameFrame } from '../components/harmonies/Layout'
import { HexBoard, MiniBoard } from '../components/harmonies/HexBoard'
import type { SpaceMark } from '../components/harmonies/HexBoard'
import { PlayerStrip, PlayerAvatar, SupplyBoard, CardRow, HeldRow, HandTray, Notice, WatchTray } from '../components/harmonies/Table'
import type { HeldView, SeatView } from '../components/harmonies/Table'
import { AnimalCard, SpiritCard, PatternDiagram } from '../components/harmonies/Cards'
import { HowToPlay, ScoringReference, ScoreBreakdown } from '../components/harmonies/Help'
import { TOKENS } from '../components/harmonies/art'
import { fitHexSize } from '../components/harmonies/hexGrid'
import { SoundSettingsRows } from '../components/SoundSettingsRows'
import type { MixRow } from '../components/SoundSettingsRows'

const HARMONIES_MIX: MixRow[] = [
  { id: 'ui', title: 'Buttons', note: 'Taps and sheets' },
  { id: 'play', title: 'The table', note: 'Tokens, animals and turns' },
  { id: 'score', title: 'Moments', note: 'The start and the end' },
]

type GameHook = ReturnType<typeof useGame>
type SheetState =
  | { kind: 'card'; cardId: string; how?: boolean }
  | { kind: 'board'; playerId: string }
  | { kind: 'finished' }
  | { kind: 'noCard' }
  | { kind: 'menu' } | { kind: 'scores' } | { kind: 'scoring' } | { kind: 'rules' } | { kind: 'sound' }

const pageWidth = () => Math.min(480, typeof window !== 'undefined' ? viewW() : 375)

/**
 * Harmonies, the game screen (HANDOFF_HARMONIES §5, Layout 1): the players, the dishes, the animal cards, your
 * board, your cards and the tray. The dishes fold away while you place. The rules are all in harmoniesLogic.ts:
 * this screen works out what to mark and sends each move.
 */
export function HarmoniesGameScreen({ game, onSettled }: { game: GameHook; /** a tutorial's guide: whether nothing is playing (the Your turn banner); its bot plays Priya, so the screen's stands down */ onSettled?: (settled: boolean) => void }) {
  const { harmoniesGameState: st, harmoniesAmHost: amHost, myPlayerId, isSoloMode, updateRoomPaths, leaveGame, closeRoom } = game
  const { lamp } = useGameTheme()
  const [slot, setSlot] = useState<number | null>(null)          // the hand token chosen
  const [placing, setPlacing] = useState<string | null>(null)    // the card whose animal is being placed
  const [sheet, setSheet] = useState<SheetState | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [banner, setBanner] = useState(false)
  const [landed, setLanded] = useState<number | null>(null)
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const latest = useRef<HarmoniesState | null>(st)
  latest.current = st

  const live = !!st && (st.phase === 'playing' || st.phase === 'lastRound')
  const myTurn = live && st!.turn === myPlayerId

  // "Your turn" drops in when the turn comes to you
  const turnKey = st ? `${st.turn}-${st.round}` : ''
  useEffect(() => {
    if (!myTurn) { setBanner(false); return }
    setBanner(true)
    const t = window.setTimeout(() => setBanner(false), 2500)
    return () => window.clearTimeout(t)
  }, [turnKey, myTurn])
  // A bot's turn is played here, on the host's phone, one action at a time so everyone can watch it land: a
  // pause to "think", then the dish, each token, any animal or card, and the end of the turn. Each action is
  // saved like a player's, so if this phone reloads mid-turn the bot carries on from where it was. (In solo test
  // mode this one tab is every player, so it runs the bots whoever is showing.)
  const botTurn = live ? st!.players[st!.turn]?.bot : undefined
  const runsBots = (amHost || isSoloMode) && !onSettled
  const botKey = botTurn ? `${st!.turn}-${st!.round}-${st!.hand?.spot ?? 'x'}-${st!.hand?.log.length ?? 0}-${st!.hand?.placed.length ?? 0}` : ''
  useEffect(() => {
    if (!botTurn || !runsBots) return
    const thinking = botTurn === 'easy' ? 600 : botTurn === 'medium' ? 900 : 1200
    const t = window.setTimeout(() => {
      const now = latest.current
      if (!now || !now.players[now.turn]?.bot) return
      const next = botStep(now)
      if (!next) return
      latest.current = next
      updateRoomPaths(harmoniesPatch(now, next)).catch(() => {})
    }, st!.hand?.spot == null && !st!.hand?.log.length ? thinking : 720)
    return () => window.clearTimeout(t)
    // one action per change of the bot's turn
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [botKey, runsBots])

  useEffect(() => { onSettled?.(!banner) }, [banner]) // eslint-disable-line react-hooks/exhaustive-deps

  // a token landing on your board drops into place, however it got there
  const placedCount = st?.hand?.placed.length ?? 0
  const placedBefore = useRef(placedCount)
  useEffect(() => {
    const last = st?.hand?.placed[placedCount - 1]
    if (placedCount > placedBefore.current && st?.turn === myPlayerId && last != null && last >= 0) setLanded(last)
    placedBefore.current = placedCount
    // the count going up is what it answers
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placedCount])

  // leaving your turn clears what you had picked
  useEffect(() => { if (!myTurn) { setSlot(null); setPlacing(null) } }, [myTurn])

  const me = st?.players[myPlayerId]
  const hand = myTurn ? st!.hand : undefined
  const taken = hand?.spot != null

  // the chosen hand token: the one tapped, or else the first still to place
  const unplaced = taken ? hand!.tokens.map((_, i) => i).filter(i => !hand!.placedFrom.includes(i)) : []
  const chosen = slot != null && unplaced.includes(slot) ? slot : unplaced[0]
  const chosenColour = chosen != null ? hand!.tokens[chosen] : undefined
  const legal = useMemo(() => (me && chosenColour ? legalSpaces(me.board, chosenColour) : []), [me, chosenColour])
  const noSpace = chosenColour != null && legal.length === 0

  // which of your cards your board can use now
  const ready = useMemo(() => {
    const out: Record<string, ReturnType<typeof habitatMatches>> = {}
    if (!st || !me) return out
    for (const h of me.cards) {
      const card = CARD_BY_ID[h.cardId]
      if (card && h.cubesLeft > 0) out[h.cardId] = habitatMatches(st.side, me.board, card)
    }
    return out
  }, [st, me])

  if (!st || !me) return null

  /** Make a move: work out the next state from the latest one and send what changed. */
  function act(move: (s: HarmoniesState) => HarmoniesState | null): boolean {
    const now = latest.current
    if (!now) return false
    const next = move(now)
    if (!next) return false
    latest.current = next
    updateRoomPaths(harmoniesPatch(now, next)).catch(() => setToast('That didn’t save. Check your connection and try again.'))
    return true
  }

  // Nature's Spirits: before the first turn, everyone keeps one of their two
  if (st.phase === 'spirits') {
    return <SpiritPick st={st} myId={myPlayerId} onKeep={id => { act(s => pickSpirit(s, myPlayerId, id)) }} />
  }

  const placingCard = placing && me.cards.some(c => c.cardId === placing && c.cubesLeft > 0) ? CARD_BY_ID[placing] : null
  const placingMatches = placingCard ? (ready[placingCard.id] ?? []) : []

  // ── the board's marks ──────────────────────────────────────────────────────────────────────────
  const marks: Record<number, SpaceMark> = {}
  if (placingCard) {
    for (const m of placingMatches) for (const i of m.spaces) if (marks[i] !== 'animal') marks[i] = 'match'
    for (const m of placingMatches) marks[m.animal] = 'animal'
  } else if (taken) {
    if (chosenColour) me.board.forEach((_, i) => { marks[i] = legal.includes(i) ? 'legal' : 'blocked' })
    for (const i of hand!.placed) if (i >= 0 && marks[i] !== 'legal') marks[i] = 'placed'
  }

  function tapSpace(i: number) {
    if (!myTurn) return
    if (placingCard) {
      if (!placingMatches.some(m => m.animal === i)) return
      const card = placingCard
      if (act(s => placeCube(s, myPlayerId, card.id, i))) {
        const held = me!.cards.find(c => c.cardId === card.id)
        const left = (held?.cubesLeft ?? 1) - 1
        setToast(isSpirit(card.id) ? `${card.name} is on your board: its bonus scores at the end` : `${card.name}: ${cardScore(card, left)} points so far`)
        // stay in placing only if there's another cube and another place for it
        if (left <= 0 || placingMatches.filter(m => m.animal !== i).length === 0) setPlacing(null)
      }
      return
    }
    if (chosen == null || !legal.includes(i)) return
    if (act(s => placeToken(s, myPlayerId, chosen, i))) setSlot(null)
  }

  // ── the seats, the notice, the tray ────────────────────────────────────────────────────────────
  const seats = harmoniesSeats(st, myPlayerId, { scores: st.runningScores })
  const turnSeat = seats.find(s => s.id === st.turn)
  const turnPlayer = st.players[st.turn]
  const left = turnsLeft(st)
  // players plan on a card and forget it: remind them before the turn ends (#145)
  const noCardYet = myTurn && couldTakeCard(st, myPlayerId)
  const finishTurn = () => { setSheet(null); setPlacing(null); act(s => endTurn(s, myPlayerId)) }

  let notice: { icon: 'alert' | 'clock' | 'person' | 'info'; text: string; tone?: 'plain' | 'accent' | 'danger' } | null = null
  if (placingCard) {
    const n = placingMatches.length
    notice = { icon: 'info', tone: 'accent', text: `${placingCard.name}: ${n} ${n === 1 ? 'place' : 'places'} on your board. Tap the one you want.` }
  } else if (myTurn && noSpace) {
    notice = { icon: 'alert', tone: 'danger', text: `There’s no space for this ${TOKENS[chosenColour!].name.toLowerCase()}. It goes back in the box.` }
  } else if (taken && unplaced.length === 0 && noCardYet) {
    notice = { icon: 'info', tone: 'accent', text: 'You haven’t taken an animal card this turn. Tap one in the row to take it.' }
  } else if (live && turnPlayer && turnPlayer.connected === false && !myTurn) {
    notice = { icon: 'person', text: `${turnPlayer.name} is away. It’s their turn: waiting for ${turnPlayer.name}.` }
  } else if (st.phase === 'lastRound' && st.endTrigger) {
    const who = st.players[st.endTrigger.by]?.name ?? 'Someone'
    const why = st.endTrigger.why === 'bag' ? 'The bag is empty.' : `${st.endTrigger.by === myPlayerId ? 'You have' : `${who} has`} two spaces left.`
    const names = left.map(id => (id === myPlayerId ? 'you' : st.players[id]?.name ?? '')).filter(Boolean)
    notice = { icon: 'clock', text: `Last round. ${why} ${names.length ? `${cap(listWords(names))} still ${names.length === 1 && names[0] !== 'you' ? 'plays' : 'play'}, then it’s over.` : ''}` }
  }

  let tray: ReactNode
  if (!myTurn) {
    const watch = turnSeat && turnPlayer
      ? <WatchTray seat={turnSeat} line={watchLine(st)} onOpen={() => setSheet({ kind: 'board', playerId: st.turn })}
          onSkip={turnPlayer.bot && runsBots ? () => { act(s => (s.players[s.turn]?.bot ? botFinishTurn(s) : null)) } : undefined}
          board={<MiniBoard side={st.side} board={turnPlayer.board} s={st.side === 'A' ? 5 : 4.5} />} />
      : null
    // no bots yet: if the player whose turn it is has dropped, the host can pass over them
    tray = amHost && turnPlayer && turnPlayer.connected === false
      ? <>{watch}<SecondaryButton compact label={`Skip ${turnPlayer.name}’s turn`} onClick={() => { act(skipTurn) }} /></>
      : watch
  } else if (placingCard) {
    tray = (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <TrayHint title={`Place the ${placingCard.name.toLowerCase()}`} hint="Tap an outlined space with the cube on it." />
        <div style={{ width: 120, flex: 'none' }}><SecondaryButton label="Not now" onClick={() => setPlacing(null)} style={{ height: 56 }} /></div>
      </div>
    )
  } else if (!taken) {
    tray = (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <TrayHint title="Take three tokens" hint={hand?.tookCard ? 'Tap a dish.' : 'Tap a dish. You can take a card first if you like.'} />
        {canUndo(st, myPlayerId) && <UndoButton onClick={() => act(s => undo(s, myPlayerId))} />}
      </div>
    )
  } else {
    const toPlace = unplaced.length
    tray = (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <HandTray tokens={hand!.tokens} placed={hand!.tokens.map((_, i) => hand!.placedFrom.includes(i))} selected={chosen} onSelect={setSlot} />
        <span style={{ flex: 1 }} />
        <UndoButton onClick={() => { setPlacing(null); setSlot(null); act(s => undo(s, myPlayerId)) }} />
        <div data-hm={toPlace === 0 ? 'endTurn' : undefined} style={{ width: toPlace === 0 ? 132 : 120, flex: 'none' }}>
          {toPlace === 0
            ? <PrimaryButton label="End turn" disabled={!canEndTurn(st, myPlayerId)} onClick={() => (noCardYet ? setSheet({ kind: 'noCard' }) : finishTurn())} />
            : noSpace
              ? <PrimaryButton label="Put it back" onClick={() => { if (chosen != null && act(s => discardToken(s, myPlayerId, chosen))) setSlot(null) }} />
              : <PrimaryButton label={`${toPlace} to place`} disabled />}
        </div>
      </div>
    )
  }

  const width = pageWidth()
  const held: HeldView[] = me.cards.map(h => ({ card: CARD_BY_ID[h.cardId], cubesLeft: h.cubesLeft, match: myTurn && (ready[h.cardId]?.length ?? 0) > 0 })).filter(h => h.card)
  const phaseLabel = st.phase === 'lastRound' ? 'Last round' : `Turn ${st.round + 1}`

  return (
    <>
      <GameFrame
        side={st.side}
        yourTurn={myTurn}
        folded={myTurn && taken}
        top={<TopStrip phase={phaseLabel} right={<IconButton icon="sliders" label="Menu: rules, scores, leave" onClick={() => setSheet({ kind: 'menu' })} />} />}
        players={<PlayerStrip seats={seats} scores={st.runningScores} onOpen={id => setSheet({ kind: 'board', playerId: id })} />}
        notice={notice ? v => <Notice icon={notice!.icon} tone={notice!.tone} variant={v} label={notice!.text}>{notice!.text}</Notice> : undefined}
        supply={dish => (
          <SupplyBoard supply={st.supply} bagCount={st.bagCount} width={width} dishMax={dish}
            onTake={myTurn && !taken ? spot => { act(s => takeDish(s, myPlayerId, spot)) } : undefined}
            taken={st.hand?.spot} />
        )}
        row={v => <CardRow cards={st.row.map(id => (id ? CARD_BY_ID[id] ?? null : null))} width={width} variant={v} onOpen={id => setSheet({ kind: 'card', cardId: id })} />}
        board={s => (
          <HexBoard side={st.side} board={me.board} s={s} marks={marks} onSpace={tapSpace} label="Your board"
            spaceClass={landed != null ? { [landed]: 'pg-hm-land' } : undefined} />
        )}
        held={v => (
          <HeldRow variant={v} held={held} finished={me.finished.map(id => CARD_BY_ID[id]).filter(Boolean)}
            onOpen={id => {
              // a Ready card goes straight to placing its animal; any other opens large
              if (myTurn && (ready[id]?.length ?? 0) > 0) setPlacing(id)
              else setSheet({ kind: 'card', cardId: id })
            }}
            onFinished={() => setSheet({ kind: 'finished' })} />
        )}
        tray={tray}
        overlay={<>
          {banner && (
            <div aria-live="polite" style={{ position: 'absolute', top: '42%', left: 0, right: 0, display: 'flex', justifyContent: 'center', zIndex: 30, pointerEvents: 'none' }}>
              <span className="pg-hm-yourturn" style={{ padding: '10px 18px', borderRadius: 12, background: lamp.you, color: lamp.onYou, ...T.lead, fontWeight: 720, boxShadow: '0 3px 0 rgba(0,0,0,.35)' }}>Your turn</span>
            </div>
          )}
          {toast && <Toast key={toast} message={toast} icon="check" onDone={() => setToast(null)} />}
        </>}
      />

      {sheet?.kind === 'card' && CARD_BY_ID[sheet.cardId] && (
        <CardSheet
          card={CARD_BY_ID[sheet.cardId]} st={st} myId={myPlayerId} myTurn={myTurn} how={!!sheet.how}
          places={habitatMatches(st.side, me.board, CARD_BY_ID[sheet.cardId]).length}
          onHow={() => setSheet({ ...sheet, how: !sheet.how })}
          onTake={() => { if (act(s => takeCard(s, myPlayerId, sheet.cardId))) setSheet(null) }}
          onPlace={() => { setPlacing(sheet.cardId); setSheet(null) }}
          onClose={() => setSheet(null)} />
      )}
      {sheet?.kind === 'board' && st.players[sheet.playerId] && (
        <BoardSheet st={st} seats={seats} playerId={sheet.playerId} myId={myPlayerId}
          onPick={id => setSheet({ kind: 'board', playerId: id })} onClose={() => setSheet(null)} />
      )}
      {sheet?.kind === 'finished' && (
        <Sheet title="Finished cards" onClose={() => setSheet(null)}>
          {me.finished.length === 0
            ? <p style={{ ...T.small, color: C.smoke, margin: 0 }}>No finished cards yet. A card is finished when every one of its cubes is on your board.</p>
            : <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, paddingTop: 8 }}>
                {me.finished.map(id => CARD_BY_ID[id] && <AnimalCard key={id} card={CARD_BY_ID[id]} size="held" cubesLeft={0} />)}
              </div>}
        </Sheet>
      )}
      {sheet?.kind === 'noCard' && (
        <Sheet title="No animal card this turn?" onClose={() => setSheet(null)}>
          <p style={{ ...T.small, color: C.smoke, margin: '0 0 12px' }}>
            You can still take one before you end your turn. Once the turn passes, the row may change.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <PrimaryButton label="Take a card" onClick={() => setSheet(null)} />
            <SecondaryButton label="End turn without one" onClick={finishTurn} tut="hm-no-card" />
          </div>
        </Sheet>
      )}
      {sheet?.kind === 'menu' && (
        <Sheet title="Menu" onClose={() => setSheet(null)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 8 }}>
            <SecondaryButton label="What scores here" onClick={() => setSheet({ kind: 'scores' })} />
            <SecondaryButton label="Scoring" onClick={() => setSheet({ kind: 'scoring' })} />
            <SecondaryButton icon="book" label="How to play" onClick={() => setSheet({ kind: 'rules' })} />
            <SecondaryButton label="Sound" onClick={() => setSheet({ kind: 'sound' })} />
            <p style={{ ...T.small, color: C.smoke, margin: '6px 0 0' }}>
              Side {st.side} ({st.side === 'A' ? 'rivers' : 'islands'}) · Running scores {st.runningScores ? 'shown' : 'hidden'}
            </p>
            <div style={{ height: 1, background: chalkA(0.1), margin: '6px 0' }} />
            <DangerButton compact label={amHost ? 'Close room' : 'Leave room'} onClick={() => { setSheet(null); setConfirming(amHost ? 'close' : 'leave') }} />
          </div>
        </Sheet>
      )}
      {sheet?.kind === 'scores' && <ScoresSheet st={st} playerId={myPlayerId} title="What scores here" onClose={() => setSheet(null)} />}
      {sheet?.kind === 'scoring' && (
        <Sheet title="Scoring" onClose={() => setSheet(null)}><ScoringReference side={st.side} spirits={st.spirits} /></Sheet>
      )}
      {sheet?.kind === 'sound' && (
        <Sheet title="Sound" onClose={() => setSheet(null)}><SoundSettingsRows game="harmonies" mix={HARMONIES_MIX} ambienceNote="The meadow: far birds and the wind in the grass" /></Sheet>
      )}
      {sheet?.kind === 'rules' && (
        <Sheet title="How to play" onClose={() => setSheet(null)}><HowToPlay side={st.side} /></Sheet>
      )}
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
      )}
    </>
  )
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Nature's Spirits, before the first turn: your two, one shown large; keep one. Then wait for the others. */
function SpiritPick({ st, myId, onKeep }: { st: HarmoniesState; myId: string; onKeep: (id: string) => void }) {
  const choice = st.players[myId]?.spiritChoice
  const [picked, setPicked] = useState<string | null>(null)
  const shown = choice ? (picked && choice.includes(picked) ? picked : choice[0]) : null
  const waiting = st.seatOrder.filter(id => st.players[id]?.spiritChoice).map(id => st.players[id].name)
  return (
    <Screen fixedHeight>
      <TopStrip phase="Nature’s Spirits" />
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '10px 16px 12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        {choice && shown ? (
          <>
            <p style={{ ...T.body, color: C.chalk, margin: 0, textAlign: 'center' }}>
              Keep one. Build its habitat and place its cube, and its bonus scores at the end. It counts as one of your four cards.
            </p>
            <div role="group" aria-label="Your two spirits" style={{ display: 'flex', gap: 12 }}>
              {choice.map(id => SPIRIT_BY_ID[id] && <SpiritCard key={id} spirit={SPIRIT_BY_ID[id]} size="held" picked={id === shown} onClick={() => setPicked(id)} />)}
            </div>
            {SPIRIT_BY_ID[shown] && <SpiritCard spirit={SPIRIT_BY_ID[shown]} size="large" />}
          </>
        ) : (
          <p style={{ ...T.body, color: C.chalk, margin: '24px 0 0', textAlign: 'center' }}>You’ve kept your spirit. The game starts when everyone has.</p>
        )}
      </div>
      <ActionTray safeBottom yourTurn={!!choice}>
        {choice && shown
          ? <PrimaryButton label="Keep this spirit" onClick={() => onKeep(shown)} />
          : <WaitingTray names={waiting} label={waiting.length ? `Waiting for ${listWords(waiting)}` : 'Starting…'} />}
      </ActionTray>
    </Screen>
  )
}

function TrayHint({ title, hint }: { title: string; hint: string }) {
  return (
    <div role="status" style={{ flex: 1, minWidth: 0, minHeight: 56, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 4px' }}>
      <span style={{ ...T.lead, color: C.chalk }}>{title}</span>
      <span style={{ ...T.small, color: chalkA(0.75) }}>{hint}</span>
    </div>
  )
}

function UndoButton({ onClick }: { onClick: () => void }) {
  return <IconButton icon="back" label="Undo the last thing you did this turn" onClick={onClick} style={{ border: `1.5px solid ${chalkA(0.45)}`, borderRadius: 10, width: 48, height: 56, flex: 'none' }} />
}

/** A card, large (G06, G07): take it from the row, or place its animal if it's yours and ready; and how it works. */
function CardSheet({ card, st, myId, myTurn, places, how, onHow, onTake, onPlace, onClose }: {
  card: Card; st: HarmoniesState; myId: string; myTurn: boolean; places: number; how: boolean
  onHow: () => void; onTake: () => void; onPlace: () => void; onClose: () => void
}) {
  const me = st.players[myId]
  const mine = me.cards.find(c => c.cardId === card.id)
  const inRow = st.row.includes(card.id)
  const full = heldCount(me) >= MAX_HELD_CARDS
  const tookOne = !!st.hand?.tookCard && st.turn === myId
  const spirit = SPIRIT_BY_ID[card.id]
  const anyBase = card.pattern.some(p => p.stack.length === 2 && p.stack[1] === 'building')
  return (
    <Sheet title={card.name} onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, paddingTop: 8 }}>
        {how ? (
          <div style={{ width: '100%' }}>
            <p style={{ ...T.small, color: C.smoke, margin: '0 0 8px' }}>
              Build this habitat anywhere on your board, turned any way. The outlined space is where the animal’s cube goes.
              Each cube needs its own place; each one you place uncovers the next score.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {[0, 1, 2, 3, 4, 5].map(t => <PatternDiagram key={t} pattern={card.pattern} w={96} h={80} turns={t} maxS={18} dark label={`Turned ${t} times`} />)}
            </div>
            {anyBase && <p style={{ ...T.small, color: C.smoke, margin: '10px 0 0' }}>The building can stand on any base: a mountain, a trunk or another building.</p>}
            <p style={{ ...T.body, color: C.chalk, margin: '10px 0 0' }}>
              {spirit ? `At the end: ${spirit.rule.charAt(0).toLowerCase()}${spirit.rule.slice(1)}` : `Scores: ${card.scores.join(', ')}.`} On your board now: {places} {places === 1 ? 'place' : 'places'}.
            </p>
          </div>
        ) : (
          spirit ? <SpiritCard spirit={spirit} size="large" /> : <AnimalCard card={card} size="large" cubesLeft={mine ? mine.cubesLeft : undefined} />
        )}
        {!how && spirit && (
          <p style={{ ...T.small, color: C.smoke, margin: 0, textAlign: 'center' }}>
            {mine && mine.cubesLeft === 0 ? 'Its cube is on your board: the bonus scores at the end.' : 'Place its one cube on this habitat to score the bonus at the end.'}
          </p>
        )}
        {!how && anyBase && <p style={{ ...T.small, color: C.smoke, margin: 0, textAlign: 'center' }}>The building can stand on a mountain, a trunk or another building.</p>}
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {inRow && myTurn && (
            full ? <><PrimaryButton label="You already hold four" disabled /><p style={{ ...T.small, color: C.smoke, margin: 0, textAlign: 'center' }}>Finish one of your cards to free a slot.</p></>
            : tookOne ? <PrimaryButton label="One card a turn" disabled />
            : <div data-hm="takeCard"><PrimaryButton label="Take this card" onClick={onTake} /></div>
          )}
          {inRow && !myTurn && <p style={{ ...T.small, color: C.smoke, margin: 0, textAlign: 'center' }}>You can take a card on your turn.</p>}
          {mine && mine.cubesLeft > 0 && myTurn && places > 0 && <div data-hm="placeAnimal"><PrimaryButton label="Place its animal" onClick={onPlace} /></div>}
          {mine && mine.cubesLeft > 0 && places === 0 && <p style={{ ...T.small, color: C.smoke, margin: 0, textAlign: 'center' }}>Your board doesn’t have this habitat yet.</p>}
          <SecondaryButton compact label={how ? 'Back to the card' : 'How this card works'} onClick={onHow} />
        </div>
      </div>
    </Sheet>
  )
}

/** Any player's board, read-only (O1): their points so far, the board, their cards; tabs switch player. */
export function BoardSheet({ st, seats, playerId, myId, onPick, onClose }: {
  st: HarmoniesState; seats: SeatView[]; playerId: string; myId: string; onPick: (id: string) => void; onClose: () => void
}) {
  const { lamp } = useGameTheme()
  const p = st.players[playerId]
  const seat = seats.find(s => s.id === playerId)
  const showScore = st.runningScores || playerId === myId || st.phase === 'ended'
  const s = fitHexSize(st.side, pageWidth() - 48, 300, 34)
  return (
    <Sheet title={playerId === myId ? 'Your board' : `${p.name}’s board`} onClose={onClose}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingTop: 4 }}>
        {seats.map(se => {
          const on = se.id === playerId
          return (
            <button key={se.id} type="button" className="pg-focus" onClick={() => onPick(se.id)} aria-pressed={on}
              style={{ minHeight: 44, padding: '0 12px', borderRadius: 999, ...T.label, color: on ? C.ink : C.chalk, background: on ? C.chalk : 'transparent', border: `1.5px solid ${on ? C.chalk : chalkA(0.35)}` }}>
              {se.you ? 'You' : se.name}
            </button>
          )
        })}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '12px 0 8px' }}>
        {seat && <PlayerAvatar seat={{ ...seat, playing: false }} size={28} behind={lamp.raised} />}
        <span style={{ ...T.lead, color: C.chalk }}>{playerId === myId ? 'You' : p.name}</span>
        {showScore && <span style={{ ...T.small, color: C.smoke }}>{scorePlayer(st, playerId).total} points so far</span>}
        {p.connected === false && <span style={{ ...T.small, color: C.smoke }}>Away</span>}
      </div>
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <HexBoard side={st.side} board={p.board} s={s} label={`${p.name}'s board`} />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        {p.cards.map(h => CARD_BY_ID[h.cardId] && <AnimalCard key={h.cardId} card={CARD_BY_ID[h.cardId]} size="held" cubesLeft={h.cubesLeft} />)}
        {p.finished.map(id => CARD_BY_ID[id] && <AnimalCard key={id} card={CARD_BY_ID[id]} size="chip" cubesLeft={0} />)}
        {p.cards.length === 0 && p.finished.length === 0 && <p style={{ ...T.small, color: C.smoke, margin: 0 }}>No cards yet.</p>}
      </div>
    </Sheet>
  )
}

/** "What scores here" (G16), and the end screen's "what scored": a category at a time, shown on the board. */
export function ScoresSheet({ st, playerId, title, onClose }: { st: HarmoniesState; playerId: string; title: string; onClose: () => void }) {
  const [picked, setPicked] = useState<ScoreCategory>('trees')
  const p = st.players[playerId]
  const score = scorePlayer(st, playerId)
  const cubes: Record<number, string> = {}
  p.board.forEach((sp, i) => { if (sp.cube) cubes[i] = sp.cube })
  const view = scoredView(score, picked, p.board.length, cubes)
  const s = fitHexSize(st.side, pageWidth() - 48, 250, 30)
  const rows = breakdownRows(st, score)
  return (
    <Sheet title={title} onClose={onClose}>
      <ScoreBreakdown rows={rows} side={st.side} picked={picked} onPick={setPicked} />
      <div style={{ display: 'flex', justifyContent: 'center', marginTop: 10 }}>
        <HexBoard side={st.side} board={p.board} s={s} marks={view.marks} overlay={view.overlay} label="The board, with what scores" />
      </div>
      <p style={{ ...T.small, color: C.smoke, margin: '8px 0 0' }}>{rows.find(r => r.c === picked)?.note}</p>
    </Sheet>
  )
}
