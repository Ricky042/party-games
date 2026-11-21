// The Science tab in the mockup's look (`scienceL`): a temple pediment with both cities' symbol counts and "six symbols
// win", pillars (one per science symbol, and Law, the seventh the progress token gives) lit in your colour, theirs or
// both, round icons at the top of each, a lettered disc per city under it, and the progress tokens in a panel below
// with an owner badge on the ones a city holds. Tapping any token opens the token reader (`onToken`). The painted
// hillside behind is the tab's own backdrop (`TabBackdrop`).
import { useEffect, useState } from 'react'
import type { ProgressToken, Science } from '../../../types/duel'
import type { CitySummary } from '../view'
import { PROGRESS } from '../../../data/duelCards'
import { icon, isvg, TOK } from './gen/kit.js'

const SYMBOLS: { s: Science; mark: string; name: string }[] = [
  { s: 'wheel', mark: 'wheel', name: 'Wheel' }, { s: 'quill', mark: 'quill', name: 'Quill' }, { s: 'mortar', mark: 'mortar', name: 'Mortar' },
  { s: 'sundial', mark: 'sundial', name: 'Sundial' }, { s: 'astrolabe', mark: 'compass', name: 'Compass' }, { s: 'plumb', mark: 'trowel', name: 'Trowel' },
  { s: 'law', mark: 'scales', name: 'Law' },
]
const ME = '#ffbe5c', OPP = '#9fe0ff', BOTH = '#f1e6d4', MEINK = '#2b1230', OPPINK = '#14263a', PANEL = '#2a1636', INK = '#fbeed8', INK2 = '#d6b497', MUTE = '#8c7590'

/** How many of each symbol a city has. */
export const symbolCounts = (c: CitySummary): Record<string, number> => {
  const out: Record<string, number> = {}
  for (const s of c.science) out[s] = (out[s] ?? 0) + 1
  return out
}

const html = (s: string) => ({ dangerouslySetInnerHTML: { __html: s } })
const initial = (n: string) => (n.trim()[0] ?? '?').toUpperCase()

/** A lettered disc for a city, filled when it has the symbol; a small count when it has more than one. */
function Disc({ who, letter, n, label, pop }: { who: 'me' | 'opp'; letter: string; n: number; label: string; pop?: boolean }) {
  const c = who === 'me' ? ME : OPP, k = who === 'me' ? MEINK : OPPINK
  return (
    <span aria-label={label} style={{ position: 'relative', width: 18, height: 18, borderRadius: '50%', display: 'grid', placeItems: 'center', font: '800 10px system-ui', background: n ? c : 'transparent', color: n ? k : c, boxShadow: `inset 0 0 0 1.4px ${c}`, opacity: n ? 1 : 0.45, ...(pop ? { animation: 'pg-7w-chip-pop 480ms ease-out both' } : {}) }}>
      {letter}
      {n > 1 && <b style={{ position: 'absolute', right: -5, top: -6, minWidth: 12, height: 12, borderRadius: 6, background: '#12081c', color: c, font: '800 9px system-ui', display: 'grid', placeItems: 'center', boxShadow: `0 0 0 1px ${c}` }}>{n}</b>}
    </span>
  )
}

