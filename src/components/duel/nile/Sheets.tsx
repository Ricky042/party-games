// 7 Wonders Duel, Nile: the three bottom sheets in the mockup's `sheetHTML` layout (`.ov.show` with `.dim` and `.sheet`,
// the `.sg` colour counts, `.sw` Wonder and token cells, `.ss` science marks). They take the props of the panels they
// replace: `NileCitySheet` is CityView's, `NileTokenSheet` TokensPanel's, `NileWonderSheet` WonderReadPanel's plus `coins`.
import { useEffect, useRef } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import '../../../design/duel-nile.css'
import type { Card, CardColour, ProgressToken, Resource, Science, Wonder } from '../../../types/duel'
import type { CitySummary, CostView } from '../view'
import { RESOURCES } from '../art'
import { EffectGlyph, effectWords } from '../glyphs'
import { PriceList, priceLines } from '../Lift'
import { isvg, wArt, CT as KIT } from './gen/kit.js'
import { WONDER_KEY, emblemSvg, toneVars, wonderTone } from './ids'
import type { WonderCoin } from './CitiesTab'

const CT = KIT as unknown as { col: Record<string, string> }
const ORDER: CardColour[] = ['brown', 'grey', 'yellow', 'blue', 'green', 'red', 'purple']
const COLNAME: Record<string, string> = { brown: 'Raw', grey: 'Goods', yellow: 'Trade', blue: 'Civic', green: 'Science', red: 'Military', purple: 'Guild' }
const colour = (c: CardColour) => c === 'purple' ? '#8a62b8' : CT.col[c] ?? '#777'
const RCOL: Record<Resource, string> = { wood: '#e0a867', clay: '#ee8a68', stone: '#d8d2c8', glass: '#8fe6e6', papyrus: '#cfe08e' }
const SYMS: { s: Science; mark: string; name: string }[] = [
  { s: 'wheel', mark: 'wheel', name: 'Wheel' }, { s: 'quill', mark: 'quill', name: 'Quill' }, { s: 'mortar', mark: 'mortar', name: 'Mortar' },
  { s: 'sundial', mark: 'sundial', name: 'Sundial' }, { s: 'astrolabe', mark: 'compass', name: 'Compass' }, { s: 'plumb', mark: 'trowel', name: 'Trowel' },
  { s: 'law', mark: 'scales', name: 'Law' },
]
const RES5: Resource[] = ['wood', 'stone', 'clay', 'glass', 'papyrus']
const html = (s: string) => ({ dangerouslySetInnerHTML: { __html: s } })
const resCounts = (cost: Resource[]) => { const n: Partial<Record<Resource, number>> = {}; cost.forEach(r => { n[r] = (n[r] ?? 0) + 1 }); return n }

