import type { CSSProperties, ReactNode } from 'react'
import type { GameState } from '../../types/game'
import { SeatingOval, Token } from '../../design/components'
import { initialsFor } from '../../design/utils'

/**
 * Clocktower's town square: every player on the seating oval in seat order, the viewer at
 * bottom centre. Tokens show you / dead (face down) / ghost vote / nominated / selected.
 * `selectable` ids are tappable; `dyingIds` turn face down in order at dawn.
 */
export function TownOval({
  gs, myPlayerId, center, selectable, selected = [], onToggle, nominatedIds = [], dyingIds = [],
}: {
  gs: GameState
  myPlayerId: string
  center?: ReactNode
  selectable?: string[]
  selected?: string[]
  onToggle?: (id: string) => void
  nominatedIds?: string[]
  dyingIds?: string[]
}) {
  const order = (gs.seatOrder ?? Object.keys(gs.players)).filter(id => gs.players[id])
  const me = order.indexOf(myPlayerId)
  const rotated = me > 0 ? [...order.slice(me), ...order.slice(0, me)] : order
  const initials = initialsFor(rotated.map(id => gs.players[id].name))

  // Keep the circle compact: capped in size, and only as big as the player count needs
  // (15 seats still get enough room for their names).
  const n = rotated.length
  const maxHeight = n <= 8 ? 300 : n <= 12 ? 340 : 380
  const maxWidth = n <= 12 ? 330 : 375

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    <div style={{ width: '100%', maxWidth, height: '100%', maxHeight, display: 'flex' }}>
    <SeatingOval
      center={center}
      seats={rotated.map((id, i) => {
        const p = gs.players[id]
        const canPick = !!selectable?.includes(id) && !!onToggle
        const dying = dyingIds.indexOf(id)
        return {
          id,
          node: (
            <Token
              name={p.name}
              initials={initials[i]}
              you={id === myPlayerId}
              dead={!p.alive}
              ghostVote={!p.alive && !p.ghostVoteUsed}
              nominated={nominatedIds.includes(id)}
              selected={selected.includes(id)}
              onClick={canPick ? () => onToggle!(id) : undefined}
              className={dying >= 0 ? 'pg-face-up' : undefined}
              style={dying >= 0 ? ({ '--i': dying + 2 } as CSSProperties) : undefined}
            />
          ),
        }
      })}
    />
    </div>
    </div>
  )
}
