import type { BotcScript, RoleId } from '../../types/game'
import { ROLES, getRoleArrays } from '../../data/roles'
import { C, T, chalkA } from '../../design/tokens'
import { Sheet, Medallion, SecondaryButton } from '../../design/components'

const GROUPS: { key: 'townsfolk' | 'outsiders' | 'minions' | 'demons'; label: string }[] = [
  { key: 'townsfolk', label: 'Townsfolk' },
  { key: 'outsiders', label: 'Outsiders' },
  { key: 'minions', label: 'Minions' },
  { key: 'demons', label: 'Demons' },
]

/**
 * "What do you think Priya is?": the script's characters as medallion tiles. Picking one sets your
 * private guess (it replaces their initials on their token); "Clear guess" removes it.
 */
export function RoleGuessSheet({ name, script, current, onPick, onClose }: {
  name: string
  script: BotcScript
  current?: RoleId
  onPick: (role: RoleId | null) => void
  onClose: () => void
}) {
  const roles = getRoleArrays(script)
  return (
    <Sheet title={`What do you think ${name} is?`} onClose={onClose}>
      <p style={{ ...T.small, color: C.smoke, margin: '2px 0 4px' }}>Only you see this. It shows on their token until you change it.</p>
      {GROUPS.map(g => (
        <div key={g.key}>
          <div style={{ ...T.small, fontWeight: 600, color: C.smoke, margin: '12px 0 6px' }}>{g.label}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(72px, 1fr))', gap: 6 }}>
            {(roles[g.key] as RoleId[]).map(id => {
              const on = id === current
              return (
                <button key={id} type="button" className="pg-focus" aria-pressed={on}
                  onClick={() => { onPick(id); onClose() }}
                  style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '8px 2px', minHeight: 44,
                    borderRadius: 10, background: on ? chalkA(0.14) : 'transparent',
                    boxShadow: on ? `inset 0 0 0 2px ${C.chalk}` : undefined, touchAction: 'manipulation',
                  }}>
                  <Medallion roleId={id} size={34} surface={script === 'prey' ? 'prey' : 'day'} />
                  <span style={{ ...T.small, fontWeight: 600, lineHeight: '16px', color: C.chalk, textAlign: 'center', overflowWrap: 'anywhere' }}>
                    {ROLES[id].name}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
      {current && (
        <div style={{ margin: '16px 0 4px' }}>
          <SecondaryButton compact label="Clear guess" onClick={() => { onPick(null); onClose() }} />
        </div>
      )}
    </Sheet>
  )
}
