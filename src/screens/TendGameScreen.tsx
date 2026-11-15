// Tend's play screen: the task choice, then the sheets (field, ledger, cargo) in the farm ledger look (components/tend/Play.tsx). Every mark goes through the
// engine and is saved as this player's own sheet; Finish round flips the guide card, and the host turns the round once
// everyone has finished. (docs/games/tend.md)
import { useMemo, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { ConfirmRoomExit } from '../components/shared'
import { TendPlay } from '../components/tend/Play'
import { advanceRound, chooseTasks, everyoneDone, finishRound, setSheet } from '../utils/tend/tendLogic'
import { normalizeSheet } from '../utils/tend/tendSheet'
import { seasonOf } from '../utils/tend/tendRound'
import type { TendSheet } from '../types/tend'

type GameHook = ReturnType<typeof useGame>

export function TendGameScreen({ game }: { game: GameHook }) {
  const st = game.tendGameState
  const me = game.tendMyPlayer
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const sheet = useMemo(() => normalizeSheet(me?.sheet), [me?.sheet])
  if (!st || !st.table || !me) return null
  const amHost = game.tendAmHost
  const round = st.table.round
  const done = me.doneRound >= round
  const doneCount = st.seatOrder.filter((id) => (st.players[id]?.doneRound ?? 0) >= round).length
  const myId = me.id
  return (
    <>
      <TendPlay
        round={Math.min(round, 12)} season={seasonOf(st.table)} sheet={sheet} done={done} amHost={amHost}
        faceUp={st.table.faceUp} picks={me.picks ?? []} onPick={(ids) => { void game.tendMove((s) => chooseTasks(s, myId, ids)) }}
        allDone={everyoneDone(st)} doneCount={doneCount} seatCount={st.seatOrder.length}
        onSheet={(next: TendSheet) => { void game.tendMove((s) => setSheet(s, myId, next)) }}
        onFinish={() => { void game.tendMove((s) => finishRound(s, myId)) }}
        onNext={() => { void game.tendMove((s) => advanceRound(s)) }}
        onExit={() => setConfirming(amHost ? 'close' : 'leave')} exitLabel={amHost ? 'Close' : 'Leave'}
      />
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? game.closeRoom() : game.leaveGame()) }} />
      )}
    </>
  )
}
