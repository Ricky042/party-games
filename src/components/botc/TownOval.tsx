import type { CSSProperties, ReactNode } from 'react'
import type { GameState } from '../../types/game'
import { SeatingOval, Token, PickMark } from '../../design/components'
import type { SeatRender } from '../../design/components'
import { initialsFor } from '../../design/utils'
import { useRoleGuesses } from '../../utils/roleGuesses'
import { useEvilTeammates } from '../../utils/evilTeam'
import { useLongPress } from './useLongPress'

/**
 * Clocktower's town square, by day: every player on the seating oval in seat order, the viewer at
 * bottom centre. Tokens show you / dead (face down) / ghost vote / nominated / selected.
 * `selectable` ids are tappable.
 *
 * Round 6: night and dawn no longer use the circle (they use the seating plan, components/botc/Night.tsx),
 * so the night-only props are gone: `pool` ('nightfall' | 'dawn' | 'quiet'), `dyingIds` and `demonMark`.
 * The pick ring is the shared <PickMark> (design/components/SeatingPlan.tsx).
 */
export function TownOval({
  gs, myPlayerId, center, selectable, selected = [], onToggle, nominatedIds = [], executingId, votedIds = [], line, onGuess,
}: {
  gs: GameState
  myPlayerId: string
  center?: ReactNode
  selectable?: string[]
  selected?: string[]
  onToggle?: (id: string) => void
  nominatedIds?: string[]
  /** The execution moment (#11): this token turns face down */
  executingId?: string
  /** The vote (#9): these players' tokens show a check */
  votedIds?: string[]
  /** The nomination line (#8, #10) */
  line?: { key: string; from: string; to: string; fade?: boolean }
  /** Hold a token (not your own) to set your private guess at their role */
  onGuess?: (id: string) => void
}) {
  const { guesses } = useRoleGuesses(gs.roomCode, myPlayerId)
  const mates = useEvilTeammates(gs, myPlayerId)
  const hold = useLongPress(onGuess)
  const order = (gs.seatOrder ?? Object.keys(gs.players)).filter(id => gs.players[id])
  const me = order.indexOf(myPlayerId)
  const rotated = me > 0 ? [...order.slice(me), ...order.slice(0, me)] : order
  const initials = initialsFor(rotated.map(id => gs.players[id].name))

  return (
    <SeatingOval
      center={center}
      line={line}
      seats={rotated.map((id, i) => {
        const p = gs.players[id]
        const canPick = !!selectable?.includes(id) && !!onToggle
        // #11 the executed token turns face down
        const turning = id === executingId ? 'pg-execute-in' : undefined
        return {
          id,
          node: ({ tokenSize }: SeatRender) => (
            <div data-botc={`seat:${id}`} className={turning} {...(id !== myPlayerId ? hold(id) : {})}
              style={{ position: 'relative', WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' } as CSSProperties}>
              <Token
                size={tokenSize >= 44 ? 44 : 36}
                name={p.name}
                initials={initials[i]}
                you={id === myPlayerId}
                dead={!p.alive}
                ghostVote={!p.alive && !p.ghostVoteUsed}
                nominated={nominatedIds.includes(id)}
                voted={votedIds.includes(id)}
              guess={id === myPlayerId ? undefined : guesses[id]}
                evilMate={mates[id]}
                selected={selected.includes(id)}
                onClick={canPick ? () => onToggle!(id) : undefined}
              />
              {selected.includes(id) && <PickMark key={`pick-${id}`} size={tokenSize} />}
            </div>
          ),
        }
      })}
    />
  )
}
