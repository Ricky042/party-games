// Design system shared components

// Signal-tier persistent top bar — game name (gold) · phase (muted) · right label.
export function SignalTopBar({
  game,
  phase,
  right,
  rightGold = false,
}: {
  game: string
  phase?: string
  right?: string
  rightGold?: boolean
}) {
  return (
    <div className="flex items-center px-5 pb-3 flex-shrink-0" style={{ borderBottom: '1px solid rgba(255,255,255,.06)' }}>
      <span style={{ fontFamily: '"Cinzel",serif', fontSize: 13, fontWeight: 700, letterSpacing: 2, color: '#c9a84c' }}>{game}</span>
      {phase && (
        <>
          <span style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: 'rgba(136,120,168,.5)', margin: '0 8px' }}>·</span>
          <span style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: '#8878a8', flex: 1 }}>{phase}</span>
        </>
      )}
      {!phase && <span style={{ flex: 1 }} />}
      {right && (
        <span style={{ fontFamily: '"Cinzel",serif', fontSize: 13, fontWeight: 600, color: rightGold ? '#c9a84c' : '#8878a8' }}>{right}</span>
      )}
    </div>
  )
}

function SignalIcon() {
  return (
    <svg width="17" height="12" viewBox="0 0 17 12" fill="none">
      <rect x="0"    y="9" width="3" height="3"  rx="0.5" fill="rgba(232,213,176,1)" />
      <rect x="4.5"  y="6" width="3" height="6"  rx="0.5" fill="rgba(232,213,176,1)" />
      <rect x="9"    y="3" width="3" height="9"  rx="0.5" fill="rgba(232,213,176,1)" />
      <rect x="13.5" y="0" width="3" height="12" rx="0.5" fill="rgba(232,213,176,.4)" />
    </svg>
  )
}

function BatteryIcon() {
  return (
    <svg width="25" height="12" viewBox="0 0 25 12" fill="none">
      <rect x="0.5" y="1.5" width="21" height="9" rx="2" stroke="rgba(232,213,176,.9)" strokeWidth="1" />
      <rect x="22" y="3.5" width="2.5" height="5" rx="1" fill="rgba(232,213,176,.7)" />
      <rect x="2"  y="3"   width="14" height="6" rx="1" fill="rgba(232,213,176,.9)" />
    </svg>
  )
}

export function StatusBar({ bg = '#0a0614' }: { bg?: string }) {
  return (
    <div className="flex-shrink-0 relative z-20" style={{ background: bg, paddingTop: 'env(safe-area-inset-top)' }}>
    <div className="flex items-center justify-between px-5" style={{ height: 44 }}>
      <span style={{ fontFamily: 'Georgia, serif', fontSize: 14, fontWeight: 600, color: '#e8d5b0' }}>
        9:41
      </span>
      {/* Dynamic Island */}
      <div style={{ width: 120, height: 26, background: bg, borderRadius: '0 0 16px 16px' }} />
      <div className="flex items-center gap-1.5">
        <SignalIcon />
        <span style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#e8d5b0' }}>5G</span>
        <BatteryIcon />
      </div>
    </div>
    </div>
  )
}

export function BackNav({
  label,
  right,
  onBack,
  arrowColor = 'rgba(201,168,76,.8)',
  labelColor = '#c9a84c',
}: {
  label: string
  right?: string
  onBack?: () => void
  arrowColor?: string
  labelColor?: string
}) {
  return (
    <div className="flex items-center relative z-10 flex-shrink-0" style={{ height: 40, padding: '6px 18px' }}>
      <button
        onClick={onBack}
        className="touch-manipulation"
        style={{ color: arrowColor, fontFamily: 'Georgia, serif', fontSize: 20, lineHeight: 1, minWidth: 28 }}
      >
        ←
      </button>
      <span
        className="flex-1 text-center"
        style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 12, color: labelColor, letterSpacing: 1 }}
      >
        {label}
      </span>
      {right && (
        <span style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8' }}>{right}</span>
      )}
    </div>
  )
}

export function GoldCTA({
  label,
  onClick,
  disabled = false,
  fullWidth = true,
}: {
  label: string
  onClick?: () => void
  disabled?: boolean
  fullWidth?: boolean
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`${fullWidth ? 'w-full' : ''} active:scale-[.97] transition-transform touch-manipulation select-none flex items-center justify-center`}
      style={{
        height: 52,
        borderRadius: 14,
        background: disabled ? 'rgba(201,168,76,.3)' : 'linear-gradient(145deg, #e2c97e, #c9a84c)',
        fontFamily: '"Cinzel", Georgia, serif',
        fontWeight: 700,
        fontSize: 15,
        letterSpacing: 1,
        color: '#16101f',
        boxShadow: disabled ? 'none' : '0 8px 22px rgba(201,168,76,.28)',
        opacity: disabled ? 0.55 : 1,
        border: 'none',
        cursor: disabled ? 'not-allowed' : 'pointer',
      }}
    >
      {label}
    </button>
  )
}

export const PLAYER_COLORS = [
  '#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7',
  '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16',
  '#06b6d4', '#f43f5e', '#8b5cf6', '#10b981', '#eab308',
]

export function PlayerDisk({
  color,
  initial,
  size = 44,
}: {
  color: string
  initial: string
  size?: number
}) {
  return (
    <div
      className="rounded-full flex items-center justify-center flex-shrink-0"
      style={{
        width: size,
        height: size,
        background: color,
        border: '2px solid rgba(255,255,255,.2)',
        boxShadow: `0 0 ${Math.round(size * 0.27)}px ${color}88`,
      }}
    >
      <span
        style={{
          fontFamily: '"Cinzel", Georgia, serif',
          fontWeight: 700,
          fontSize: Math.round(size * 0.3),
          color: 'white',
          lineHeight: 1,
        }}
      >
        {initial.toUpperCase()}
      </span>
    </div>
  )
}

// Common screen backgrounds
export const BG_BOTC  = 'radial-gradient(ellipse 120% 60% at 50% -8%, #1d1138 0%, #0a0614 58%)'
export const BG_SKULL = 'radial-gradient(ellipse 120% 60% at 50% -8%, #1e1a0a 0%, #0c0814 58%)'
export const BG_FA    = 'radial-gradient(ellipse 120% 60% at 50% -8%, #0a1830 0%, #060810 58%)'
export const BG_NIGHT = 'radial-gradient(ellipse 120% 80% at 50% -10%, #0e1028 0%, #060810 55%)'
export const BG_EVIL  = '#060108'
