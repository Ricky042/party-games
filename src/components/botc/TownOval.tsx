import type { CSSProperties, ReactNode } from 'react'
import type { GameState } from '../../types/game'
import { SeatingOval, Token } from '../../design/components'
import type { SeatRender } from '../../design/components'
import { initialsFor } from '../../design/utils'

/**
 * Clocktower's town square: every player on the seating oval in seat order, the viewer at
 * bottom centre. Tokens show you / dead (face down) / ghost vote / nominated / selected.
 * `selectable` ids are tappable; `dyingIds` turn face down in order at dawn.
 */
export function TownOval({
  gs, myPlayerId, center, selectable, selected = [], onToggle, nominatedIds = [], dyingIds = [], executingId, demonMark, pool, votedIds = [], line,
}: {
  gs: GameState
  myPlayerId: string
  center?: ReactNode
  selectable?: string[]
  selected?: string[]
  onToggle?: (id: string) => void
  nominatedIds?: string[]
  dyingIds?: string[]
  /** The execution moment (#11): this token turns face down */
  executingId?: string
  /** #5: this phone belongs to the Demon, so its picks get a red notch (never shown to anyone else) */
  demonMark?: boolean
  /** #2 nightfall: the pool closes to your seat; #6 dawn: it opens back to the centre */
  pool?: 'nightfall' | 'dawn' | 'quiet'
  /** The vote (#9): these players' tokens show a check */
  votedIds?: string[]
  /** The nomination line (#8, #10) */
  line?: { key: string; from: string; to: string; fade?: boolean }
}) {
  const order = (gs.seatOrder ?? Object.keys(gs.players)).filter(id => gs.players[id])
  const me = order.indexOf(myPlayerId)
  const rotated = me > 0 ? [...order.slice(me), ...order.slice(0, me)] : order
  const initials = initialsFor(rotated.map(id => gs.players[id].name))

  return (
    <SeatingOval
      center={center}
      poolClassName={pool === 'nightfall' ? 'pg-pool-to-seat' : pool === 'dawn' ? 'pg-dawn-pool' : pool === 'quiet' ? 'pg-quiet-pool' : undefined}
      line={line}
      seats={rotated.map((id, i) => {
        const p = gs.players[id]
        const canPick = !!selectable?.includes(id) && !!onToggle
        const dying = dyingIds.indexOf(id)
        // #6 dawn deaths turn face down one at a time; #11 the executed token turns face down
        const turning = dying >= 0 ? 'pg-death-in' : id === executingId ? 'pg-execute-in' : undefined
        return {
          id,
          node: ({ tokenSize }: SeatRender) => (
            <div className={turning} style={{ position: 'relative', ...(dying >= 0 ? { '--pg-death-delay': `${1200 + dying * 300}ms` } : {}) } as CSSProperties}>
            <Token
              size={tokenSize >= 44 ? 44 : 36}
              name={p.name}
              initials={initials[i]}
              you={id === myPlayerId}
              dead={!p.alive}
              ghostVote={!p.alive && !p.ghostVoteUsed}
              nominated={nominatedIds.includes(id)}
              voted={votedIds.includes(id)}
              selected={selected.includes(id)}
              onClick={canPick ? () => onToggle!(id) : undefined}
            />
            {selected.includes(id) && (
              // #4: a Chalk ring draws round the chosen token (#5: plus a red notch on the Demon's phone)
              <span aria-hidden key={`pick-${id}`} style={{ position: 'absolute', left: '50%', top: 0, width: tokenSize, height: tokenSize, transform: 'translateX(-50%)', pointerEvents: 'none' }}>
                <svg width={tokenSize + 16} height={tokenSize + 16} viewBox={`0 0 ${tokenSize + 16} ${tokenSize + 16}`} style={{ position: 'absolute', left: -8, top: -8, overflow: 'visible' }}>
                  <circle className="pg-choice-ring" pathLength={100} cx={tokenSize / 2 + 8} cy={tokenSize / 2 + 8} r={tokenSize / 2 + 6}
                    fill="none" stroke="#F3F0E7" strokeWidth={2} transform={`rotate(-90 ${tokenSize / 2 + 8} ${tokenSize / 2 + 8})`} />
                  {demonMark && (
                    <circle className="pg-demon-arc" pathLength={100} cx={tokenSize / 2 + 8} cy={tokenSize / 2 + 8} r={tokenSize / 2 + 6}
                      fill="none" stroke="#FF7062" strokeWidth={3} transform={`rotate(-97 ${tokenSize / 2 + 8} ${tokenSize / 2 + 8})`} />
                  )}
                </svg>
                {demonMark && (
                  <span className="pg-demon-notch" style={{ position: 'absolute', left: '50%', top: -10, width: 4, height: 9, marginLeft: -2, borderRadius: 2, background: '#FF7062' }} />
                )}
              </span>
            )}
            </div>
          ),
        }
      })}
    />
  )
}
