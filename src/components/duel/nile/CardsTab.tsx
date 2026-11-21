// The Cards tab, the 7 Wonders Duel twin of Duel for Middle-earth's "Everything played" page: one city at a time (a
// YOU / THEM switch at the top), every card it has built shown with its real Nile art, in rows by colour with counts; then
// its four Wonders (built or not, with what they still cost), its progress tokens with their words, the science symbols,
// coins, points, shields, what it produces, what trading costs both ways, and the chain links it holds. Taps read: a card
// (`onRead`), a token (`onReadToken`), a Wonder (`onReadWonder`). It scrolls inside its box.
import { useState } from 'react'
import type { CSSProperties } from 'react'
import type { CardColour, Resource, Science } from '../../../types/duel'
import type { CitySummary } from '../view'
import { PROGRESS, WONDERS } from '../../../data/duelCards'
import { CHAINS, RESOURCES } from '../art'
import { isvg, CT } from './gen/kit.js'
import { CardFace } from './CardFace'
import { WonderCardN } from './Draft'
import type { TradeList } from './tradeList'
import { TRADE_RESOURCES } from './tradeList'
import type { WonderCoins } from './CitiesTab'
import { chainLinks, COLOUR_NAME, groupCards } from './cardsGroups'

const ME = '#ffd58a', OPP = '#d9b6f0', INK = '#fbeed8', INK2 = '#d6b497', PANEL = 'rgba(42,22,54,.82)'
const RCOL: Record<Resource, string> = { wood: '#e0a867', clay: '#ee8a68', stone: '#d8d2c8', glass: '#8fe6e6', papyrus: '#cfe08e' }
const SYMS: { s: Science; mark: string; name: string }[] = [
  { s: 'wheel', mark: 'wheel', name: 'Wheel' }, { s: 'quill', mark: 'quill', name: 'Quill' }, { s: 'mortar', mark: 'mortar', name: 'Mortar' },
  { s: 'sundial', mark: 'sundial', name: 'Sundial' }, { s: 'astrolabe', mark: 'compass', name: 'Compass' }, { s: 'plumb', mark: 'trowel', name: 'Trowel' },
  { s: 'law', mark: 'scales', name: 'Law' },
]
const colourOf = (c: CardColour): string => c === 'purple' ? '#8a62b8' : (CT.col as Record<string, string>)[c] ?? '#777'
const html = (s: string) => ({ dangerouslySetInnerHTML: { __html: s } })
const COLS = 4, GAP = 6, PAD = 12

export interface NileCardsTabProps {
  /** the tab's box (as the Cities tab gets it) */
  W: number
  H: number
  you: CitySummary
  them: CitySummary
  /** the built card ids of each city (`DuelPlayer.city`) */
  youCards: string[]
  themCards: string[]
  /** `tradeList(state, playerId)` for each city, to show what trading costs; leave out to hide the block */
  youTrade?: TradeList | null
  themTrade?: TradeList | null
  /** what each unbuilt Wonder costs its owner in coins now (same as the Cities tab) */
  wonderCoins?: WonderCoins
  /** which city shows first (default 'you') */
  initialSide?: 'you' | 'them'
  /** a card was tapped: open the read view (NileLift readOnly) */
  onRead?: (cardId: string) => void
  onReadToken?: (id: string) => void
  onReadWonder?: (id: string) => void
}

function Head({ children, n, accent, colour }: { children: string; n?: number; accent: string; colour?: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 7, margin: '16px 0 7px', font: '700 11px system-ui', letterSpacing: '.14em', textTransform: 'uppercase', color: accent }}>
      {colour && <i style={{ width: 10, height: 10, borderRadius: 3, background: colour, flex: 'none' }} />}
      <span>{children}</span>
      {n !== undefined && <span style={{ minWidth: 20, height: 18, padding: '0 6px', borderRadius: 9, background: 'rgba(255,255,255,.12)', color: INK, font: '800 11px/18px system-ui', textAlign: 'center', letterSpacing: 0 }}>{n}</span>}
      <span style={{ flex: 1, height: 1, background: 'linear-gradient(90deg, rgba(255,203,130,.35), transparent)' }} />
    </div>
  )
}

