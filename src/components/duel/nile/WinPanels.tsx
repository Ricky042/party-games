// The military and science endings, the end screen's way (#409): the two totals that decided it, the one panel for how
// (the front with the pawn at the capital, or the six symbols lit), both cities as skylines, and rows for the rest.
// Drawn inside `NileEnd` (the count's sky, laurel hero, foot buttons); the winner's colour is gold for you, lilac for them.
import type { CSSProperties } from 'react'
import type { CardColour, Science } from '../../../types/duel'
import { Svg } from './Shell'
import { isvg, CT } from './gen/kit.js'

const ME = '#ffd58a', OPP = '#d9b6f0'
const CITY_ORDER: CardColour[] = ['brown', 'grey', 'yellow', 'blue', 'green', 'red', 'purple']
/** the six symbols that win (Law is the seventh, from a token), with the mockup's glyph names */
const SIX: { s: Science; mark: string; name: string }[] = [
  { s: 'wheel', mark: 'wheel', name: 'Wheel' }, { s: 'quill', mark: 'quill', name: 'Quill' }, { s: 'mortar', mark: 'mortar', name: 'Mortar' },
  { s: 'sundial', mark: 'sundial', name: 'Sundial' }, { s: 'astrolabe', mark: 'compass', name: 'Compass' }, { s: 'plumb', mark: 'trowel', name: 'Trowel' },
]

export interface WinSide {
  name: string; shields: number; coins: number; points: number; wonders: number; progress: number
  science: Science[]; colours: Partial<Record<CardColour, number>>
}

const panel: CSSProperties = { background: 'rgba(10,5,30,.62)', borderRadius: 14, padding: '8px 10px', boxShadow: 'inset 0 0 0 1px rgba(255,213,138,.18)' }
const cap: CSSProperties = { font: '700 10px var(--fb)', letterSpacing: '.16em', textTransform: 'uppercase', color: '#d6b497', marginBottom: 4, display: 'flex', justifyContent: 'space-between', gap: 6 }

/** The front as it ended: the notches from your capital to theirs, the way the winner went in their colour, the tokens still on the road, the capital that fell. */
function FrontEnd({ pawn, tokens, youName, themName, won }: { pawn: number; tokens: { at: number; coins: number }[]; youName: string; themName: string; won: boolean }) {
  const X = (d: number) => 170 + d * 16, col = won ? ME : OPP
  const falls = pawn > 0 ? 9 : -9
  let s = `<rect x="22" y="36" width="296" height="5" rx="2.5" fill="#150a1e"/>`
  s += `<rect x="${Math.min(X(0), X(pawn))}" y="35" width="${Math.abs(X(pawn) - X(0))}" height="7" rx="3.5" fill="${col}" opacity=".95"/>`
  for (let d = -9; d <= 9; d++) s += `<rect x="${X(d) - 1}" y="${d % 3 === 0 ? 28 : 31}" width="2" height="${d % 3 === 0 ? 20 : 14}" fill="#fbeed8" opacity="${d === 0 ? 0.9 : 0.4}"/>`
  for (const t of tokens) s += `<circle cx="${X(t.at)}" cy="16" r="8" fill="#5a3418" stroke="#ffbe5c" stroke-width="1.6"/><text x="${X(t.at)}" y="20" text-anchor="middle" font-size="10" font-weight="800" fill="#ffe8b8">${t.coins}</text>`
  for (const side of [-1, 1] as const) {
    const fell = falls === side * 9, x = X(side * 9) + side * 8
    s += `<g transform="translate(${x} 38)"><circle r="14" fill="#12061c" stroke="${fell ? '#e5503a' : side < 0 ? ME : OPP}" stroke-width="2.4"/><g transform="translate(-12 -12)">${isvg('tower', 24, fell ? '#e5503a' : '#fbeed8', '#12061c')}</g></g>`
  }
  s += `<g transform="translate(${X(pawn)} 38)"><path d="M0 0V-28" stroke="#2A1210" stroke-width="2.6" stroke-linecap="round"/><path d="M1 -27h13l-4 6 4 6H1z" fill="#e5503a" stroke="#2A1210" stroke-width="1.3" stroke-linejoin="round"/></g>`
  return (
    <div style={panel}>
      <div style={cap}><span>{youName === 'You' ? 'Your' : `${youName}’s`} capital</span><span>{themName}’s capital</span></div>
      <svg viewBox="0 0 340 58" width="100%" style={{ display: 'block', maxHeight: 76 }} role="img" aria-label={`The front reached ${pawn > 0 ? `${themName}’s` : 'your'} capital`} dangerouslySetInnerHTML={{ __html: s }} />
    </div>
  )
}

