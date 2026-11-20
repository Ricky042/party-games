// The War tab: the military track as a winding road between the two capitals (the mockup's war page), your capital at
// the bottom, theirs at the top. The pawn's pole stands on its step, the conquest tokens sit on the road, and a caption
// says how many shields from a capital. Drawn from the real pawn and tokens (positive is towards their capital).
import { memo } from 'react'
import type { CSSProperties } from 'react'
import { roadT, warWords } from './plan'

const STEPS = Array.from({ length: 17 }, (_, i) => i - 8)

/** A point on the road for t in 0…1 (0 their capital, 1 yours) in a W × H place. */
export function roadAt(W: number, H: number, t: number) {
  const top = 72, bottom = 34, amp = Math.min(W * 0.27, 110)
  return { x: W / 2 + amp * Math.sin(t * Math.PI * 3), y: top + t * (H - top - bottom) }
}

function Castle({ x, y, w, lit, wall }: { x: number; y: number; w: number; lit: string; wall: string }) {
  const h = w * 0.8
  return (
    <g transform={`translate(${x - w / 2} ${y - h})`}>
      <path d={`M0 ${h}V${h * 0.35}h${w * 0.14}v${-h * 0.12}h${w * 0.12}v${h * 0.12}h${w * 0.1}v${-h * 0.35}h${w * 0.04}v${-h * 0.18}l${w * 0.12}${h * 0.1}l${w * 0.12}${-h * 0.1}v${h * 0.18}h${w * 0.04}v${h * 0.35}h${w * 0.1}v${-h * 0.12}h${w * 0.12}v${h * 0.12}h${w * 0.14}V${h}z`} fill={wall} stroke="#0008" strokeWidth={1} />
      <path d={`M${w * 0.4} ${h}V${h * 0.62}a${w * 0.1} ${w * 0.1} 0 0 1 ${w * 0.2} 0V${h}z`} fill={lit} />
      <circle cx={w / 2} cy={h * 0.7} r={w * 0.4} fill={lit} opacity={0.18} />
    </g>
  )
}

export const WarTab = memo(function WarTab({ W, H, pawn, tokens, theirName, pawnClass, pawnFrom, tokenClass, onTap }: {
  W: number; H: number; pawn: number; tokens: { at: number; coins: 2 | 5 }[]; theirName: string
  pawnClass?: string; pawnFrom?: number; tokenClass?: { at: number; className: string }
  onTap?: () => void
}) {
  const pts = Array.from({ length: 121 }, (_, i) => roadAt(W, H, i / 120))
  const line = pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const where = (d: number) => roadAt(W, H, roadT(d))
  const p = where(pawn)
  const from = pawnFrom !== undefined && pawnFrom !== pawn ? where(pawnFrom) : null
  const words = warWords(pawn, theirName)
  const captionLeft = p.x > W / 2
  const cap = { top: Math.max(8, Math.min(H - 70, p.y - 44)), [captionLeft ? 'left' : 'right']: 12 } as CSSProperties
  const you = where(-9), them = where(9)
  return (
    <div style={{ position: 'absolute', inset: 0 }} role="img" aria-label={`Military: ${words.lead}. ${words.sub}.`} onClick={onTap}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <polyline points={line} fill="none" stroke="#0b0820" strokeOpacity={0.5} strokeWidth={58} strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={line} fill="none" stroke="#3a2d5e" strokeWidth={46} strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={line} fill="none" stroke="#8c7a8c" strokeWidth={38} strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={line} fill="none" stroke="#c4ae94" strokeWidth={32} strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={line} fill="none" stroke="#f2e6d0" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="6 8" strokeLinecap="round" />
        <Castle x={them.x} y={them.y + 4} w={78} lit="#ffe08a" wall="#3d1c48" />
        <Castle x={you.x} y={you.y + 12} w={78} lit="#ffb050" wall="#2a1440" />
        {STEPS.map(d => {
          const q = where(d), major = d === 0 || d % 3 === 0
          return <circle key={d} cx={q.x} cy={q.y} r={major ? 5.5 : 3.5} fill={d === 0 ? '#ffd58a' : major ? '#fbeed8' : '#fbeed8aa'} stroke="#2b1230" strokeWidth={1.2} />
        })}
      </svg>
      {tokens.map(t => {
        const q = where(t.at + Math.sign(t.at))
        const cls = tokenClass && tokenClass.at === t.at ? tokenClass.className : undefined
        return (
          <span key={t.at} style={{ position: 'absolute', left: q.x - 14, top: q.y - 14, width: 28, height: 28 }}>
            <span className={cls} style={{ display: 'grid', placeItems: 'center', width: 28, height: 28, borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #ffe08a, #d9a21e)', boxShadow: '0 0 0 2px #7a4d0a, 0 2px 8px #000a', font: '800 14px Georgia, serif', color: '#3a2204' }}>{t.coins}</span>
          </span>
        )
      })}
      <span style={{ position: 'absolute', left: p.x - 12, top: p.y - 36, width: 26, height: 38, zIndex: 3 }}>
        <span className={pawnClass ? 'pg-7w-pawn2' : undefined}
          style={{ position: 'absolute', inset: 0, ['--fx' as string]: from ? `${from.x - p.x}px` : '0px', ['--fy' as string]: from ? `${from.y - p.y}px` : '0px', filter: 'drop-shadow(0 3px 4px #000a)' } as CSSProperties}>
          <svg width={26} height={38} viewBox="0 0 22 32" aria-hidden><path d="M10 2v28" stroke="#2A1210" strokeWidth={2.6} strokeLinecap="round" /><path d="M11 3h10l-3 5 3 5H11z" fill="#e5503a" stroke="#2A1210" strokeWidth={1.4} strokeLinejoin="round" /></svg>
        </span>
      </span>
      <div style={{ position: 'absolute', ...cap, maxWidth: Math.max(120, W / 2 - 52), padding: '7px 11px', borderRadius: 14, background: 'var(--bar)', border: '1px solid var(--line)', backdropFilter: 'blur(8px)', pointerEvents: 'none' }}>
        <div style={{ font: '700 20px var(--fd)', color: words.danger ? '#ff8f7a' : 'var(--accent)', lineHeight: 1.1 }}>{words.lead}</div>
        <div style={{ font: '600 10px var(--fb)', letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--ink2)', marginTop: 3, lineHeight: 1.25 }}>{words.sub}</div>
      </div>
      <div style={{ position: 'absolute', left: 12, top: 8, font: '700 10px var(--fb)', letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--ink2)', textShadow: '0 1px 4px #000c' }}>{theirName}<br /><span style={{ fontWeight: 500, opacity: 0.85 }}>falls at +9</span></div>
      <div style={{ position: 'absolute', right: 12, bottom: 8, textAlign: 'right', font: '700 10px var(--fb)', letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--ink2)', textShadow: '0 1px 4px #000c' }}>You<br /><span style={{ fontWeight: 500, opacity: 0.85 }}>fall at −9</span></div>
    </div>
  )
})
