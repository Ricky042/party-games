// Shared visual primitives for "What On Earth Are You Talking About?" — its own pulp
// comic-book sub-brand (Bungee/Baloo 2/Space Mono), distinct from the rest of the app.
// See design_handoff_party_games/HANDOFF_whatonearth.md for the full visual spec.
import { WOEGameState, WOETeamId, WOE_TRACK_LENGTH, WOE_TEAM_LABELS } from '../types/whatOnEarth'

export const WOE_FONT_DISPLAY = '"Bungee", cursive'
export const WOE_FONT_BODY = '"Baloo 2", sans-serif'
export const WOE_FONT_MONO = '"Space Mono", monospace'

export const WOE = {
  green: '#8cff3e',
  greenDeep: '#4ccb1f',
  magenta: '#ff2fb0',
  magentaDeep: '#c21a86',
  blue: '#3fa9f5',
  bgBase: '#070c08',
  bgAlien: '#0c0713',
  ink: '#050a06',
  conceptGold: '#f0dca0',
}

export const WOE_TEAM_UI_COLORS: Record<WOETeamId, string> = { A: WOE.green, B: WOE.blue }

// A rotated "stuck-on sticker" pill badge — HOST, team tags, PARTY MODE, ABDUCTION ROUND!, etc.
export function ComicBadge({ label, bg, color = '#0c0212', rotate = -2, fontSize = 10, style }: {
  label: string; bg: string; color?: string; rotate?: number; fontSize?: number; style?: React.CSSProperties
}) {
  return (
    <span className="woe-comicb" style={{
      display: 'inline-block', padding: '5px 14px', borderRadius: 20, background: bg,
      transform: `rotate(${rotate}deg)`, fontFamily: WOE_FONT_DISPLAY, fontSize, color,
      whiteSpace: 'nowrap', ...style,
    }}>
      {label}
    </span>
  )
}

// Hand-built flying saucer (dome + body), used instead of relying only on emoji.
export function FlyingSaucer({ domeColor, domeColorDeep, hover = true }: {
  domeColor: string; domeColorDeep: string; hover?: boolean
}) {
  return (
    <div className={hover ? 'woe-hover' : ''} style={{ position: 'relative', width: 88, height: 60, flexShrink: 0 }}>
      <div style={{ position: 'absolute', left: 14, top: 26, width: 60, height: 22, borderRadius: '50%', background: 'linear-gradient(180deg,#d6dde6,#9aa4b2)', border: '3px solid #050a06' }} />
      <div style={{ position: 'absolute', left: 29, top: 8, width: 30, height: 22, borderRadius: '50% 50% 0 0', background: `linear-gradient(180deg, ${domeColor}, ${domeColorDeep})`, border: '3px solid #050a06', borderBottom: 'none' }} />
      <div style={{ position: 'absolute', left: 40, top: 14, width: 8, height: 8, borderRadius: '50%', background: '#0c0212' }} />
    </div>
  )
}

// The big gradient comic-bordered CTA button (START GAME / READY / PLAY AGAIN / etc.)
export function WoeCTA({ label, onClick, disabled, fontSize = 15 }: {
  label: string; onClick?: () => void; disabled?: boolean; fontSize?: number
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="woe-comicb w-full touch-manipulation active:scale-[.97] transition-transform"
      style={{
        height: 54, borderRadius: 14,
        background: disabled ? 'rgba(140,255,62,.25)' : 'linear-gradient(145deg,#a6ff5e,#4ccb1f)',
        color: disabled ? 'rgba(12,2,18,.4)' : '#0c0212',
        fontFamily: WOE_FONT_DISPLAY, fontSize, border: '3px solid #050a06',
      }}
    >
      {label}
    </button>
  )
}

// Quadrant colors — Q1/Q3/Q4 named in the physical rules ("Quadrant 1 (Green)", "Quadrant 3
// (Yellow)", "Quadrant 4 (The Red Zone)"); Q2 is unnamed there, so orange fills the gap for a
// natural green→orange→yellow→red progression toward "danger."
const WOE_QUADRANT_COLORS = ['#8cff3e', '#ffa63f', '#f5d742', '#ef4444']