function Token({ t, owner, letter, w, onToken }: { t: ProgressToken; owner?: 'me' | 'opp'; letter?: string; w: number; onToken?: (id: string) => void }) {
  const r = Math.min(21, (w - 10) / 2)
  const own = owner ? (owner === 'me' ? ME : OPP) : null
  return (
    <button type="button" data-sfx="read" className="pg-focus" onClick={onToken ? () => onToken(t.id) : undefined} aria-label={`Progress token: ${t.name}${owner ? (owner === 'me' ? ', yours' : ', theirs') : ''}. Read it`}
      style={{ width: w, minHeight: 56, padding: '2px 0', border: 0, background: 'none', color: INK, cursor: 'pointer', touchAction: 'manipulation', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
      <span style={{ position: 'relative', width: r * 2, height: r * 2, borderRadius: '50%', display: 'grid', placeItems: 'center', background: own ? '#1a1228' : '#2b2012', boxShadow: `inset 0 0 0 ${own ? 2 : 1.6}px ${own ?? ME}`, opacity: own ? 0.62 : 1 }}>
        <span style={{ display: 'contents' }} {...html(isvg(t.id, Math.round(r * 1.2), own ? MUTE : '#ffd58a', '#1a1040'))} />
      </span>
      {owner && letter && <i style={{ position: 'absolute', marginTop: -2, marginLeft: r * 1.5, width: 16, height: 16, borderRadius: '50%', display: 'grid', placeItems: 'center', font: '800 9.5px system-ui', fontStyle: 'normal', background: own!, color: owner === 'me' ? MEINK : OPPINK, boxShadow: '0 0 0 1.5px #12081c' }}>{letter}</i>}
      <span style={{ font: `600 ${w < 62 ? 9 : 10}px system-ui`, color: own ? MUTE : INK, maxWidth: w, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: 1.1 }}>{TOK[t.id]?.[0] ?? t.name}</span>
    </button>
  )
}

/** A science take shown on this page: the symbol, whose it is, and when (ms after the page mounts) the card lands. The page draws the
 *  city as it was before the card; at `land` the pillar fills from its foot (the first of a symbol) or pulses twice (a pair), the chip pops. */
export interface SciPeekInfo { symbol: Science; mine: boolean; land: number }
/** Where a pillar's round icon is, in the tab's own px (TakeShow flies the card to it). */
export function pillarAt(W: number, H: number, symbol: string): { x: number; y: number; w: number; h: number } | null {
  const k = SYMBOLS.findIndex(x => x.s === symbol)
  if (k < 0) return null
  const { colTop, cw, sx } = sciGeo(W, H)
  const w = cw * 0.76, r = Math.min(w * 0.46, 22)
  return { x: sx + k * cw + cw / 2, y: colTop + 8 + r + 2, w: r * 2, h: r * 2 }
}
function sciGeo(W: number, H: number) {
  const top = 2, pedH = Math.min(86, Math.round(H * 0.17)), sx = 12, sw = W - 24, cw = sw / SYMBOLS.length
  const tokH = Math.max(96, Math.min(120, Math.round(H * 0.2)))
  const colTop = top + pedH + 18
  const colH = Math.max(100, H - colTop - tokH - 44)
  const chipsY = colTop + colH + 17
  const panelY = Math.min(chipsY + 17, H - tokH - 2)
  return { top, pedH, sx, sw, cw, tokH, colTop, colH, chipsY, panelY }
}

export function ScienceTab({ W, H, you, them, board, onToken, peek }: {
  W: number; H: number; you: CitySummary; them: CitySummary; board: ProgressToken[]; onToken?: (id: string) => void; peek?: SciPeekInfo
}) {
  // during a take the page starts as it was before the card, and is the real city from the landing on
  const [landed, setLanded] = useState(false)
  const mine = symbolCounts(you), theirs = symbolCounts(them)
  const actor = peek ? (peek.mine ? mine : theirs) : null
  const isPair = !!peek && !!actor && (actor[peek.symbol] ?? 0) >= 2
  useEffect(() => {
    if (!peek) return
    const id = window.setTimeout(() => setLanded(true), peek.land + (isPair ? 0 : 620))
    return () => window.clearTimeout(id)
  }, [peek?.land, peek?.symbol, isPair]) // eslint-disable-line react-hooks/exhaustive-deps
  const baseline = !!peek && !landed
  if (baseline && actor && !isPair) actor[peek!.symbol] = Math.max(0, (actor[peek!.symbol] ?? 1) - 1)
  const dMe = baseline && peek!.mine && !isPair ? Math.max(0, new Set(you.science).size - 1) : new Set(you.science).size
  const dThem = baseline && !peek!.mine && !isPair ? Math.max(0, new Set(them.science).size - 1) : new Set(them.science).size
  const lMe = initial(you.name || 'Y'), lThem = initial(them.name)
  const owned = (c: CitySummary) => c.progress.map(id => PROGRESS[id]).filter(Boolean) as ProgressToken[]
  const all: { t: ProgressToken; owner?: 'me' | 'opp' }[] = [
    ...board.map(t => ({ t })), ...owned(you).map(t => ({ t, owner: 'me' as const })), ...owned(them).map(t => ({ t, owner: 'opp' as const })),
  ]
  const { top, pedH, sx, sw, cw, tokH, colTop, colH, chipsY, panelY } = sciGeo(W, H)
  const tw = (W - 24 - 16) / Math.max(5, all.length)
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0, overflow: 'visible' }} role="group" aria-label="Science symbols, each city's count">
        <path d={`M${sx - 4} ${top + pedH}L${W / 2} ${top}L${W - sx + 4} ${top + pedH}Z`} fill={PANEL} fillOpacity={0.72} stroke="#fff" strokeOpacity={0.3} strokeWidth={1.5} />
        <rect x={sx - 4} y={top + pedH + 2} width={sw + 8} height={14} rx={3} fill={PANEL} fillOpacity={0.85} stroke="#fff" strokeOpacity={0.25} />
        <g textAnchor="middle" style={{ fontFamily: 'Georgia, serif' }}>
          <text x={W / 2 - 46} y={top + pedH - 20} fontSize={30} fontWeight={800} fill={OPP}>{dThem}</text>
          <text x={W / 2} y={top + pedH - 22} fontSize={12} fill={INK2}>vs</text>
          <text x={W / 2 + 46} y={top + pedH - 20} fontSize={30} fontWeight={800} fill={ME}>{dMe}</text>
          <text x={W / 2} y={top + pedH - 6} fontSize={8.5} fontWeight={700} letterSpacing={1.3} fill={INK2} style={{ fontFamily: 'system-ui' }}>SIX SYMBOLS WIN</text>
        </g>
        {SYMBOLS.map(({ s, mark, name }, k) => {
          const m = mine[s] ?? 0, o = theirs[s] ?? 0, has = m || o
          const c = m && o ? BOTH : m ? ME : o ? OPP : '#6a5870'
          const x = sx + k * cw + cw * 0.12, w = cw * 0.76, h = colH, y = colTop
          const r = Math.min(w * 0.46, 22), cy = y + 8 + r + 2
          return (
            <g key={s}>
              <rect x={x} y={y} width={w} height={h} fill="#0e0a18" fillOpacity={0.62} />
              <rect x={x} y={y} width={w} height={h} fill={c} fillOpacity={has ? 0.42 : 0.2} stroke={c} strokeOpacity={has ? 1 : 0.5} strokeWidth={2} />
              {[1, 2, 3].map(l => <line key={l} x1={x + w * l / 4} y1={y + 4} x2={x + w * l / 4} y2={y + h - 2} stroke={c} strokeOpacity={0.3} />)}
              <rect x={x - 3} y={y - 6} width={w + 6} height={8} rx={2} fill={c} fillOpacity={has ? 0.9 : 0.4} />
              <circle cx={x + w / 2} cy={cy} r={r} fill={PANEL} stroke={c} strokeOpacity={0.9} strokeWidth={1.5} />
              <g {...html(icon(mark, x + w / 2, cy, r * 1.35, has ? INK : MUTE, PANEL))} />
              <rect x={x + 2} y={cy + r + 3} width={w - 4} height={13} rx={6.5} fill="#12081c" fillOpacity={0.78} />
              <text x={x + w / 2} y={cy + r + 13} textAnchor="middle" fontSize={8.5} fontWeight={700} fill={has ? INK : INK2} style={{ fontFamily: 'system-ui' }}>{name}</text>
            </g>
          )
        })}
        <rect x={sx - 8} y={colTop + colH} width={sw + 16} height={6} fill="#fff" fillOpacity={0.2} />
        <rect x={sx - 14} y={colTop + colH + 6} width={sw + 28} height={8} fill="#fff" fillOpacity={0.12} />
      </svg>
      {SYMBOLS.map(({ s, name }, k) => (
        <div key={s} style={{ position: 'absolute', left: sx + k * cw, width: cw, top: chipsY - 9, display: 'flex', justifyContent: 'center', gap: 6 }}>
          <Disc key={'o' + (landed && !peek!.mine && peek!.symbol === s)} who="opp" letter={lThem} n={theirs[s] ?? 0} label={`${name}: ${them.name} ${theirs[s] ?? 0}`} pop={landed && !!peek && !peek.mine && peek.symbol === s} />
          <Disc key={'m' + (landed && peek!.mine && peek!.symbol === s)} who="me" letter={lMe} n={mine[s] ?? 0} label={`${name}: you ${mine[s] ?? 0}`} pop={landed && !!peek && peek.mine && peek.symbol === s} />
        </div>
      ))}
      {peek && (() => {
        // the pillar's fill and pulse are HTML on top of the drawing (transform and opacity only)
        const k = SYMBOLS.findIndex(x => x.s === peek.symbol)
        if (k < 0) return null
        const c = peek.mine ? ME : OPP
        const x = sx + k * cw + cw * 0.12, w = cw * 0.76
        const box = { position: 'absolute' as const, left: x - 3, top: colTop - 6, width: w + 6, height: colH + 6, pointerEvents: 'none' as const, ['--pc' as string]: c }
        return isPair
          ? <div aria-hidden key="pair" style={{ ...box, borderRadius: 4, boxShadow: `0 0 22px 4px ${c}, inset 0 0 0 2px ${c}`, background: `${c}33`, animation: `pg-7w-pillar-pulse 900ms ease-in-out ${peek.land}ms both` }} />
          : <div aria-hidden key="fill" style={{ ...box, borderRadius: 4, background: `linear-gradient(0deg, ${c}cc, ${c}55)`, transformOrigin: '50% 100%', animation: `pg-7w-pillar-fill 620ms cubic-bezier(.25,.8,.3,1) ${peek.land}ms both, pg-7w-pillar-out 420ms linear ${peek.land + 620}ms forwards` }} />
      })()}
      <div style={{ position: 'absolute', left: 12, right: 12, top: panelY, height: tokH, borderRadius: 16, background: 'rgba(42,22,54,.82)', border: '1px solid rgba(255,255,255,.14)', boxSizing: 'border-box', padding: '8px 8px 4px', display: 'flex', flexDirection: 'column' }}>
        <div style={{ font: '700 10px system-ui', letterSpacing: '.14em', textTransform: 'uppercase', color: INK2, padding: '0 6px' }}>Progress tokens</div>
        <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center', flex: 1, minHeight: 0 }}>
          {all.length ? all.map(({ t, owner }) => <Token key={t.id} t={t} owner={owner} letter={owner === 'me' ? lMe : owner === 'opp' ? lThem : undefined} w={Math.max(44, tw)} onToken={onToken} />)
            : <span style={{ font: '500 12px system-ui', color: INK2, alignSelf: 'center', padding: 14 }}>None left on the board.</span>}
        </div>
      </div>
    </div>
  )
}
