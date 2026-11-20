// The Science tab: seven pillars (the six symbols of the cards and the Law token), each lit in your colour, theirs or
// both, with how many of it each of you has; then the progress tokens on the board and the ones each city owns.
// Tapping any token opens the token reader (`onToken`). Six different symbols win.
import type { ProgressToken, Science } from '../../../types/duel'
import type { CitySummary } from '../view'
import { PROGRESS } from '../../../data/duelCards'
import { isvg, TOK } from './gen/kit.js'

const SYMBOLS: { s: Science; mark: string; name: string }[] = [
  { s: 'wheel', mark: 'wheel', name: 'Wheel' }, { s: 'quill', mark: 'quill', name: 'Quill' }, { s: 'mortar', mark: 'mortar', name: 'Mortar' },
  { s: 'sundial', mark: 'sundial', name: 'Sundial' }, { s: 'astrolabe', mark: 'compass', name: 'Compass' }, { s: 'plumb', mark: 'trowel', name: 'Trowel' },
  { s: 'law', mark: 'scales', name: 'Law' },
]
const ME = '#ffb74d', OPP = '#8fc4ff', BOTH = '#f1e6d4'

const svg = (html: string) => ({ dangerouslySetInnerHTML: { __html: html } })

/** How many of each symbol a city has. */
export const symbolCounts = (c: CitySummary): Record<string, number> => {
  const out: Record<string, number> = {}
  for (const s of c.science) out[s] = (out[s] ?? 0) + 1
  return out
}