function Stat({ label, value, icon, accent }: { label: string; value: number | string; icon?: string; accent: string }) {
  return (
    <div style={{ flex: 1, minWidth: 0, padding: '7px 4px', borderRadius: 12, background: PANEL, boxShadow: 'inset 0 0 0 1px rgba(255,203,130,.22)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
      <b style={{ display: 'flex', alignItems: 'center', gap: 3, font: '800 18px/22px Georgia, serif', color: INK }}>{icon && <span style={{ display: 'contents' }} {...html(icon)} />}{value}</b>
      <span style={{ font: '700 9px system-ui', letterSpacing: '.1em', textTransform: 'uppercase', color: accent, opacity: 0.9 }}>{label}</span>
    </div>
  )
}

function ResChip({ r, n }: { r: Resource; n?: number }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, padding: '2px 7px 2px 5px', borderRadius: 10, background: 'rgba(255,255,255,.09)', font: '800 12px system-ui', color: INK }}>
      <span style={{ display: 'contents' }} {...html(isvg(r, 15, RCOL[r], '#0007'))} />{n && n > 1 ? `×${n}` : ''}
    </span>
  )
}

export function NileCardsTab({ W, H, you, them, youCards, themCards, youTrade, themTrade, wonderCoins, initialSide = 'you', onRead, onReadToken, onReadWonder }: NileCardsTabProps) {
  const [side, setSide] = useState<'you' | 'them'>(initialSide)
  const city = side === 'you' ? you : them
  const ids = side === 'you' ? youCards : themCards
  const trade = side === 'you' ? youTrade : themTrade
  const coins = side === 'you' ? wonderCoins?.you : wonderCoins?.them
  const accent = side === 'you' ? ME : OPP
  const groups = groupCards(ids)
  const links = chainLinks(ids, [...youCards, ...themCards])
  const tokens = city.progress.map(id => PROGRESS[id]).filter(Boolean)
  const have = new Set<Science>(city.science)
  const symCount: Record<string, number> = {}
  city.science.forEach(s => { symCount[s] = (symCount[s] ?? 0) + 1 })
  const cw = Math.floor((W - PAD * 2 - GAP * (COLS - 1)) / COLS)
  const name = side === 'you' ? 'You' : city.name
  const ww = Math.floor((W - PAD * 2 - GAP) / 2)

  const seg = (k: 'you' | 'them', c: string): CSSProperties => ({
    flex: 1, minHeight: 40, border: 0, borderRadius: 12, cursor: 'pointer', touchAction: 'manipulation', font: '800 12px system-ui', letterSpacing: '.14em', textTransform: 'uppercase',
    background: side === k ? c : 'transparent', color: side === k ? '#2b1230' : c, boxShadow: side === k ? undefined : `inset 0 0 0 1.5px ${c}70`,
  } as CSSProperties)

  return (
    <div role="region" aria-label="Everything built" style={{ position: 'absolute', inset: 0, width: W, height: H, display: 'flex', flexDirection: 'column', color: INK, boxSizing: 'border-box' }}>
      <style>{'.w7n .nc-wc{width:100%;height:100%;flex:1 1 0;box-sizing:border-box}.w7n .nc-wc .wa{flex:1 1 0;min-height:0}.w7n .nc-wc .wa>svg{position:absolute;inset:0;width:100%;height:100%}'}</style>
      <div role="tablist" aria-label="Whose cards" style={{ flex: 'none', display: 'flex', gap: 8, padding: `4px ${PAD}px 6px`, background: 'linear-gradient(180deg, rgba(20,8,30,.7), rgba(20,8,30,0))' }}>
        <button type="button" role="tab" data-sfx="tab" aria-selected={side === 'you'} className="pg-focus" style={seg('you', ME)} onClick={() => setSide('you')}>You</button>
        <button type="button" role="tab" data-sfx="tab" aria-selected={side === 'them'} className="pg-focus" style={seg('them', OPP)} onClick={() => setSide('them')}>{them.name}</button>
      </div>
      <div data-cards-scroll style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', padding: `0 ${PAD}px 24px`, WebkitOverflowScrolling: 'touch' }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <Stat label="Coins" value={city.coins} icon={isvg('coin', 16, '#e6b93a', '#0007')} accent={accent} />
          <Stat label="Points" value={city.points} accent={accent} />
          <Stat label="Shields" value={city.shields} icon={isvg('shield', 15, '#ff9a8a', '#0007')} accent={accent} />
          <Stat label="Symbols" value={`${have.size}/6`} accent={accent} />
        </div>

        {(Object.keys(city.produce).length > 0 || city.choices.length > 0 || city.trade.length > 0) && (
          <>
            <Head accent={accent}>{name === 'You' ? 'You make' : `${name} makes`}</Head>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              {(Object.keys(city.produce) as Resource[]).map(r => <ResChip key={r} r={r} n={city.produce[r]} />)}
              {city.choices.map((ch, i) => (
                <span key={i} aria-label={`One of ${ch.join(' or ')} each turn`} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, padding: '2px 7px', borderRadius: 10, background: 'rgba(255,255,255,.09)', boxShadow: 'inset 0 0 0 1px rgba(255,190,92,.45)' }}>
                  {ch.map((r, j) => <span key={r} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>{j > 0 && <small style={{ color: INK2 }}>/</small>}<span style={{ display: 'contents' }} {...html(isvg(r, 15, RCOL[r], '#0007'))} /></span>)}
                </span>
              ))}
              {city.trade.length > 0 && <span style={{ font: '600 11px system-ui', color: INK2 }}>buys {city.trade.map(r => RESOURCES[r].name.toLowerCase()).join(', ')} at 1</span>}
            </div>
          </>
        )}

        <Head accent={accent} n={ids.length}>Cards</Head>
        {groups.length === 0 && <div style={{ padding: '14px 0', font: '500 13px system-ui', color: INK2 }}>No cards built yet.</div>}
        {groups.map(g => (
          <section key={g.colour} aria-label={`${COLOUR_NAME[g.colour]}: ${g.cards.length}`} style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '0 0 5px 1px', font: '700 11px system-ui', letterSpacing: '.08em', color: INK2, textTransform: 'uppercase' }}>
              <i style={{ width: 9, height: 9, borderRadius: 3, background: colourOf(g.colour) }} />{COLOUR_NAME[g.colour]}
              <b style={{ color: INK, letterSpacing: 0 }}>{g.cards.length}</b>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${COLS}, ${cw}px)`, gap: GAP }}>
              {g.cards.map(c => (
                <button key={c.id} type="button" data-sfx="read" className="pg-focus" aria-label={`Read ${c.name}`} onClick={() => onRead?.(c.id)}
                  style={{ padding: 0, border: 0, background: 'none', cursor: onRead ? 'pointer' : 'default', touchAction: 'manipulation', borderRadius: 6, minWidth: 0 }}>
                  <CardFace card={c} width={cw} />
                </button>
              ))}
            </div>
          </section>
        ))}

        <Head accent={accent} n={city.wonders.filter(w => w.built).length}>Wonders</Head>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(2, ${ww}px)`, gap: GAP }}>
          {city.wonders.filter(w => WONDERS[w.id]).map(w => {
            const state = w.built ? 'built' : w.out ? 'out' : 'open'
            const k = coins?.[w.id]
            return (
              <button key={w.id} type="button" data-sfx="read" className="pg-focus" aria-label={`${WONDERS[w.id].name}: ${state === 'built' ? 'built' : state === 'out' ? 'out of the game' : 'not built yet'}. Read it`} onClick={() => onReadWonder?.(w.id)}
                style={{ position: 'relative', padding: 0, border: 0, background: 'none', color: 'inherit', display: 'flex', height: 150, cursor: onReadWonder ? 'pointer' : 'default', touchAction: 'manipulation', borderRadius: 14, boxShadow: state === 'built' ? `0 0 0 2px ${accent}, 0 0 16px #ffbe5c80` : undefined, opacity: state === 'out' ? 0.45 : 1, filter: state === 'open' ? 'saturate(.8) brightness(.92)' : undefined }}>
                <WonderCardN wonder={WONDERS[w.id]} className="nc-wc" />
                <span style={{ position: 'absolute', left: 6, top: 6, padding: '2px 7px', borderRadius: 8, font: '800 9px system-ui', letterSpacing: '.12em', color: state === 'built' ? '#2b1230' : INK, background: state === 'built' ? accent : 'rgba(20,8,30,.8)' }}>
                  {state === 'built' ? 'BUILT' : state === 'out' ? 'OUT' : k ? (k.coins <= 0 ? 'FREE' : `${k.coins} COINS`) : 'NOT BUILT'}
                </span>
                {state === 'open' && k && !k.afford && <span style={{ position: 'absolute', right: 6, top: 6, padding: '2px 6px', borderRadius: 8, font: '800 9px system-ui', background: 'rgba(160,40,30,.85)', color: '#ffb0a0' }}>SHORT</span>}
              </button>
            )
          })}
        </div>

        <Head accent={accent} n={tokens.length}>Progress tokens</Head>
        {tokens.length === 0 && <div style={{ font: '500 13px system-ui', color: INK2 }}>None yet.</div>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {tokens.map(t => {
            const text = t.effects.find(e => e.kind === 'text')
            return (
              <button key={t.id} type="button" data-sfx="read" className="pg-focus" aria-label={`Read ${t.name}`} onClick={() => onReadToken?.(t.id)}
                style={{ display: 'flex', alignItems: 'center', gap: 11, padding: 9, borderRadius: 14, background: PANEL, border: `1px solid ${accent}55`, color: INK, textAlign: 'left', cursor: onReadToken ? 'pointer' : 'default', touchAction: 'manipulation', minHeight: 56 }}>
                <span style={{ width: 42, height: 42, flex: 'none', borderRadius: '50%', display: 'grid', placeItems: 'center', background: '#2b2012', boxShadow: `inset 0 0 0 2px ${accent}` }} {...html(isvg(t.id, 25, '#ffd58a', '#1a1040'))} />
                <span style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
                  <b style={{ font: '600 15px Georgia, serif' }}>{t.name}</b>
                  <span style={{ fontSize: 12, lineHeight: 1.3, color: INK2 }}>{text && text.kind === 'text' ? text.text : t.short}</span>
                </span>
              </button>
            )
          })}
        </div>

        <Head accent={accent} n={have.size}>Science</Head>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }} role="list" aria-label="Science symbols">
          {SYMS.map(({ s, mark, name: sn }) => {
            const n = symCount[s] ?? 0
            return (
              <div key={s} role="listitem" aria-label={`${sn}: ${n}`} style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '7px 0 5px', borderRadius: 10, background: n ? 'rgba(255,190,92,.18)' : PANEL, boxShadow: n ? `inset 0 0 0 1.5px ${accent}` : 'inset 0 0 0 1px rgba(255,203,130,.15)', color: n ? '#ffbe5c' : '#8c7590', font: '700 8.5px system-ui' }}>
                <span style={{ display: 'contents' }} {...html(isvg(mark, 22, n ? '#ffbe5c' : '#8c7590'))} />{sn}
                {n > 1 && <b style={{ position: 'absolute', right: 2, top: 1, font: '800 10px system-ui', color: INK }}>{n}</b>}
              </div>
            )
          })}
        </div>

        {trade && (
          <>
            <Head accent={accent}>Trading</Head>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4 }} role="list" aria-label="What one of each resource costs">
              {TRADE_RESOURCES.map(r => (
                <div key={r} role="listitem" aria-label={`${RESOURCES[r].name}: ${name} pays ${trade.ownPrices[r]}, the other pays ${trade.prices[r]}`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '6px 0', borderRadius: 10, background: PANEL, boxShadow: trade.fixed.includes(r) ? `inset 0 0 0 1.5px ${accent}` : 'inset 0 0 0 1px rgba(255,203,130,.15)' }}>
                  <span style={{ display: 'contents' }} {...html(isvg(r, 20, RCOL[r], '#0007'))} />
                  <span style={{ font: '800 12px system-ui' }}>{trade.ownPrices[r]}<small style={{ font: '600 9px system-ui', color: INK2 }}> {side === 'you' ? 'you pay' : 'they pay'}</small></span>
                  <span style={{ font: '800 12px system-ui', color: '#ffbe5c' }}>{trade.prices[r]}<small style={{ font: '600 9px system-ui', color: INK2 }}> {side === 'you' ? 'they pay' : 'you pay'}</small></span>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 6, font: '500 11.5px/1.35 system-ui', color: INK2 }}>Base 2 coins, plus 1 for each one the other city makes; a trading post fixes it at 1.</div>
          </>
        )}

        <Head accent={accent} n={links.length}>Chain links</Head>
        {links.length === 0 && <div style={{ font: '500 13px system-ui', color: INK2 }}>No chain symbols yet.</div>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {links.map(l => {
            const ch = CHAINS[l.symbol]
            return (
              <div key={l.from.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 9px', borderRadius: 12, background: PANEL, boxShadow: 'inset 0 0 0 1px rgba(255,203,130,.18)' }}>
                <span style={{ width: 30, height: 30, flex: 'none', borderRadius: '50%', display: 'grid', placeItems: 'center', boxShadow: `inset 0 0 0 1.5px ${colourOf(l.from.colour)}` }}>
                  <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={ch?.d ?? ''} /></svg>
                </span>
                <span style={{ minWidth: 0, font: '500 12px/1.35 system-ui', color: INK2 }}>
                  <b style={{ color: INK }}>{ch?.name ?? l.symbol}</b> from {l.from.name}.{' '}
                  {l.frees.length > 0 && <>Frees {l.frees.map(c => c.name).join(', ')}.</>}{' '}
                  {l.used.length > 0 && <span style={{ color: '#9fe0a0' }}>Used for {l.used.map(c => c.name).join(', ')}.</span>}
                  {l.frees.length === 0 && l.used.length === 0 && 'Nothing left to free.'}
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
