// The Cities tab: both cities in the Nile style. Their city above, yours below, each a row of towers by card colour
// (taller with more cards, the count on its foot), four Wonders (built glows, open shows what it needs, out is dimmed)
// and the progress tokens it owns. Tapping a city opens it (`onCity`: the city view); tapping a Wonder reads it.
import type { CSSProperties } from 'react'
import type { CardColour } from '../../../types/duel'
import type { CitySummary } from '../view'
import { PROGRESS, WONDERS } from '../../../data/duelCards'
import { isvg, CT } from './gen/kit.js'

const ORDER: CardColour[] = ['brown', 'grey', 'yellow', 'blue', 'green', 'red', 'purple']
const WIC = ['pyramid', 'temple', 'tower', 'obelisk']
const svg = (html: string) => ({ dangerouslySetInnerHTML: { __html: html } })
const colour = (c: CardColour): string => (CT.col as Record<string, string>)[c] ?? '#777'

function Wonders({ city, side, onWonder }: { city: CitySummary; side: 'you' | 'them'; onWonder?: (id: string) => void }) {
  const accent = side === 'you' ? '#ffb74d' : '#8fc4ff'
  return (
    <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'flex-start', gap: 4 }}>
      {city.wonders.map((w, i) => {
        const wonder = WONDERS[w.id]
        const state = w.built ? 'built' : w.out ? 'out' : 'open'
        return (
          <button key={w.id} type="button" className="pg-focus" onClick={e => { e.stopPropagation(); onWonder?.(w.id) }} aria-label={`${wonder?.name ?? w.id}: ${state === 'built' ? 'built' : state === 'out' ? 'will not be built' : 'not yet built'}. Read it`}
            style={{ flex: 1, minWidth: 44, minHeight: 44, padding: 0, border: 0, background: 'none', color: 'var(--ink)', cursor: 'pointer', touchAction: 'manipulation', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, opacity: state === 'out' ? 0.45 : 1 }}>
            <span style={{ width: 38, height: 38, borderRadius: '50%', display: 'grid', placeItems: 'center', background: state === 'built' ? `${accent}dd` : 'rgba(20,10,30,.45)',
              boxShadow: state === 'built' ? `0 0 14px ${accent}99, inset 0 0 0 1.5px ${accent}` : `inset 0 0 0 1.5px ${accent}88`, border: state === 'open' ? `1px dashed ${accent}` : undefined }}>
              <span style={{ display: 'contents' }} {...svg(isvg(WIC[i % 4], 24, state === 'built' ? '#2b1230' : '#e8dcc8'))} />
            </span>
            <span style={{ font: '700 8.5px var(--fb)', letterSpacing: '.06em', textTransform: 'uppercase', color: state === 'built' ? accent : 'var(--ink2)', maxWidth: 70, textAlign: 'center', lineHeight: 1.15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {state === 'built' ? 'Built' : wonder?.name.replace(/^The /, '') ?? ''}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function Towers({ city, side, h }: { city: CitySummary; side: 'you' | 'them'; h: number }) {
  const present = ORDER.filter(c => (city.colours[c] ?? 0) > 0)
  const most = Math.max(4, ...present.map(c => city.colours[c] ?? 0))
  const unit = (h - 34) / most
  return (
    <div style={{ height: h, marginBottom: 12, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 5, borderBottom: '2px solid #ffffff30' }}>
      {present.map(c => {
        const n = city.colours[c] ?? 0
        const col = colour(c)
        return (
          <div key={c} aria-label={`${n} ${c}`} style={{ position: 'relative', width: 'min(46px, 12.5%)', height: 22 + n * unit, background: `linear-gradient(90deg, ${col}, ${col}cc)`, borderRadius: '3px 3px 0 0', boxShadow: 'inset 0 0 0 1px #0006, 0 -2px 8px #0005', flex: 'none' }}>
            <span style={{ position: 'absolute', left: 0, right: 0, top: 6, display: 'flex', flexDirection: 'column', gap: 5, alignItems: 'center' }}>
              {Array.from({ length: Math.min(3, Math.floor(n / 2) + 1) }, (_, i) => <i key={i} style={{ width: 6, height: 8, background: '#ffe9b0', opacity: 0.8, borderRadius: 1 }} />)}
            </span>
            <span style={{ position: 'absolute', left: '50%', bottom: -11, transform: 'translateX(-50%)', width: 22, height: 22, borderRadius: '50%', display: 'grid', placeItems: 'center', background: '#1a1228', color: '#fff', boxShadow: `0 0 0 1.5px ${col}`, font: '800 12px var(--fd)' }}>{n}</span>
          </div>
        )
      })}
      {!present.length && <span style={{ alignSelf: 'center', font: '500 12px var(--fb)', color: 'var(--ink2)' }}>{side === 'you' ? 'Nothing built yet.' : 'Nothing built yet.'}</span>}
    </div>
  )
}

function Half({ city, side, h, onCity, onWonder }: { city: CitySummary; side: 'you' | 'them'; h: number; onCity?: () => void; onWonder?: (id: string) => void }) {
  const accent = side === 'you' ? '#ffb74d' : '#8fc4ff'
  const tokens = city.progress.map(id => PROGRESS[id]).filter(Boolean)
  const wondersH = 58
  const tokH = tokens.length ? 30 : 0
  const towersH = Math.max(70, h - wondersH - tokH - 38)
  const name = side === 'you' ? 'You' : city.name
  const label = (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: side === 'you' ? 'flex-start' : 'flex-end', gap: 6, font: '700 11px var(--fb)', letterSpacing: '.14em', textTransform: 'uppercase', color: accent, height: 22 }}>
      {name} <span style={{ color: 'var(--ink2)', fontWeight: 500 }}>· open city ›</span>
    </div>
  )
  const toks = tokens.length > 0 && (
    <div style={{ display: 'flex', gap: 8, justifyContent: 'center', alignItems: 'center', height: tokH }}>
      {tokens.map(t => (
        <span key={t.id} title={t.name} style={{ width: 26, height: 26, borderRadius: '50%', boxShadow: `inset 0 0 0 1.5px ${accent}`, background: '#1a122855', display: 'grid', placeItems: 'center' }}>
          <span style={{ display: 'contents' }} {...svg(isvg(t.id, 16, '#ffe3ae', '#1a1040'))} />
        </span>
      ))}
    </div>
  )
  const panel: CSSProperties = { height: h, padding: '2px 10px 4px', borderRadius: 18, background: 'rgba(14,8,26,.42)', border: '1px solid var(--line)', backdropFilter: 'blur(4px)', cursor: onCity ? 'pointer' : undefined, display: 'flex', flexDirection: 'column', touchAction: 'manipulation' }
  return (
    <div role={onCity ? 'button' : undefined} tabIndex={onCity ? 0 : undefined} aria-label={`${name}: open the city`} onClick={onCity} onKeyDown={e => { if (onCity && (e.key === 'Enter' || e.key === ' ')) onCity() }} className="pg-focus" style={panel}>
      {side === 'them' ? <>{label}<Wonders city={city} side={side} onWonder={onWonder} />{toks}<div style={{ flex: 1 }} /><Towers city={city} side={side} h={towersH} /></>
        : <>{label}<Towers city={city} side={side} h={towersH} /><div style={{ flex: 1 }} />{toks}<Wonders city={city} side={side} onWonder={onWonder} /></>}
    </div>
  )
}

export function CitiesTab({ W, H, you, them, onCity, onWonder }: { W: number; H: number; you: CitySummary; them: CitySummary; onCity?: (who: 'you' | 'them') => void; onWonder?: (id: string) => void }) {
  const h = Math.floor((H - 6 - 6) / 2)
  void W
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', gap: 6, padding: '2px 8px 0' }}>
      <Half city={them} side="them" h={h} onCity={onCity ? () => onCity('them') : undefined} onWonder={onWonder} />
      <Half city={you} side="you" h={h} onCity={onCity ? () => onCity('you') : undefined} onWonder={onWonder} />
    </div>
  )
}