function Token({ t, size, onToken, dim }: { t: ProgressToken; size: number; onToken?: (id: string) => void; dim?: boolean }) {
  return (
    <button type="button" className="pg-focus" onClick={onToken ? () => onToken(t.id) : undefined} aria-label={`Progress token: ${t.name}. Read it`}
      style={{ width: Math.max(44, size), minHeight: 44, padding: 0, border: 0, background: 'none', color: 'var(--ink)', cursor: 'pointer', touchAction: 'manipulation', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, opacity: dim ? 0.6 : 1 }}>
      <span style={{ width: size, height: size, borderRadius: '50%', background: 'rgba(255,200,130,.14)', boxShadow: 'inset 0 0 0 1.5px var(--accent)', display: 'grid', placeItems: 'center' }}>
        <span style={{ display: 'contents' }} {...svg(isvg(t.id, Math.round(size * 0.62), '#ffe3ae', '#1a1040'))} />
      </span>
      <span style={{ font: '600 9.5px var(--fb)', letterSpacing: '.02em', color: 'var(--ink2)', maxWidth: 62, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{TOK[t.id]?.[0] ?? t.name}</span>
    </button>
  )
}

export function ScienceTab({ W, H, you, them, board, onToken }: {
  W: number; H: number; you: CitySummary; them: CitySummary; board: ProgressToken[]; onToken?: (id: string) => void
}) {
  const mine = symbolCounts(you), theirs = symbolCounts(them)
  const dMe = new Set(you.science).size, dThem = new Set(them.science).size
  const owned = (c: CitySummary) => c.progress.map(id => PROGRESS[id]).filter(Boolean) as ProgressToken[]
  const short = H < 420
  const panelH = (short ? 118 : 138)
  const headH = 40
  const colH = Math.max(110, H - headH - panelH - 16)
  const cw = (W - 24) / SYMBOLS.length
  const tok = short ? 34 : 40
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', left: 12, right: 12, top: 4, height: headH, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, borderRadius: 14, background: 'var(--bar)', border: '1px solid var(--line)', backdropFilter: 'blur(8px)' }}>
        <span style={{ font: '800 24px var(--fd)', color: OPP }}>{dThem}</span>
        <span style={{ font: '600 10px var(--fb)', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--ink2)', textAlign: 'center', lineHeight: 1.3 }}>vs<br />six symbols win</span>
        <span style={{ font: '800 24px var(--fd)', color: ME }}>{dMe}</span>
      </div>
      <div style={{ position: 'absolute', left: 12, right: 12, top: headH + 10, height: colH, display: 'flex', gap: 0 }} role="group" aria-label="Science symbols, each city's count">
        {SYMBOLS.map(({ s, mark, name }) => {
          const m = mine[s] ?? 0, o = theirs[s] ?? 0, has = m || o
          const c = m && o ? BOTH : m ? ME : o ? OPP : '#6a5870'
          return (
            <div key={s} style={{ width: cw, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', padding: '0 2px' }}>
              <div style={{ width: '100%', height: has ? '100%' : '58%', position: 'relative', borderRadius: '3px 3px 0 0', background: `${c}${has ? '55' : '22'}`, boxShadow: `inset 0 0 0 2px ${c}${has ? '' : '88'}`, borderTop: `7px solid ${c}`, display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 8, gap: 4, overflow: 'hidden' }}>
                <span style={{ width: Math.min(cw - 8, 40), height: Math.min(cw - 8, 40), borderRadius: '50%', background: '#12141cd0', boxShadow: `inset 0 0 0 1.5px ${c}`, display: 'grid', placeItems: 'center', flex: 'none' }}>
                  <span style={{ display: 'contents' }} {...svg(isvg(mark, Math.min(cw - 18, 26), has ? '#f3f4f7' : '#8c8399', '#12141c'))} />
                </span>
                <span style={{ font: '600 9px var(--fb)', color: has ? 'var(--ink)' : 'var(--ink2)', letterSpacing: '.02em' }}>{name}</span>
              </div>
              <div style={{ display: 'flex', gap: 2, marginTop: 3, height: 18, alignItems: 'center' }} aria-label={`${name}: you ${m}, ${them.name} ${o}`}>
                <span style={{ minWidth: 17, height: 17, borderRadius: 9, display: 'grid', placeItems: 'center', font: '800 10px var(--fb)', background: o ? OPP : 'transparent', color: o ? '#0d1420' : 'var(--ink2)', boxShadow: o ? undefined : `inset 0 0 0 1px ${OPP}66` }}>{o}</span>
                <span style={{ minWidth: 17, height: 17, borderRadius: 9, display: 'grid', placeItems: 'center', font: '800 10px var(--fb)', background: m ? ME : 'transparent', color: m ? '#241400' : 'var(--ink2)', boxShadow: m ? undefined : `inset 0 0 0 1px ${ME}66` }}>{m}</span>
              </div>
            </div>
          )
        })}
      </div>
      <div style={{ position: 'absolute', left: 12, right: 12, bottom: 4, height: panelH, padding: '8px 10px', borderRadius: 16, background: 'var(--bar)', border: '1px solid var(--line)', backdropFilter: 'blur(8px)', display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ font: '700 10px var(--fb)', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--ink2)' }}>Progress tokens</div>
        <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'flex-start', minHeight: tok + 14 }}>
          {board.length ? board.map(t => <Token key={t.id} t={t} size={tok} onToken={onToken} />)
            : <span style={{ font: '500 12px var(--fb)', color: 'var(--ink2)', alignSelf: 'center' }}>None left on the board.</span>}
        </div>
        <div style={{ display: 'flex', gap: 10, fontSize: 11, color: 'var(--ink2)', alignItems: 'center', flexWrap: 'wrap' }}>
          {([[you, 'You', ME], [them, them.name, OPP]] as const).map(([c, label, col]) => (
            <span key={label} style={{ display: 'flex', alignItems: 'center', gap: 5, flex: '1 1 40%', minWidth: 0 }}>
              <b style={{ color: col, font: '700 10px var(--fb)', letterSpacing: '.08em', textTransform: 'uppercase' }}>{label}</b>
              {owned(c).length ? owned(c).map(t => (
                <button key={t.id} type="button" className="pg-focus" onClick={onToken ? () => onToken(t.id) : undefined} aria-label={`${label}: ${t.name}. Read it`}
                  style={{ width: 44, height: 44, margin: '-8px -6px', padding: 0, border: 0, background: 'none', display: 'grid', placeItems: 'center', cursor: 'pointer', touchAction: 'manipulation' }}>
                  <span style={{ width: 28, height: 28, borderRadius: '50%', boxShadow: `inset 0 0 0 1.5px ${col}`, display: 'grid', placeItems: 'center' }}>
                    <span style={{ display: 'contents' }} {...svg(isvg(t.id, 18, '#ffe3ae', '#1a1040'))} />
                  </span>
                </button>
              )) : <span>none yet</span>}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
