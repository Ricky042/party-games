import { T, chalkA, CLOCKTOWER } from '../tokens'
import { Icon } from '../icons'
import type { IconName } from '../icons'
import { useGameTheme } from '../theme'

export type HudItem = 'myCard' | 'allRoles' | 'rules' | 'gameLog' | 'settings'

const ALL_ITEMS: Record<HudItem, { icon: IconName; label: string }> = {
  myCard:   { icon: 'card',    label: 'My card' },
  allRoles: { icon: 'roles',   label: 'All roles' },
  rules:    { icon: 'book',    label: 'Rules' },
  gameLog:  { icon: 'book',    label: 'Game log' },
  settings: { icon: 'sliders', label: 'Settings' },
}
const DEFAULT_ITEMS: HudItem[] = ['myCard', 'allRoles', 'rules', 'settings']

/** In-game bottom bar: 56 + safe area. Active item gets accent icon/label and a 2 px accent bar on top. */
export function HUD({
  active, onSelect, hide, items = DEFAULT_ITEMS,
}: {
  active?: HudItem | null
  onSelect: (item: HudItem) => void
  /** Which items, in order (default: My card, All roles, Rules, Settings). */
  items?: HudItem[]
  /** Items a game doesn't use (e.g. no role list). */
  hide?: HudItem[]
}) {
  const { lamp, lightsDown } = useGameTheme()
  return (
    <nav
      aria-label="Game menu"
      style={{
        flex: 'none', display: 'flex',
        background: lamp.display === 'cinzel' ? CLOCKTOWER.hud : lightsDown ? lamp.night : lamp.hud,
        borderTop: `1px solid ${lamp.display === 'cinzel' ? CLOCKTOWER.brassHair : chalkA(0.08)}`,
        paddingBottom: 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))',
      }}
    >
      {items.filter(id => !hide?.includes(id)).map(id => ({ id, ...ALL_ITEMS[id] })).map(item => {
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
