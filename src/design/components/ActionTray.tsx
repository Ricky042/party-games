import type { ReactNode } from 'react'
import { C, T, chalkA, CLOCKTOWER, trayEdge } from '../tokens'
import { useGameTheme } from '../theme'
import { waitingLabel } from '../utils'

/** Last block above the HUD: holds a PrimaryButton when it's your move, a WaitingTray when not. */
export function ActionTray({ children, safeBottom, yourTurn = false }: {
  children: ReactNode
  safeBottom?: boolean
  /** The game is waiting on an action only you can take (e.g. a night choice): the top edge turns your colour. */
  yourTurn?: boolean
}) {
  const { lamp, lightsDown } = useGameTheme()
  const ct = lamp.display === 'cinzel'
  return (
    <div style={{
      flex: 'none', padding: '12px 16px',
      paddingBottom: safeBottom ? 'calc(12px + var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))' : 12,
      borderTop: trayEdge(lamp, yourTurn, lightsDown),
      background: ct && lightsDown ? CLOCKTOWER.hud : undefined,
      display: 'flex', flexDirection: 'column', gap: 10,
    }}>
      {children}
    </div>
  )
}

/** Dashed tray: up to 3 mini tokens, then "Waiting for {name} and {n} others". */
export function WaitingTray({ names, initials, label }: { names: string[]; initials?: string[]; label?: string }) {
  const { lamp } = useGameTheme()
  const shown = names.slice(0, 3)
  return (
    <div
      role="status"
      style={{
        height: 56, borderRadius: 10, border: `1.5px dashed ${chalkA(0.3)}`, boxSizing: 'border-box',
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '0 14px',
      }}
    >
      {shown.length > 0 && (
        <span style={{ display: 'flex' }} aria-hidden>
          {shown.map((n, i) => (
            <span key={i} style={{
              width: 22, height: 22, borderRadius: '50%', background: lamp.raised,
              border: `1.5px solid ${chalkA(0.4)}`, boxSizing: 'border-box', marginLeft: i === 0 ? 0 : -6,
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              ...T.label, fontWeight: 650, fontSize: 9, lineHeight: 1, color: C.chalk,
            }}>
              {initials?.[i] ?? n.charAt(0).toUpperCase()}
            </span>
          ))}
        </span>
      )}
      <span style={{ ...T.label, color: C.smoke, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {label ?? waitingLabel(names)}
      </span>
    </div>
  )
}