function Cost({ cost, size = 12 }: { cost: Resource[]; size?: number }) {
  const n = resCounts(cost)
  return (
    <span style={{ display: 'inline-flex', gap: 5, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
      {(Object.keys(n) as Resource[]).map(r => (
        <span key={r} style={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
          <span style={{ display: 'contents' }} {...html(isvg(r, size, RCOL[r], '#0007'))} />{(n[r] ?? 0) > 1 && <b style={{ fontSize: size - 1, fontWeight: 700 }}>{n[r]}</b>}
        </span>
      ))}
    </span>
  )
}

/** The dim, the sheet, its grab bar, a close button, and a scrolling body that always clears the home indicator. */
function Shell({ title, sub, onClose, closeLabel, closeSfx = 'sheetClose', children }: { title: string; sub?: string; onClose?: () => void; closeLabel: string; closeSfx?: string; children: ReactNode }) {
  return (
    <div className="w7n" style={{ zIndex: 45 }}>
      <div className="ov show" style={{ zIndex: 45 }}>
        <div className="dim" data-sfx={closeSfx} onClick={onClose} />
        <div className="sheet" role="dialog" aria-label={title} style={{ minHeight: 0, maxHeight: '88%', overflowY: 'auto', overscrollBehavior: 'contain', color: 'var(--ink)', paddingBottom: 'calc(24px + var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))', boxSizing: 'border-box' }}>
          <div className="grab" />
          <button type="button" data-sfx={closeSfx} className="x pg-focus" aria-label={closeLabel} onClick={onClose} style={{ top: 8, right: 12, width: 36, height: 36, touchAction: 'manipulation' }}>×</button>
          <h2>{title}</h2>
          {sub && <div className="sub">{sub}</div>}
          {children}
        </div>
      </div>
    </div>
  )
}

export function NileCitySheet({ city, cards, wonders, progress, points, onBack, onReadWonder, backLabel = 'Back to the table', prices, fixed, buyer }: {
  city: CitySummary; side?: 'you' | 'them'
  cards: Card[]
  wonders: { wonder: Wonder; state: 'open' | 'built' | 'out'; cost?: CostView | null }[]
  progress: ProgressToken[]
  points: [string, number][]
  onBack?: () => void
  onReadWonder?: (id: string) => void
  backLabel?: string
  /** what the OTHER player pays the bank per resource because of this city's production (`tradeList(...).prices`); omit to leave the Trading block out */
  prices?: Record<Resource, number>
  /** resources this city's owner buys at a fixed 1 (`tradeList(...).fixed`) */
  fixed?: Resource[]
  /** who pays those prices (default 'They' on your city, 'You' on theirs) */
  buyer?: string
}) {
  const by: Partial<Record<CardColour, number>> = {}
  cards.forEach(c => { by[c.colour] = (by[c.colour] ?? 0) + 1 })
  const have = new Set<Science>(city.science)
  return (
    <Shell title={city.you ? 'Your city' : `${city.name}’s city`} onClose={onBack} closeLabel={backLabel} closeSfx="cityClose"
      sub={`${city.coins} coins · ${city.points} victory points · ${have.size}/6 symbols`}>
      {points.length > 0 && (
        <div className="sg" style={{ gridTemplateColumns: `repeat(${points.length}, 1fr)`, marginBottom: 2 }}>
          {points.map(([l, n]) => <div key={l}><b>{n}</b><span style={{ fontSize: 10, color: 'var(--ink2)' }}>{l}</span></div>)}
        </div>
      )}
      <h4>Cards · {cards.length}</h4>
      <div className="sg" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
        {ORDER.map(c => <div key={c} style={{ opacity: by[c] ? 1 : 0.5 }}><i style={{ background: colour(c) }} /><b>{by[c] ?? 0}</b><span style={{ fontSize: 9, color: 'var(--ink2)' }}>{COLNAME[c]}</span></div>)}
      </div>
      {cards.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 8 }}>
          {ORDER.filter(c => by[c]).map(c => (
            <div key={c} style={{ display: 'flex', gap: 6, alignItems: 'baseline', fontSize: 12, lineHeight: 1.3 }}>
              <i style={{ flex: 'none', width: 9, height: 9, borderRadius: 3, background: colour(c), transform: 'translateY(1px)' }} />
              <span style={{ color: 'var(--ink2)' }}>{cards.filter(k => k.colour === c).map(k => k.name).join(', ')}</span>
            </div>
          ))}
        </div>
      )}
      {prices && (
        <>
          <h4>Trading · {buyer ?? (city.you ? 'They pay' : 'You pay')} the bank</h4>
          <div className="sg" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }} role="list" aria-label="What one of each resource costs the other player">
            {RES5.map(r => (
              <div key={r} role="listitem" aria-label={`${RESOURCES[r].name} ${prices[r]} coins`}>
                <span style={{ display: 'flex', justifyContent: 'center', height: 20, marginBottom: 2 }} {...html(isvg(r, 20, RCOL[r], '#0007'))} />
                <b style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3 }}>{prices[r]}<span style={{ display: 'contents' }} {...html(isvg('coin', 13, '#e6b93a', '#0007'))} /></b>
                <span style={{ fontSize: 9, color: 'var(--ink2)' }}>{RESOURCES[r].name}</span>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 6, fontSize: 12, lineHeight: 1.35, color: 'var(--ink2)' }}>
            Base 2, plus 1 for each one this city makes; a trading post makes it 1.{fixed && fixed.length > 0 && <> This city buys <b style={{ color: 'var(--accent)' }}>{fixed.map(r => RESOURCES[r].name.toLowerCase() + ' 1').join(', ')}</b> (trading post).</>}
          </div>
        </>
      )}
      <h4>Wonders</h4>
      <div className="sw">
        {wonders.map(({ wonder, state, cost }) => {
          const built = state === 'built'
          return (
            <div key={wonder.id} className={built ? 'built' : ''} data-sfx="read" role="button" tabIndex={0} aria-label={`${wonder.name}: ${built ? 'built' : state === 'out' ? 'out of the game' : 'not built yet'}. Read it`}
              onClick={() => onReadWonder?.(wonder.id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') onReadWonder?.(wonder.id) }}
              style={{ ...toneVars(wonder.id), cursor: onReadWonder ? 'pointer' : undefined, opacity: state === 'out' ? 0.45 : 1, touchAction: 'manipulation', minHeight: 76, background: 'linear-gradient(180deg, var(--b1), var(--b2))', borderColor: built ? 'var(--accent)' : 'color-mix(in srgb, var(--k) 50%, transparent)', boxShadow: built ? '0 0 12px color-mix(in srgb, var(--k) 45%, transparent)' : undefined }}>
              <span style={{ display: 'block', width: 26, height: 26, color: built ? 'var(--accent)' : 'var(--k)' }} aria-hidden {...html(emblemSvg(wonder.id, 2.6))} />
              <span style={{ fontSize: 9.5, lineHeight: 1.1, color: 'var(--ink)', maxWidth: '100%', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{wonder.name.replace(/^The /, '')}</span>
              {built ? 'Built' : state === 'out' ? 'Out' : (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
                  <Cost cost={wonder.cost} />
                  {cost && cost.kind !== 'free' && cost.coins > 0 && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 1, color: cost.kind === 'short' ? '#ff9a8a' : '#ffd58a' }}><span style={{ display: 'contents' }} {...html(isvg('coin', 12, '#e6b93a', '#0007'))} /><b style={{ fontSize: 11 }}>{cost.coins}</b></span>}
                </span>
              )}
            </div>
          )
        })}
      </div>
      <h4>Science</h4>
      <div className="ss" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
        {SYMS.map(({ s, mark, name }) => (
          <div key={s} className={have.has(s) ? 'on' : ''}>
            <span style={{ display: 'contents' }} {...html(isvg(mark, 22, have.has(s) ? '#ffbe5c' : 'currentColor'))} />{name}
          </div>
        ))}
      </div>
      <h4>Progress tokens</h4>
      <div className="sw" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        {progress.length
          ? progress.map(t => <div key={t.id} className="built"><span style={{ display: 'contents' }} {...html(isvg(t.id, 26, '#ffbe5c', '#1a1040'))} />{t.name}</div>)
          : <div style={{ gridColumn: '1 / -1', minHeight: 40 }}>None yet</div>}
      </div>
    </Shell>
  )
}

