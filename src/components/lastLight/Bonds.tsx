// A Bond's socket: a lantern ring that fills with each player's light as the team does what it asks. Met this round,
// it burns (it breaks at the reveal); broken in an earlier round, it is a spent ring with a tick. ONE (one player
// must do it alone) is marked by a single figure.
import type { LlBond, LlPlayer } from '../../types/lastLight'
import type { BondRead } from '../../utils/lastLight/bonds'
import { bondLight, bondName, F, LL, seatLight } from './llLook'

const R = 26, C = 2 * Math.PI * R

/** The single-figure mark of a ONE Bond. */
function OneMark({ color }: { color: string }) {
  return (
    <svg width="10" height="12" viewBox="0 0 10 12" aria-hidden style={{ flex: 'none' }}>
      <circle cx="5" cy="3" r="2.4" fill={color} />
      <path d="M1 12c0-3 1.8-5 4-5s4 2 4 5z" fill={color} />
    </svg>
  )
}

export function Socket({ bond, read, broken, players, size = 64, onPress, active }: {
  bond: LlBond; read: BondRead; broken: boolean; players: LlPlayer[]; size?: number; onPress?: () => void; active?: boolean
}) {
  const light = bondLight(bond)
  const need = Math.max(1, read.need)
  // each player's part, in seat order, as arcs round the ring (ONE: only the best player's)
  let at = 0
  const best = bond.who === 'one' ? players.reduce<LlPlayer | null>((b, p) => (!b || (read.by[p.id] ?? 0) > (read.by[b.id] ?? 0) ? p : b), null) : null
  const arcs = broken ? [] : players.flatMap(p => {
    if (best && p !== best) return []
    const part = Math.min(read.by[p.id] ?? 0, need - at)
    if (part <= 0) return []
    const a = { from: at / need, len: part / need, color: seatLight(p.seatIndex) }
    at += part
    return [a]
  })
  // RAID's earlier rounds, poured in already: the Bond's own light under the players'
  const carried = bond.k === 'raid' ? Math.min(1, (read.value - Object.values(read.by).reduce((a, n) => a + n, 0)) / need) : 0
  const met = read.met && !broken
  const label = `${bondName(bond)}${bond.who === 'one' ? ', one of you alone' : ''}: ${broken ? 'broken' : `${read.value} of ${read.need}${met ? ', met' : ''}`}`
  return (
    <button type="button" className="ll-press" onClick={onPress} aria-label={label}
      style={{ width: size, flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, opacity: broken ? 0.62 : 1 }}>
      <svg width={size} height={size} viewBox="0 0 64 64" className={met ? 'll-met' : undefined} style={{ ['--ll-glow' as string]: light, overflow: 'visible' }} aria-hidden>
        <circle cx="32" cy="32" r={R + 5} fill={active ? 'rgba(243,235,255,.10)' : 'rgba(8,6,15,.62)'} />
        <circle cx="32" cy="32" r={R} fill="none" stroke="rgba(243,235,255,.14)" strokeWidth="5" />
        <g transform="rotate(-90 32 32)">
          {carried > 0 && <circle cx="32" cy="32" r={R} fill="none" stroke={light} strokeOpacity=".55" strokeWidth="5" strokeDasharray={`${carried * C} ${C}`} />}
          {arcs.map((a, i) => (
            <circle key={i} className="ll-arc" cx="32" cy="32" r={R} fill="none" stroke={a.color} strokeWidth="5"
              strokeDasharray={`${Math.max(0, a.len * C - 1.5)} ${C}`} strokeDashoffset={-(a.from + carried) * C} />
          ))}
          {(met || broken) && <circle cx="32" cy="32" r={R} fill="none" stroke={light} strokeWidth={broken ? 3 : 5} strokeOpacity={broken ? 0.5 : 1} />}
        </g>
        {/* the socket's Corps pip on a colour Bond */}
        {bond.k === 'light' && <circle cx="32" cy="5.5" r="4" fill={light} stroke="#08060f" strokeWidth="1.5" />}
        {broken
          ? <path d="M22 33l7 7 13-15" fill="none" stroke={light} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          : (
            <text x="32" y="38" textAnchor="middle" fontFamily={F.num} fontWeight="700" fontSize={read.value >= 10 || read.need >= 10 ? 15 : 18} fill={met ? light : LL.ink}>
              {Math.min(read.value, 99)}<tspan fill={LL.dim} fontSize="11">/{read.need}</tspan>
            </text>
          )}
      </svg>
      <span style={{ display: 'flex', alignItems: 'center', gap: 3, maxWidth: size + 8, fontFamily: F.num, fontWeight: 700, fontSize: 11, letterSpacing: '.06em', color: met ? light : LL.ink, whiteSpace: 'nowrap', overflow: 'hidden' }}>
        {bond.who === 'one' && <OneMark color={met ? light : LL.dim} />}
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{bondName(bond)}</span>
      </span>
    </button>
  )
}
