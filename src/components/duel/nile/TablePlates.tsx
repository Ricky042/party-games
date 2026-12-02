// The table's frame in the Nile look: the sunset backdrop, the header pill, and the two player plates with the five
// resources each city makes (the mockup's `bgNile`, `.agebar`, `.pbar` and `.res`). Presentational; Play.tsx places them.
import { useId, useMemo } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import '../../../design/duel-nile.css'
import type { Age, Resource } from '../../../types/duel'
import type { CitySummary } from '../view'
import { useBox } from '../Scene'
import { bgAlex, bgNile, bgSciCalm, bgWar, isvg, seed } from './gen/kit.js'

const RES: Resource[] = ['wood', 'clay', 'stone', 'glass', 'papyrus']
const RCOL: Record<Resource, string> = { wood: '#e0a867', clay: '#ee8a68', stone: '#d8d2c8', glass: '#8fe6e6', papyrus: '#cfe08e' }
const KIND = ['dawn', 'dusk', 'night'] as const
const THEME: CSSProperties = { position: 'static', overflow: 'visible', color: 'var(--ink)' }

/** The painted Nile behind the table: dawn, dusk or night by Age. */
export function NileBackdrop({ age, className }: { age: Age; className?: string }) {
  const [ref, { w, h }] = useBox<HTMLDivElement>()
  const id = 'b' + useId().replace(/[^A-Za-z0-9]/g, '')
  const svg = useMemo(() => {
    if (!w || !h) return ''
    seed(id)
    return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice">${bgNile(KIND[age - 1], w, h, 'table')}</svg>`
  }, [age, w, h, id])
  return <div ref={ref} className={`w7n ${className ?? ''}`} style={{ pointerEvents: 'none' }}><div style={{ position: 'absolute', inset: 0 }} dangerouslySetInnerHTML={{ __html: svg }} /></div>
}

/** A tab's own backdrop, as the mockup paints it: the war page's flat navy dusk, the science hillside, the night city, and for Cards the dusk Nile (a quiet page under the cards). */
export function TabBackdrop({ tab, className }: { tab: 'war' | 'science' | 'cities' | 'cards'; className?: string }) {
  const [ref, { w, h }] = useBox<HTMLDivElement>()
  const id = 't' + useId().replace(/[^A-Za-z0-9]/g, '')
  const svg = useMemo(() => {
    if (!w || !h) return ''
    seed(id)
    const inner = tab === 'war' ? bgWar(w, h) : tab === 'science' ? bgSciCalm(w, h, 'science') : tab === 'cards' ? bgNile('dusk', w, h, 'table') : bgAlex(w, h)
    return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice">${inner}</svg>`
  }, [tab, w, h, id])
  return <div ref={ref} className={`w7n pg-7w-bgin ${className ?? ''}`} style={{ pointerEvents: 'none' }}><div style={{ position: 'absolute', inset: 0 }} dangerouslySetInnerHTML={{ __html: svg }} /></div>
}

const AGE_NAME = ['', 'Age I', 'Age II', 'Age III']
/** The header: the Age as a pill on the left, the room code and Menu on the right (or a city's title). */
export function NileBar({ age, title, code, onMenu, right, label, height = 44 }: { age: Age; title?: string; code: string; onMenu?: () => void; right?: ReactNode; label?: string; height?: number }) {
  return (
    <div className="w7n" style={THEME}>
      <div style={{ height, display: 'flex', alignItems: 'center', gap: 8, padding: '0 6px 0 14px', position: 'relative', zIndex: 5 }}>
        <span className="agebar" style={{ position: 'static', display: 'block', left: 'auto', right: 'auto', top: 'auto' }}><b>{title ?? `${AGE_NAME[age]} ▸`}</b></span>
        <span style={{ flex: 1 }} />
        {label && !title && <span role="status" style={{ font: '600 11px var(--fb)', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--ink2)', whiteSpace: 'nowrap' }}>{label}</span>}
        {right}
        <span aria-label={'Room code ' + code.split('').join(' ')} style={{ font: '700 11px var(--fb)', letterSpacing: '.12em', color: 'var(--ink2)', padding: '3px 8px', borderRadius: 8, border: '1px solid var(--line)' }}>{code}</span>
        <button type="button" aria-label="Menu: rules, leave the room" onClick={onMenu} data-sfx="menuOpen" className="pg-focus" style={{ width: 44, height: Math.max(44, height), display: 'grid', placeItems: 'center', background: 'none', border: 0, color: 'var(--ink)', cursor: 'pointer' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
      </div>
    </div>
  )
}

/** A city's plate: who, whose turn, coins, points and science, and a row of what the city makes (a dashed +n where a
 *  card lets it choose that resource). Tap: go to that city. */
export function NilePlate({ city, side, turn, onOpen, className, style }: { city: CitySummary; side: 'you' | 'them'; turn?: boolean; onOpen?: () => void; className?: string; style?: CSSProperties }) {
  const distinct = new Set(city.science).size
  const name = side === 'you' ? 'You' : city.name
  const say = !city.connected ? 'Away' : turn ? (side === 'you' ? 'Your turn' : 'Their turn') : side === 'you' ? 'Waiting' : 'Thinking…'
  const html = (s: string) => <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: s }} />
  const body = (
    <>
      <div className="av">{(name[0] ?? '?').toUpperCase()}</div>
      <div className="nm"><b>{name}</b><span className="turn-l"><i />{say}</span></div>
      <div className="chips">
        <span className="chip" title={`${city.coins} coins`}>{html(isvg('coin', 17, '#e6b93a'))}{city.coins}</span>
        <span className="chip" title={`${city.points} points`}>{html(isvg('vp', 17, '#e9d9a0'))}{city.points}</span>
        <span className="chip sci" title={`${distinct} of 6 science symbols`}>{html(isvg('compass', 17, '#7cc7ff'))}{distinct}<small>/6</small></span>
      </div>
      <div className="res">
        {RES.map(r => {
          const n = city.produce[r] ?? 0, c = city.choices.filter(g => g.includes(r)).length
          return (
            <span key={r} className={n ? '' : c ? '' : 'z'} title={`${r}: ${n}${c ? `, and ${c} choice${c > 1 ? 's' : ''}` : ''}`}>
              {html(isvg(r, 15, RCOL[r], '#0007'))}<b>{n}</b>
              {c > 0 && <em style={{ font: '800 9px system-ui', fontStyle: 'normal', color: '#ffb74d', border: '1px dashed #ffb74d', borderRadius: 7, padding: '0 3px', marginLeft: 1 }}>+{c}</em>}
            </span>
          )
        })}
      </div>
    </>
  )
  const cls = `pbar ${side === 'you' ? 'me' : 'opp'} ${turn ? 'turn' : ''}`
  const box: CSSProperties = { margin: 0, width: '100%', boxSizing: 'border-box', ...style }
  return (
    <div className="w7n" style={{ ...THEME, width: '100%' }}>
      {onOpen
        ? <button type="button" className={`${cls} pg-focus ${className ?? ''}`} data-duel={side === 'you' ? 'plate:me' : 'plate:them'} data-sfx="cityOpen" onClick={onOpen} aria-label={`${side === 'you' ? 'Your' : city.name + '’s'} city: ${city.coins} coins, ${city.points} points, ${distinct} of 6 science. Go there`} style={{ ...box, textAlign: 'left', color: 'inherit', font: 'inherit', touchAction: 'manipulation' }}>{body}</button>
        : <div className={`${cls} ${className ?? ''}`} data-duel={side === 'you' ? 'plate:me' : 'plate:them'} style={box}>{body}</div>}
    </div>
  )
}
