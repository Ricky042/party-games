import { C, T, chalkA } from '../tokens'
import { Icon } from '../icons'
import { IconButton } from './Buttons'

/**
 * Developer-only strip pinned to the top in Solo test mode: 44 tall, #1D1A17, hatched
 * left edge so it's never mistaken for game UI. Flask, "Playing as", then seat chips.
 * Page content keeps its existing calc(44px + var(--pg-safe-top, env(safe-area-inset-top, 0px))) offset.
 */
export function SoloStrip({
  players, activeId, onSelect, onExit,
}: {
  players: { id: string; name: string }[]
  activeId: string | null
  onSelect: (id: string) => void
  onExit?: () => void
}) {
  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 50, background: '#1D1A17',
      paddingTop: 'var(--pg-safe-top, env(safe-area-inset-top, 0px))',
    }}>
      <div style={{ height: 44, display: 'flex', alignItems: 'center', gap: 8, position: 'relative', padding: onExit ? '0 0 0 20px' : '0 12px 0 20px', overflow: 'hidden' }}>
        <span style={{
          position: 'absolute', left: 0, top: 0, bottom: 0, width: 8,
          background: 'repeating-linear-gradient(135deg, rgba(176,170,160,.55) 0 5px, transparent 5px 10px)',
        }} />
        <Icon name="flask" size={18} color={C.smoke} />
        <span style={{ ...T.small, color: C.smoke, flex: 'none' }}>Playing as</span>
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none', flex: 1, minWidth: 0 }}>
          {players.map(p => {
            const on = p.id === activeId
            return (
              <button
                key={p.id}
                type="button"
                className="pg-focus"
                aria-pressed={on}
                onClick={() => onSelect(p.id)}
                style={{
                  height: 28, padding: '0 10px', borderRadius: 14, flex: 'none',
                  display: 'inline-flex', alignItems: 'center',
                  background: on ? C.chalk : 'transparent', border: `1px solid ${chalkA(0.35)}`,
                  ...T.small, fontWeight: 560, color: on ? C.ink : C.chalk, whiteSpace: 'nowrap',
                }}
              >
                {p.name}
              </button>
            )
          })}
        </div>
        {onExit && <IconButton icon="leave" label="Leave solo test" secondary onClick={onExit} />}
      </div>
    </div>
  )
}