export function NileTokenSheet({ tokens, tapped, onClose }: { tokens: ProgressToken[]; tapped?: string; onClose?: () => void }) {
  const on = useRef<HTMLDivElement>(null)
  useEffect(() => { on.current?.scrollIntoView?.({ block: 'nearest' }) }, [tapped])
  return (
    <Shell title="Progress tokens" sub="Still in play · two of a symbol takes one" onClose={onClose} closeLabel="Close">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
        {tokens.map(t => {
          const text = t.effects.find(e => e.kind === 'text')
          const sel = t.id === tapped
          return (
            <div key={t.id} ref={sel ? on : undefined} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 10, borderRadius: 14, background: 'var(--chip)', border: `1px solid ${sel ? 'var(--accent)' : 'var(--line)'}`, boxShadow: sel ? '0 0 0 1.5px var(--accent)' : undefined }}>
              <span style={{ width: 44, height: 44, flex: 'none', borderRadius: '50%', display: 'grid', placeItems: 'center', background: '#2b2012', boxShadow: 'inset 0 0 0 2px var(--accent)' }} {...html(isvg(t.id, 26, '#ffd58a', '#1a1040'))} />
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                <b style={{ font: '600 16px var(--fd)' }}>{t.name}</b>
                <span style={{ fontSize: 12.5, lineHeight: 1.35, color: 'var(--ink2)' }}>{text && text.kind === 'text' ? text.text : t.short}</span>
              </span>
            </div>
          )
        })}
      </div>
    </Shell>
  )
}

