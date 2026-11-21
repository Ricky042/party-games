// The Cities tab in the mockup's look (`DIR_A.cities` over the night skyline `bgAlex`, the tab's own backdrop): their
// city above, yours below, the lit skyline between. Each city is a row of towers by card colour (one height unit for
// both, so they compare; windows lit by card, the count in a badge on the foot), four Wonders each with its own icon,
// short name and what it still costs (built ones glow gold), and the progress tokens it holds beside its name.
// Tapping a city opens it (`onCity`: the city view); tapping a Wonder reads it (`onWonder`).
import type { CSSProperties } from 'react'
import type { CardColour, Resource } from '../../../types/duel'
import type { CitySummary } from '../view'
import { PROGRESS, WONDERS } from '../../../data/duelCards'
import { emblemSvg, toneVars, wonderTone } from './ids'
import { isvg, CT } from './gen/kit.js'

const ORDER: CardColour[] = ['brown', 'grey', 'yellow', 'blue', 'green', 'red', 'purple']
const ME = '#ffd58a', OPP = '#d9b6f0'
const RCOL: Record<Resource, string> = { wood: '#e0a867', clay: '#ee8a68', stone: '#d8d2c8', glass: '#8fe6e6', papyrus: '#cfe08e' }
const colour = (c: CardColour): string => (CT.col as Record<string, string>)[c] ?? '#777'
const html = (s: string) => ({ dangerouslySetInnerHTML: { __html: s } })

/** What an unbuilt Wonder costs its owner in coins now (resources they must buy, plus its printed coins): `coins` 0 reads "Free",
 *  and `afford` false (the owner can't pay) paints the chip red. A Wonder with no entry gets no chip. */
export interface WonderCoin { coins: number; afford: boolean }
/** Per Wonder id, for each city. */
export interface WonderCoins { you?: Record<string, WonderCoin>; them?: Record<string, WonderCoin> }

const WH = 96 // height of a city's Wonder row

/** The coin chip under an unbuilt Wonder: "4", or "Free", red when the owner is short. */
function CoinChip({ c }: { c: WonderCoin }) {
  const free = c.coins <= 0, red = !c.afford
  return (
    <span aria-label={free ? 'Costs no coins' : `${c.coins} coins${red ? ', too many for them now' : ''}`}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 3, height: 15, padding: '0 6px', borderRadius: 8, font: '800 9.5px system-ui', letterSpacing: '.02em', color: red ? '#ffb0a0' : '#2b1230', background: red ? 'rgba(160,40,30,.75)' : '#ffd58a', boxShadow: red ? 'inset 0 0 0 1px #ff8a7a' : undefined }}>
      {!free && <span style={{ display: 'contents' }} {...html(isvg('coin', 10, red ? '#ffb0a0' : '#7a4a00', '#0004'))} />}{free ? 'Free' : c.coins}
    </span>
  )
}

/** What a Wonder still needs, as small icons with a count where it is more than one. */
function CostRow({ cost }: { cost: Resource[] }) {
  const n: Partial<Record<Resource, number>> = {}
  cost.forEach(r => { n[r] = (n[r] ?? 0) + 1 })
  return (
    <span style={{ display: 'flex', gap: 4, alignItems: 'center', justifyContent: 'center', height: 14 }}>
      {(Object.keys(n) as Resource[]).map(r => (
        <span key={r} style={{ display: 'inline-flex', alignItems: 'center', gap: 1, font: '800 10px system-ui', color: '#ffe8b8' }}>
          <span style={{ display: 'contents' }} {...html(isvg(r, 12, RCOL[r], '#0007'))} />{(n[r] ?? 0) > 1 ? n[r] : ''}
        </span>
      ))}
    </span>
  )
}

