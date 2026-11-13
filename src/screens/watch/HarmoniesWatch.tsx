// Harmonies, from the side of the table (docs/spectate-leaderboards-plan.md, step 6): the real table components,
// drawn from the public view's board. A watcher follows whoever is playing (their board, their cards, each token as
// it lands) and can tap any seat to look at another board; "Follow turn" goes back. Nothing here writes anything.
import { useEffect, useRef, useState } from 'react'
import type { HarmoniesState } from '../../types/harmonies'
import { viewW } from '../../design/simulate'
import { harmoniesSeats, watchLine, listWords } from '../../utils/harmoniesView'
import { CARD_BY_ID, SPIRIT_BY_ID } from '../../data/harmoniesCards'
import { Sheet, TopStrip, IconButton, SecondaryButton, DangerButton } from '../../design/components'
import { C, T, chalkA } from '../../design/tokens'
import { GameFrame } from '../../components/harmonies/Layout'
import { HexBoard, MiniBoard } from '../../components/harmonies/HexBoard'
import type { SpaceMark } from '../../components/harmonies/HexBoard'
import { PlayerStrip, SupplyBoard, CardRow, HeldRow, WatchTray, Notice } from '../../components/harmonies/Table'
import type { HeldView } from '../../components/harmonies/Table'
import { AnimalCard, SpiritCard } from '../../components/harmonies/Cards'
import { HowToPlay, ScoringReference } from '../../components/harmonies/Help'
import { BoardSheet, ScoresSheet } from '../HarmoniesGameScreen'
import { useFollow } from './follow'
import { watchLabel } from '../../components/WatchChip'

const pageWidth = () => Math.min(480, typeof window !== 'undefined' ? viewW() : 375)

type SheetState = { kind: 'card'; cardId: string } | { kind: 'board' } | { kind: 'finished' } | { kind: 'menu' } | { kind: 'scores' } | { kind: 'scoring' } | { kind: 'rules' }

