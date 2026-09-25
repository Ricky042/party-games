import { T, chalkA } from '../tokens'
import { Icon } from '../icons'
import type { IconName } from '../icons'
import { useGameTheme } from '../theme'

export type HudItem = 'myCard' | 'allRoles' | 'rules' | 'settings'

const ITEMS: { id: HudItem; icon: IconName; label: string }[] = [
  { id: 'myCard',   icon: 'card',    label: 'My card' },
  { id: 'allRoles', icon: 'roles',   label: 'All roles' },
  { id: 'rules',    icon: 'book',    label: 'Rules' },
  { id: 'settings', icon: 'sliders', label: 'Settings' },
]

/** In-game bottom bar: 56 + safe area. Active item gets accent icon/label and a 2 px accent bar on top. */
export function HUD({
  active, onSelect, hide,
}: {
  active?: HudItem | null
  onSelect: (item: HudItem) => void
  /** Items a game doesn't use (e.g. no role list). */
  hide?: HudItem[]
}) {
  const { lamp, lightsDown } = useGameTheme()
  return (
    <nav
      aria-label="Game menu"
      style={{
        flex: 'none', display: 'flex',
        background: lightsDown ? lamp.night : lamp.hud,
        borderTop: `1px solid ${chalkA(0.08)}`,
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {ITEMS.filter(i => !hide?.includes(i.id)).map(item => {
        const on = active === item.id
        const color = on ? lamp.accent : chalkA(0.72)
        return (
          <button
            key={item.id}
            type="button"
            className="pg-focus"
            onClick={() => onSelect(item.id)}
            aria-pressed={on}
            style={{
              flex: 1, height: 56, position: 'relative', background: 'transparent',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3,
              color, touchAction: 'manipulation',
            }}
          >
            {on && <span style={{ position: 'absolute', top: 0, left: '28%', right: '28%', height: 2, background: lamp.accent }} />}
            <Icon name={item.icon} size={22} />
            <span style={{ ...T.label, fontSize: 12, lineHeight: '14px', fontWeight: 560 }}>{item.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