function Wonders({ city, onWonder, coins }: { city: CitySummary; onWonder?: (id: string) => void; coins?: Record<string, WonderCoin> }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', height: WH, flex: 'none' }}>
      {city.wonders.map(w => {
        const wonder = WONDERS[w.id]
        const state = w.built ? 'built' : w.out ? 'out' : 'open'
        const tone = wonderTone(w.id)
        return (
          <button key={w.id} type="button" data-sfx="read" className="pg-focus" onClick={e => { e.stopPropagation(); onWonder?.(w.id) }}
            aria-label={`${wonder?.name ?? w.id}: ${state === 'built' ? 'built' : state === 'out' ? 'will not be built' : 'not yet built'}. Read it`}
            style={{ ...toneVars(w.id), flex: 1, minWidth: 0, minHeight: 44, padding: 0, border: 0, background: 'none', color: '#fbeed8', cursor: 'pointer', touchAction: 'manipulation', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, opacity: state === 'out' ? 0.45 : 1 }}>
            <span style={{ width: 40, height: 40, borderRadius: '50%', display: 'grid', placeItems: 'center', flex: 'none',
              background: state === 'built' ? `radial-gradient(circle at 50% 35%, color-mix(in srgb, ${tone.k} 55%, #fff4d0), ${tone.k})` : 'linear-gradient(180deg, var(--b1), var(--b2))', border: state === 'built' ? '2px solid #fff0c0' : `1.5px dashed color-mix(in srgb, ${tone.k} 60%, transparent)`,
              boxShadow: state === 'built' ? `0 0 16px 4px color-mix(in srgb, ${tone.k} 65%, transparent)` : undefined }}>
              <span style={{ display: 'block', width: 26, height: 26, color: state === 'built' ? '#2a1636' : tone.k }} aria-hidden {...html(emblemSvg(w.id, 2.6))} />
            </span>
            <span style={{ font: '700 9px/1.1 system-ui', letterSpacing: '.02em', color: state === 'built' ? '#ffe3ae' : `color-mix(in srgb, ${tone.k} 40%, #e8dcf4)`, textAlign: 'center', maxWidth: '92%', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', textShadow: '0 1px 3px #000c' }}>
              {wonder?.name.replace(/^The /, '') ?? ''}
            </span>
            {state === 'built' ? <span style={{ font: '700 8.5px system-ui', letterSpacing: '.12em', color: '#ffe3ae', height: 14 }}>BUILT</span>
              : state === 'out' ? <span style={{ font: '700 8.5px system-ui', letterSpacing: '.1em', color: '#d6c8ea', height: 14 }}>OUT</span>
              : <><CostRow cost={wonder?.cost ?? []} />{coins?.[w.id] && <CoinChip c={coins[w.id]} />}</>}
          </button>
        )
      })}
    </div>
  )
}

function Towers({ city, W, h, most }: { city: CitySummary; W: number; h: number; most: number }) {
  const tw = (W - 28) / ORDER.length - 6
  const base = h - 14, u = Math.max(6, Math.min(34, (base - 20) / most))
  let s = `<rect x="8" y="${base}" width="${W - 16}" height="9" rx="3" fill="#150a1e"/><rect x="8" y="${base}" width="${W - 16}" height="2" fill="#ffcf8a" opacity=".6"/>`
  ORDER.forEach((c, i) => {
    const n = city.colours[c] ?? 0, x = 14 + i * (tw + 6), th = Math.max(8, n * u + 8), col = colour(c)
    s += `<g><rect x="${x}" y="${base - th}" width="${tw}" height="${th}" fill="${col}"/><rect x="${x + tw * 0.62}" y="${base - th}" width="${tw * 0.38}" height="${th}" fill="#12061c" opacity=".3"/>`
    for (let k = 0; k < 3; k++) s += `<rect x="${x + k * (tw - 6) / 2}" y="${base - th - 5}" width="6" height="6" fill="${col}"/>`
    for (let r = 0; r < n; r++) s += `<rect x="${x + tw * 0.3}" y="${base - th + 8 + r * u}" width="${tw * 0.2}" height="${Math.min(10, u * 0.5)}" rx="2" fill="#fff2b8" opacity=".85"/>`
    s += `<circle cx="${x + tw / 2}" cy="${base - 4}" r="11" fill="#12061c" stroke="${col}" stroke-width="2"/><text x="${x + tw / 2}" y="${base}" text-anchor="middle" font-size="12.5" font-weight="800" fill="${n ? '#fff0d0' : '#8c7590'}">${n}</text></g>`
  })
  return <svg width={W} height={h} viewBox={`0 0 ${W} ${h}`} style={{ display: 'block', flex: 'none' }} aria-hidden dangerouslySetInnerHTML={{ __html: s }} />
}

function Half({ city, side, W, h, most, onCity, onWonder, coins }: { city: CitySummary; side: 'you' | 'them'; W: number; h: number; most: number; onCity?: () => void; onWonder?: (id: string) => void; coins?: Record<string, WonderCoin> }) {
  const accent = side === 'you' ? ME : OPP
  const name = side === 'you' ? 'You' : city.name
  const tokens = city.progress.map(id => PROGRESS[id]).filter(Boolean)
  const labelH = 22
  const towersH = h - WH - labelH - 2
  const label = (
    <div style={{ height: labelH, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: side === 'you' ? 'flex-start' : 'flex-end', gap: 6, padding: '0 8px', font: '700 11px system-ui', letterSpacing: '.16em', textTransform: 'uppercase', color: accent, textShadow: '0 1px 4px #000c' }}>
      {name}
      <span style={{ fontWeight: 500, letterSpacing: '.08em', opacity: 0.8 }}>open city ›</span>
      {tokens.map(t => (
        <span key={t.id} title={`${t.name} (progress token)`} role="img" aria-label={`Progress token: ${t.name}`} style={{ width: 20, height: 20, borderRadius: '50%', boxShadow: `inset 0 0 0 1.5px ${accent}`, background: '#1a1228cc', display: 'grid', placeItems: 'center' }}>
          <span style={{ display: 'contents' }} {...html(isvg(t.id, 12, '#ffe3ae', '#1a1040'))} />
        </span>
      ))}
    </div>
  )
  const panel: CSSProperties = { height: h, display: 'flex', flexDirection: 'column', cursor: onCity ? 'pointer' : undefined, touchAction: 'manipulation', borderRadius: 14 }
  const wonders = <Wonders city={city} onWonder={onWonder} coins={coins} />
  const towers = <Towers city={city} W={W} h={towersH} most={most} />
  return (
    <div role={onCity ? 'button' : undefined} data-sfx="cityOpen" tabIndex={onCity ? 0 : undefined} aria-label={`${name}: open the city`} onClick={onCity} onKeyDown={e => { if (onCity && (e.key === 'Enter' || e.key === ' ')) onCity() }} className="pg-focus" style={panel}>
      {side === 'them' ? <>{wonders}{towers}{label}</> : <>{label}{towers}{wonders}</>}
    </div>
  )
}

export function CitiesTab({ W, H, you, them, onCity, onWonder, wonderCoins }: { W: number; H: number; you: CitySummary; them: CitySummary; onCity?: (who: 'you' | 'them') => void; onWonder?: (id: string) => void; wonderCoins?: WonderCoins }) {
  const gap = 4, h = Math.floor((H - gap) / 2)
  const most = Math.max(4, ...ORDER.map(c => Math.max(you.colours[c] ?? 0, them.colours[c] ?? 0)))
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', gap, padding: 0 }}>
      <Half city={them} side="them" W={W} h={h} most={most} onCity={onCity ? () => onCity('them') : undefined} onWonder={onWonder} coins={wonderCoins?.them} />
      <Half city={you} side="you" W={W} h={h} most={most} onCity={onCity ? () => onCity('you') : undefined} onWonder={onWonder} coins={wonderCoins?.you} />
    </div>
  )
}