export function HarmoniesWatch({ st, watchers, onLeave, onTable }: { st: HarmoniesState; code: string; watchers: number; onLeave: () => void; onTable: () => void }) {
  const live = st.phase === 'playing' || st.phase === 'lastRound'
  const { shown, following, onPick, follow } = useFollow(live ? st.turn : undefined, st.seatOrder)
  const [sheet, setSheet] = useState<SheetState | null>(null)
  const [landed, setLanded] = useState<number | null>(null)

  const turnPlayer = st.players[st.turn]
  const watched = st.players[shown]
  const onTurnSeat = live && shown === st.turn

  // a token landing on the board being watched drops into place
  const placed = st.hand?.placed ?? []
  const before = useRef(placed.length)
  useEffect(() => {
    const last = placed[placed.length - 1]
    if (placed.length > before.current && onTurnSeat && last != null && last >= 0) setLanded(last)
    before.current = placed.length
    // the count going up is what it answers
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placed.length])

  if (!watched) return null

  const seats = harmoniesSeats(st, '', { scores: st.runningScores })
  const turnSeat = seats.find(s => s.id === st.turn)
  const marks: Record<number, SpaceMark> = {}
  if (onTurnSeat) for (const i of placed) if (i >= 0) marks[i] = 'placed'
  const width = pageWidth()
  const held: HeldView[] = watched.cards.map(h => ({ card: CARD_BY_ID[h.cardId], cubesLeft: h.cubesLeft, match: false })).filter(h => h.card)
  const phaseLabel = st.phase === 'lastRound' ? 'Last round' : `Turn ${st.round + 1}`

  const lastRound = st.phase === 'lastRound' && st.endTrigger
  const notice = lastRound
    ? { text: `Last round. ${st.endTrigger!.why === 'bag' ? 'The bag is empty.' : `${st.players[st.endTrigger!.by]?.name ?? 'Someone'} has two spaces left.`}` }
    : live && turnPlayer && turnPlayer.connected === false ? { text: `${turnPlayer.name} is away. Waiting for them.` } : null

  const tray = following && turnSeat && turnPlayer
    ? <WatchTray seat={turnSeat} line={watchLine(st)} onOpen={() => setSheet({ kind: 'board' })}
        board={<MiniBoard side={st.side} board={turnPlayer.board} s={st.side === 'A' ? 5 : 4.5} />} />
    : (
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 56 }}>
        <div role="status" style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ ...T.lead, color: C.chalk, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{watched.name}’s board</span>
          <span style={{ ...T.small, color: chalkA(0.75), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {live && turnPlayer ? `${turnPlayer.name} is playing` : 'The game is over'}
          </span>
        </div>
        {live && <div style={{ flex: 'none' }}><SecondaryButton compact label="Follow turn" icon="eye" onClick={follow} style={{ width: 'auto', minWidth: 0, padding: '0 16px' }} /></div>}
      </div>
    )

  const card = sheet?.kind === 'card' ? CARD_BY_ID[sheet.cardId] : null
  return (
    <>
      <GameFrame
        side={st.side}
        yourTurn={false} minHex={18} maxHex={46}
        top={<TopStrip phase={phaseLabel} right={<IconButton icon="sliders" label="Menu: scores, rules, table, stop watching" onClick={() => setSheet({ kind: 'menu' })} />} />}
        players={<PlayerStrip seats={seats} scores={st.runningScores} selected={shown} onOpen={onPick} />}
        notice={notice ? v => <Notice icon="clock" variant={v} label={notice.text}>{notice.text}</Notice> : undefined}
        supply={dish => <SupplyBoard supply={st.supply} bagCount={st.bagCount} width={width} dishMax={dish} taken={st.hand?.spot} />}
        row={v => <CardRow cards={st.row.map(id => (id ? CARD_BY_ID[id] ?? null : null))} width={width} variant={v} onOpen={id => setSheet({ kind: 'card', cardId: id })} />}
        board={s => (
          <HexBoard side={st.side} board={watched.board} s={s} marks={marks} label={`${watched.name}’s board`}
            spaceClass={onTurnSeat && landed != null ? { [landed]: 'pg-hm-land' } : undefined} />
        )}
        held={v => (
          <HeldRow variant={v} held={held} finished={watched.finished.map(id => CARD_BY_ID[id]).filter(Boolean)}
            onOpen={id => setSheet({ kind: 'card', cardId: id })} onFinished={() => setSheet({ kind: 'finished' })} />
        )}
        tray={tray}
      />

      {card && (
        <Sheet title={card.name} onClose={() => setSheet(null)}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, paddingTop: 8 }}>
            {SPIRIT_BY_ID[card.id]
              ? <SpiritCard spirit={SPIRIT_BY_ID[card.id]} size="large" />
              : <AnimalCard card={card} size="large" cubesLeft={watched.cards.find(c => c.cardId === card.id)?.cubesLeft} />}
            <p style={{ ...T.small, color: C.smoke, margin: 0, textAlign: 'center' }}>
              {st.row.includes(card.id) ? 'In the row, to be taken on a turn.' : `On ${watched.name}’s table.`}
            </p>
          </div>
        </Sheet>
      )}
      {sheet?.kind === 'board' && (
        <BoardSheet st={st} seats={seats} playerId={shown} myId="" onPick={id => { onPick(id); setSheet({ kind: 'board' }) }} onClose={() => setSheet(null)} />
      )}
      {sheet?.kind === 'finished' && (
        <Sheet title="Finished cards" onClose={() => setSheet(null)}>
          {watched.finished.length === 0
            ? <p style={{ ...T.small, color: C.smoke, margin: 0 }}>No finished cards yet.</p>
            : <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, paddingTop: 8 }}>
                {watched.finished.map(id => CARD_BY_ID[id] && <AnimalCard key={id} card={CARD_BY_ID[id]} size="held" cubesLeft={0} />)}
              </div>}
        </Sheet>
      )}
      {sheet?.kind === 'menu' && (
        <Sheet title="Watching" onClose={() => setSheet(null)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 8 }}>
            <p style={{ ...T.small, color: C.smoke, margin: '0 0 4px' }}>
              {watchLabel({ watchers: Math.max(1, watchers), off: false })}. You follow whoever is playing; tap a player to look at their board.
            </p>
            {(st.runningScores || st.phase === 'ended') && <SecondaryButton label="What scores here" onClick={() => setSheet({ kind: 'scores' })} />}
            <SecondaryButton label="Scoring" onClick={() => setSheet({ kind: 'scoring' })} />
            <SecondaryButton icon="book" label="How to play" onClick={() => setSheet({ kind: 'rules' })} />
            <SecondaryButton label="Scores and what happened" onClick={() => { setSheet(null); onTable() }} />
            <p style={{ ...T.small, color: C.smoke, margin: '6px 0 0' }}>
              Side {st.side} ({st.side === 'A' ? 'rivers' : 'islands'}) · Running scores {st.runningScores ? 'shown' : 'hidden'}
            </p>
            <DangerButton compact label="Stop watching" onClick={onLeave} />
          </div>
        </Sheet>
      )}
      {sheet?.kind === 'scores' && <ScoresSheet st={st} playerId={shown} title={`What scores for ${watched.name}`} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'scoring' && <Sheet title="Scoring" onClose={() => setSheet(null)}><ScoringReference side={st.side} spirits={st.spirits} /></Sheet>}
      {sheet?.kind === 'rules' && <Sheet title="How to play" onClose={() => setSheet(null)}><HowToPlay side={st.side} /></Sheet>}
      <span className="pg-sr">{listWords(seats.map(s => s.name))}</span>
    </>
  )
}