export function NileWonderSheet({ wonder, state = 'open', cost, theirName = 'They', owner, coins, onClose }: {
  wonder: Wonder
  state?: 'open' | 'built' | 'out'
  cost?: CostView | null
  theirName?: string
  owner?: string
  /** what it costs its owner in coins now ("Free" at 0, red when they can't pay) */
  coins?: WonderCoin
  onClose: () => void
}) {
  const n = resCounts(wonder.cost)
  const words = (Object.keys(n) as Resource[]).map(r => `${(n[r] ?? 0) > 1 ? n[r] : 'a'} ${RESOURCES[r].name.toLowerCase()}`)
  const costWords = words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0] ?? 'nothing'
  const status = state === 'built' ? 'Built' : state === 'out' ? 'Out of the game: the seventh Wonder was built' : 'Not built yet'
  const red = coins && !coins.afford
  const tone = wonderTone(wonder.id)
  const box: CSSProperties = { padding: '6px 10px', borderRadius: 14, background: 'var(--chip)', border: '1px solid var(--line)', color: 'var(--ink)' }
  return (
    <Shell title={wonder.name.replace(/^The /, '')} sub={`${owner ? owner + ' · ' : ''}${status}`} onClose={onClose} closeLabel="Close">
      <div aria-hidden style={{ ...toneVars(wonder.id), position: 'relative', height: 'min(128px, 16dvh)', flex: 'none', margin: '2px 0 -6px', borderRadius: 16, overflow: 'hidden', background: 'linear-gradient(180deg, var(--b1), var(--b2))', border: `1px solid color-mix(in srgb, ${tone.k} 50%, transparent)`, boxShadow: state === 'built' ? '0 0 0 1.5px #ffd58a, 0 0 14px rgba(255,213,138,.35)' : undefined }}>
        <span style={{ position: 'absolute', inset: 0, display: 'block', WebkitMaskImage: 'linear-gradient(180deg,#000 55%,transparent)', maskImage: 'linear-gradient(180deg,#000 55%,transparent)' }} {...html(wArt(WONDER_KEY[wonder.id] ?? 'pyramids', true))} />
        <span style={{ position: 'absolute', right: -6, bottom: -10, width: 84, height: 84, color: tone.k, opacity: 0.2 }} {...html(emblemSvg(wonder.id))} />
        <span style={{ position: 'absolute', left: 12, bottom: 7, font: '700 10px system-ui', letterSpacing: '.16em', textTransform: 'uppercase', color: `color-mix(in srgb, ${tone.k} 55%, #fff)`, textShadow: '0 1px 6px #000' }}>{tone.tag}</span>
      </div>
      <h4>It costs</h4>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <span style={{ ...box, display: 'inline-flex' }}><Cost cost={wonder.cost} size={22} /></span>
        <span style={{ fontSize: 13, lineHeight: 1.35, color: 'var(--ink2)' }}>{costWords[0].toUpperCase() + costWords.slice(1)}.</span>
        {coins && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 9px', borderRadius: 10, font: '800 12px system-ui', color: red ? '#ffb0a0' : '#2b1230', background: red ? 'rgba(160,40,30,.75)' : '#ffd58a', boxShadow: red ? 'inset 0 0 0 1px #ff8a7a' : undefined }}>
            {coins.coins > 0 && <span style={{ display: 'contents' }} {...html(isvg('coin', 13, red ? '#ffb0a0' : '#7a4a00', '#0004'))} />}{coins.coins > 0 ? `${coins.coins} coins` : 'Free'}{red ? ' · short' : ''}
          </span>
        )}
      </div>
      {cost && (
        <>
          <h4>What it costs you now</h4>
          <div style={box}><PriceList lines={priceLines(wonder, cost, theirName)} compact /></div>
        </>
      )}
      <h4>It does</h4>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {wonder.effects.map((e, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ minWidth: 64, flex: 'none', display: 'flex', justifyContent: 'center', padding: '4px 6px', borderRadius: 10, background: '#fff0d0' }}><EffectGlyph e={e} size={26} /></span>
            <span style={{ fontSize: 13, lineHeight: 1.35 }}>{effectWords(e)}.</span>
          </div>
        ))}
      </div>
    </Shell>
  )
}