/** The six symbols, lit for the winner; the one that completed the set is marked. */
function SixSymbols({ science, won, last }: { science: Science[]; won: boolean; last?: Science }) {
  const col = won ? ME : OPP, ink = won ? '#2b1230' : '#14263a'
  return (
    <div style={panel}>
      <div style={cap}><span>Six symbols</span><span>{new Set(science).size} of 6</span></div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 4 }}>
        {(science.includes('law') ? [...SIX, { s: 'law' as Science, mark: 'scales', name: 'Law' }] : SIX).map(x => {
          const n = science.filter(y => y === x.s).length
          return (
            <div key={x.s} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
              <span style={{ position: 'relative', width: 'min(44px,10.8vw)', aspectRatio: '1', borderRadius: '50%', display: 'grid', placeItems: 'center', background: n ? col : '#1d1236', boxShadow: x.s === last ? `0 0 0 3px #fff3c4, 0 0 16px 4px ${col}` : `inset 0 0 0 1.5px ${col}` }}>
                <Svg html={isvg(x.mark, 24, n ? ink : '#7a6a92', n ? col : '#1d1236')} />
                {x.s === last && <i style={{ position: 'absolute', top: -8, right: -10, font: '800 8.5px var(--fb)', fontStyle: 'normal', letterSpacing: '.06em', background: '#fff3c4', color: '#2b1230', borderRadius: 7, padding: '1px 4px' }}>LAST</i>}
              </span>
              <span style={{ font: '600 10px var(--fb)', color: '#fbeed8' }}>{x.name}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** One city's skyline: a tower per card colour, as tall as the count. */
function Skyline({ side, who }: { side: 'you' | 'them'; who: WinSide }) {
  const W = 150, base = 40, u = 5.2, tw = 15, gap = 3.4, col = side === 'you' ? ME : OPP
  let s = `<rect x="0" y="${base}" width="${W}" height="2.4" fill="${col}" opacity=".7"/>`
  CITY_ORDER.forEach((c, i) => {
    const n = who.colours[c] ?? 0, h = Math.max(4, Math.min(base - 6, n * u + 4)), x = 2 + i * (tw + gap), fill = (CT.col as Record<string, string>)[c] ?? '#777'
    s += `<rect x="${x}" y="${base - h}" width="${tw}" height="${h}" fill="${fill}"/><rect x="${x + tw * 0.62}" y="${base - h}" width="${tw * 0.38}" height="${h}" fill="#12061c" opacity=".3"/><rect x="${x}" y="${base - h - 2.4}" width="4" height="2.4" fill="${fill}"/><rect x="${x + tw - 4}" y="${base - h - 2.4}" width="4" height="2.4" fill="${fill}"/>`
    for (let r = 0; r < Math.min(n, 6); r++) s += `<rect x="${x + 5.5}" y="${base - h + 3 + r * u}" width="3.6" height="2.4" rx="1" fill="#fff2b8" opacity=".8"/>`
  })
  return (
    <div style={{ flex: 1, minWidth: 0, textAlign: 'center' }}>
      <svg viewBox={`0 0 ${W} 44`} width="100%" style={{ display: 'block', maxHeight: 52 }} aria-hidden dangerouslySetInnerHTML={{ __html: s }} />
      <div style={{ font: '700 10.5px var(--fb)', letterSpacing: '.14em', textTransform: 'uppercase', color: col, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{who.name}</div>
    </div>
  )
}

/** The ending of a game won off the board: the two totals that decided it, the panel for how, both cities, and the rows for the rest. */
export function NileWin({ kind, won, you, them, pawn, tokens, last }: {
  kind: 'military' | 'science'; won: boolean; you: WinSide; them: WinSide
  /** the pawn from your side (positive towards their capital) and the tokens still on the road, from your side */
  pawn: number; tokens: { at: number; coins: number }[]
  /** the symbol that completed the six (the winner's last science card) */
  last?: Science
}) {
  const sym = (w: WinSide) => new Set(w.science).size
  const win = won ? you : them
  const big = kind === 'military' ? [you.shields, them.shields, 'Shields'] as const : [sym(you), sym(them), 'Symbols of 6'] as const
  const rows: [string, number, number][] = kind === 'military'
    ? [['Shields', you.shields, them.shields], ['Coins', you.coins, them.coins], ['Wonders built', you.wonders, them.wonders], ['Points so far', you.points, them.points]]
    : [['Symbols', sym(you), sym(them)], ['Progress tokens', you.progress, them.progress], ['Wonders built', you.wonders, them.wonders], ['Points so far', you.points, them.points]]
  return (
    <div style={{ width: '100%', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly', gap: 8, padding: '4px 0 2px' }}>
      <div className="sbig">
        <div className={`sp me ${won ? 'w' : ''}`}><b>{big[0]}</b><small>{you.name}</small></div>
        <div className="sv" style={{ fontSize: 11, letterSpacing: '.12em', textTransform: 'uppercase', maxWidth: 70, textAlign: 'center' }}>{big[2]}</div>
        <div className={`sp opp ${won ? '' : 'w'}`}><b>{big[1]}</b><small>{them.name}</small></div>
      </div>
      {kind === 'military'
        ? <FrontEnd pawn={pawn} tokens={tokens} youName={you.name} themName={them.name} won={won} />
        : <SixSymbols science={win.science} won={won} last={last} />}
      <div style={{ display: 'flex', gap: 14, padding: '0 4px' }}><Skyline side="you" who={you} /><Skyline side="them" who={them} /></div>
      <div className="stab" role="table" aria-label="What decided it">
        {rows.map(([label, a, b], i) => (
          <div key={label} role="row" className="srow pg-7w-count" style={{ ['--i' as string]: i }}>
            <span className="sn">{label}</span>
            <b className={a >= b ? 'hi' : ''}>{a}</b><b className={b > a ? 'hi' : ''}>{b}</b>
          </div>
        ))}
      </div>
    </div>
  )
}