// Full circular Orbit Tracker — the main character moment for whoever's team is playing.
export function OrbitTracker({ gs }: { gs: WOEGameState }) {
  const teams = gs.teams!
  const R = 80, CX = 95, CY = 95
  const angleFor = (i: number) => (-90 + (i % 16) * (360 / 16)) * (Math.PI / 180)
  const posFor = (i: number) => ({ x: CX + R * Math.cos(angleFor(i)), y: CY + R * Math.sin(angleFor(i)) })
  const posA = posFor(Math.min(teams.A.position, WOE_TRACK_LENGTH))
  const posB = posFor(Math.min(teams.B.position, WOE_TRACK_LENGTH))
  const polarPt = (angleDeg: number, r: number) => {
    const rad = (angleDeg - 90) * (Math.PI / 180)
    return { x: CX + r * Math.cos(rad), y: CY + r * Math.sin(rad) }
  }

  return (
    <div style={{ width: '100%', borderRadius: 16, padding: 12, background: 'rgba(255,255,255,.03)', border: '2px solid rgba(140,255,62,.18)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 6 }}>Orbit Tracker</p>
      <div style={{ position: 'relative', width: 150, height: 150 }}>
        <svg width="150" height="150" viewBox="0 0 190 190">
          <circle cx={CX} cy={CY} r={R} fill="none" stroke="#050a06" strokeWidth={17} />
          {[0, 1, 2, 3].map(q => {
            const p0 = polarPt(q * 90, R), p1 = polarPt((q + 1) * 90, R)
            return <path key={q}
              d={`M ${p0.x} ${p0.y} A ${R} ${R} 0 0 1 ${p1.x} ${p1.y}`}
              fill="none" stroke={WOE_QUADRANT_COLORS[q]} strokeOpacity={0.55} strokeWidth={13} strokeLinecap="butt" />
          })}
          {[0, 4, 8, 12].map(i => {
            const a = angleFor(i)
            return <line key={i}
              x1={CX + (R - 12) * Math.cos(a)} y1={CY + (R - 12) * Math.sin(a)}
              x2={CX + (R + 12) * Math.cos(a)} y2={CY + (R + 12) * Math.sin(a)}
              stroke="#050a06" strokeWidth={4} />
          })}
          {Array.from({ length: 16 }).map((_, i) => {
            const { x, y } = posFor(i)
            const boundary = i % 4 === 0
            return <circle key={i} cx={x} cy={y} r={boundary ? 3.5 : 3} fill={boundary ? WOE.green : 'rgba(255,255,255,.4)'} />
          })}
          <text x={CX} y={7} textAnchor="middle" fontSize={9} fontWeight={700} fill={WOE.green} fontFamily="Baloo 2, sans-serif">START</text>
          <circle cx={posA.x} cy={posA.y} r={10} fill={WOE.green} stroke="#050a06" strokeWidth={2.5} />
          <text x={posA.x} y={posA.y + 3.5} textAnchor="middle" fontSize={10} fontWeight={700} fill="#0c0212" fontFamily="Baloo 2, sans-serif">G</text>
          <circle cx={posB.x} cy={posB.y} r={10} fill={WOE.blue} stroke="#050a06" strokeWidth={2.5} />
          <text x={posB.x} y={posB.y + 3.5} textAnchor="middle" fontSize={10} fontWeight={700} fill="#0c0212" fontFamily="Baloo 2, sans-serif">B</text>
          <circle cx={CX} cy={CY} r={46} fill="#0a1a0d" stroke="#050a06" strokeWidth={3} />
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
          <span style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 11, color: WOE.green }}>
            🟢 {teams.A.position >= WOE_TRACK_LENGTH ? `+${teams.A.position - WOE_TRACK_LENGTH}` : `${teams.A.position}/16`}
          </span>
          <span style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 11, color: WOE.blue }}>
            🔵 {teams.B.position >= WOE_TRACK_LENGTH ? `+${teams.B.position - WOE_TRACK_LENGTH}` : `${teams.B.position}/16`}
          </span>
        </div>
      </div>
    </div>
  )
}

// Compact dual-progress-bar tracker — used on secondary/spectating screens where the full
// circular board would be too much visual weight.
export function CompactOrbitTracker({ gs }: { gs: WOEGameState }) {
  const teams = gs.teams!
  return (
    <div style={{ width: '100%', borderRadius: 16, padding: 14, background: 'rgba(255,255,255,.03)', border: '2px solid rgba(140,255,62,.14)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>Orbit Tracker</p>
      <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
        {(['A', 'B'] as WOETeamId[]).map(tid => {
          const team = teams[tid]
          const pct = Math.min(100, Math.round((team.position / WOE_TRACK_LENGTH) * 100))
          const color = WOE_TEAM_UI_COLORS[tid]
          return (
            <div key={tid} style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '47%' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 10, height: 10, borderRadius: '50%', background: color, flexShrink: 0, border: '2px solid #050a06' }} />
                <span style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 11, color, textTransform: 'uppercase' }}>{WOE_TEAM_LABELS[tid]}</span>
              </div>
              <div style={{ height: 9, borderRadius: 4, background: 'rgba(255,255,255,.06)', border: '1.5px solid #050a06' }}>
                <div style={{ width: `${pct}%`, height: 9, borderRadius: 4, background: color }} />
              </div>
              <span style={{ fontFamily: WOE_FONT_BODY, fontSize: 10, color: 'rgba(136,120,168,.65)' }}>
                {team.position >= WOE_TRACK_LENGTH ? `+${team.position - WOE_TRACK_LENGTH} past Start` : `${team.position} / 16`}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
