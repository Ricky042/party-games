import { PLAYER_COLORS } from './shared'
import { Player } from '../types/game'

interface Props {
  players: Record<string, Player>
  seatOrder: string[]
  onBlockId?: string | null
  activeNomId?: string | null
  activeNominatorId?: string | null
}

export function TownSquare({ players, seatOrder, onBlockId, activeNomId, activeNominatorId }: Props) {
  const n = seatOrder.length
  if (n < 2) return null

  const size = 300
  const cx = size / 2, cy = size / 2
  const radius = n <= 7 ? 90 : n <= 10 ? 98 : 106
  const tokenR = 14

  return (
    <div className="w-full flex justify-center py-1">
      <svg viewBox={`0 0 ${size} ${size}`} style={{ width: '100%', maxWidth: 310, maxHeight: 250 }}>
        {seatOrder.map((id, i) => {
          const angle = (i / n) * 2 * Math.PI - Math.PI / 2
          const x = cx + radius * Math.cos(angle)
          const y = cy + radius * Math.sin(angle)
          const p = players[id]
          if (!p) return null

          const color  = PLAYER_COLORS[i % PLAYER_COLORS.length]
          const isDead = !p.alive
          const isOnBlock  = id === onBlockId
          const isNominated = id === activeNomId && !isOnBlock
          const isNominator = id === activeNominatorId
          const initial    = (p.name?.[0] ?? '?').toUpperCase()
          const shortName  = p.name?.length > 8 ? p.name.slice(0, 7) + '…' : (p.name ?? '?')

          return (
            <g key={id} opacity={isDead ? 0.4 : 1}>
              {/* Red dashed = on the block */}
              {isOnBlock && (
                <circle cx={x} cy={y} r={tokenR + 5} fill="none" stroke="#ef4444" strokeWidth={2} strokeDasharray="4 2" />
              )}
              {/* Gold ring = nominated */}
              {isNominated && (
                <circle cx={x} cy={y} r={tokenR + 4} fill="none" stroke="#c9a84c" strokeWidth={1.5} />
              )}
              {/* Faint gold = nominator */}
              {isNominator && (
                <circle cx={x} cy={y} r={tokenR + 3} fill="none" stroke="rgba(201,168,76,.3)" strokeWidth={1} />
              )}
              {/* Token */}
              <circle cx={x} cy={y} r={tokenR}
                fill={isDead ? '#1c1828' : color}
                stroke={isDead ? 'rgba(136,120,168,.18)' : 'none'}
              />
              {/* Initial or death cross */}
              <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="middle"
                fontSize={11} fontWeight="bold"
                fill={isDead ? '#6b5f8a' : 'white'}>
                {isDead ? '✝' : initial}
              </text>
              {/* Name */}
              <text x={x} y={y + tokenR + 9} textAnchor="middle"
                fontSize={7} fill={isDead ? '#3d3554' : '#c9a84c'}>
                {shortName}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
