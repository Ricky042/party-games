// Round A 6 (final_A/dc-pass, design/dcp-a.js s6*): a choice a card asks. The drop zone across the top (the picked
// cards land in it with ↩ BACK, the empty places dashed, the count, the card that asked on its corner, tap to read),
// red and torn when the cards are destroyed; under it the cards to pick from, three across, portrait, a picked card
// leaving a dashed ghost (IN THE PILE ↑, TORN ↑) so the hand never reflows under your thumb.
import type React from 'react'
import type { CardFaceData } from './types'
import { CardArt } from './CardArt'
import { CardFace } from './CardFace'
import { RaysLayer } from './Frame'
import { color, dcSkin, dcWord, font, radius, typeColor } from './tokens'
import { corpsLook } from './wlLook'
import { MadnessMark } from './bnMarks'
import { viewH, viewW } from '../../design/simulate'
import { wlPoolKey } from '../../utils/dc/wolPatch'
import { EdChoiceBand, EdScene } from './edGround'
import { Shout } from './Frame'

/** A card's Madness payoff from its text ("Madness — Draw two cards."), short: DRAW 2, +3 POWER. */
export function madnessOf(card: CardFaceData): string | null {
  const m = /Madness\s*[—-]\s*([^\n]+)/.exec(card.text ?? '')
  if (!m) return null
  const t = m[1].replace(/\.$/, '')
  const pw = /^\+(\d+) Power$/i.exec(t)
  if (pw) return '+' + pw[1] + ' ' + dcWord('POWER')
  const dr = /^Draw (a|one|two|three|\d) cards?$/i.exec(t)
  if (dr) return 'DRAW ' + (({ a: 1, one: 1, two: 2, three: 3 } as Record<string, number | undefined>)[dr[1].toLowerCase()] ?? dr[1])
  return t.length <= 18 ? t.toUpperCase() : 'MADNESS'
}

/** Round A/B 14b: the red Madness tag, what you get */
function MadnessTag({ text }: { text: string }) {
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, height: 22, padding: '0 7px', background: color.madness, color: color.white, border: '2px solid ' + color.ink, borderRadius: 3, fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.05em', whiteSpace: 'nowrap' }}><MadnessMark size={12} />MADNESS{text === 'MADNESS' ? '' : ' · ' + text}</span>
}

const TORN = 'polygon(0 0,100% 0,100% 92%,94% 100%,88% 93%,81% 100%,74% 92%,67% 100%,60% 93%,53% 100%,46% 92%,39% 100%,32% 93%,25% 100%,18% 92%,11% 100%,5% 93%,0 100%)'

/** Where the picked cards go, in the zone's words. */
export function zoneWords(verb: string, limit: number, may: boolean): string {
  const v = verb.toUpperCase()
  if (v.startsWith('DISCARD')) return 'INTO YOUR DISCARD PILE'
  // War of Light (#310): what eating a card and dredging one do
  if (v === 'DEVOUR') return 'DEVOUR · INTO YOUR CRYPT'
  if (v === 'DREDGE') return 'DREDGE · BACK TO YOUR HAND'
  if (v === 'RECALL') return 'RECALL · BACK TO YOUR HAND'
  if (v.startsWith('DESTROY')) return (may ? 'DESTROY UP TO ' : 'DESTROY ') + limit + ' · GONE FOR GOOD'
  if (v.includes('TOP')) return 'BACK ON TOP OF YOUR DECK'
  if (v.includes('HAND')) return 'INTO YOUR HAND'
  return v
}

export function DropZone({ source, verb, words, picked, limit, onBack, onReadSource, destroy, ordered }: {
  source: CardFaceData; verb: string; words: string; picked: { key: string; card: CardFaceData }[]; limit: number
  onBack: (key: string) => void; onReadSource?: () => void; destroy: boolean
  /** 6d: put in order: each placed card numbered (1 is drawn first) */
  ordered?: boolean
}) {
  // Emerald Dawn: its own cinematic band, every place shown (edGround.tsx)
  if (wlPoolKey() === 'balanced') return <EdChoiceBand verb={verb} words={words} source={source} picked={picked} limit={limit} {...(ordered ? { ordered } : {})} destroy={destroy} onBack={onBack} {...(onReadSource ? { onReadSource } : {})} />
  const tight = viewH() < 700
  // Emerald Dawn: the pick gets a green newsroom ground, a kicker ribbon and larger cards, the art first
  const ed = wlPoolKey() === 'balanced' && !destroy
  const big = ed && !tight && viewW() >= 420
  const w = big ? 92 : tight ? 70 : 84, h = big ? 130 : tight ? 100 : 118
  // two places at most (design 6a, 6d): the cards placed last and the next empty one
  const shown = picked.slice(picked.length < limit ? -1 : -2)
  const empty = Math.max(0, Math.min(limit, 2) - shown.length)
  const mini = (card: CardFaceData, st?: React.CSSProperties) => <CardFace card={card} variant="mini" riseBand={false} nameSize={12.5} style={{ width: w, height: h, boxShadow: '3px 3px 0 #000', ...st }} />
  return (
    <div style={{ flex: 'none', position: 'relative', overflow: 'hidden', margin: '0 -12px', padding: destroy ? '12px 12px 38px' : ed ? '22px 12px 34px' : '12px 12px 34px', display: 'flex', alignItems: 'center', gap: 12,
      background: destroy ? color.alarm : ed ? '#12372a' : color.ink, color: color.card, ...(destroy ? { clipPath: TORN } : {}) }}>
      <RaysLayer a={destroy ? '#c51f1c' : ed ? '#12372a' : '#2b2119'} b={destroy ? '#d8392f' : ed ? '#1b4d39' : '#3a2e24'} />
      {ed ? <span aria-hidden style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(255,255,255,.08) 1px, transparent 1.6px)', backgroundSize: '6px 6px', pointerEvents: 'none' }} /> : null}
      {ed ? <span aria-hidden style={{ position: 'absolute', left: 0, top: 0, height: 15, padding: '0 10px 0 8px', background: color.ink, color: color.gold, borderBottomRightRadius: 6, fontFamily: font.display, fontSize: 11, letterSpacing: '.12em', lineHeight: '15px', zIndex: 2 }}>★ {verb.toUpperCase()}</span> : null}
      <div style={{ position: 'relative', display: 'flex', gap: 6, flex: 'none' }}>
        {shown.map((c, i) => (
          <div key={c.key} style={{ position: 'relative', transform: `rotate(${[-4, 3, -2][i]}deg)` }}>
            {mini(c.card)}
            {ordered ? <span style={{ position: 'absolute', left: -8, top: -8, zIndex: 3, width: 26, height: 26, borderRadius: '50%', border: '2px solid ' + color.ink, background: color.gold, color: color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 16 }}>{picked.length - shown.length + i + 1}</span> : null}
            {destroy ? <span aria-hidden style={{ position: 'absolute', left: '50%', top: '42%', transform: 'translate(-50%,-50%) rotate(-12deg)', fontFamily: font.display, fontSize: 24, color: color.gold, WebkitTextStroke: '1.5px ' + color.ink, letterSpacing: '.03em', whiteSpace: 'nowrap' }}>RRRIP!</span> : null}
            <button onClick={() => onBack(c.key)} data-sfx="unselect" style={{ position: 'absolute', left: '50%', bottom: -29, transform: 'translateX(-50%)', height: 26, padding: '0 9px', borderRadius: 13, border: '2px solid ' + color.ink, background: color.card, color: color.ink, fontFamily: font.display, fontSize: 13, letterSpacing: '.04em', whiteSpace: 'nowrap', cursor: 'pointer' }}>↩ BACK</button>
          </div>
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <div key={'e' + i} style={{ width: w, height: h, flex: 'none', border: '2.5px dashed ' + color.mutedOnInk, borderRadius: 6, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, color: color.mutedOnInk, fontFamily: font.body, fontWeight: 700, fontSize: 12, lineHeight: 1.25, textAlign: 'center', padding: 4, boxSizing: 'border-box' }}>
            <span style={{ width: 28, height: 28, borderRadius: '50%', border: '2px dashed currentColor', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 17 }}>{picked.length + i + 1}</span>
            {i === 0 ? (ordered && picked.length ? 'Under it' : verb.toUpperCase() === 'SEND AWAY' ? 'Tap a Caravan card to send away' : verb.toUpperCase() === 'DREDGE' || verb.toUpperCase() === 'RECALL' ? 'Tap a card from your pile' : verb.toUpperCase() === 'DEVOUR' ? 'Tap a card: hand or pile' : ordered || verb.toUpperCase().endsWith('ON TOP') ? 'Tap a card' : 'Tap a card in your hand') : null}
          </div>
        ))}
      </div>
      <div style={{ position: 'relative', flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12, lineHeight: 1.25, letterSpacing: '.04em', color: destroy ? color.card : color.mutedOnInk }}>{words}</span>
        <span style={{ fontFamily: font.display, fontSize: tight ? 26 : 30, lineHeight: 1, letterSpacing: '.03em', color: color.gold }}>{picked.length} OF {limit}</span>
        {ordered ? <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.mutedOnInk }}>1 is drawn first</span> : null}
        {/* 14b: discarding a Madness card says what you get */}
        {!destroy ? picked.map(c => madnessOf(c.card)).filter((x): x is string => !!x).map((m, i) => <span key={i} style={{ marginTop: 2 }}><MadnessTag text={m} /></span>) : null}
        <span className="sr-only">{verb}</span>
      </div>
      <div role={onReadSource ? 'button' : undefined} aria-label={'Read ' + source.name} onClick={onReadSource}
        style={{ position: 'relative', flex: 'none', transform: 'rotate(4deg)', cursor: onReadSource ? 'pointer' : undefined }}>
        {mini(source, { width: tight ? 62 : 70, height: tight ? 88 : 98 })}
        {onReadSource ? <span style={{ position: 'absolute', left: '50%', bottom: -22, transform: 'translateX(-50%)', height: 24, padding: '0 8px', borderRadius: 12, border: '2px solid ' + color.ink, background: color.card, color: color.ink, display: 'flex', alignItems: 'center', fontFamily: font.display, fontSize: 12, letterSpacing: '.04em', whiteSpace: 'nowrap' }}>TAP TO READ</span> : null}
      </div>
    </div>
  )
}

/** A card to pick, stood up (the choice's hcd): cost and name, the picture, the text unless compact, READ. */
function PickTile({ card, compact, anchor, onPress, onRead, sfx }: { card: CardFaceData; compact: boolean; anchor: string; onPress: () => void; onRead?: () => void; sfx?: string }) {
  const a = typeColor[card.type] ?? color.card
  // Saltroad: the name bar in the card's House colours, as in the hand (corpsLook), never the type's tint
  const co = dcSkin() === 'salt' ? corpsLook(card) : null
  return (
    // data-dc: the motion's anchor (a card turned over lands here, a discard flies from here), as the hand's tiles
    <div role="button" aria-label={card.name} onClick={onPress} data-sfx={sfx ?? 'select'} data-dc={anchor} style={{ position: 'relative', minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', cursor: 'pointer',
      background: color.card, color: color.ink, border: '2px solid ' + color.ink, borderRadius: radius.tile, boxShadow: '3px 3px 0 #000' }}>
      <div style={{ flex: 'none', minHeight: compact ? 22 : 26, display: 'flex', alignItems: 'stretch', gap: 4, paddingRight: 4, borderBottom: '2px solid ' + color.ink, background: co ? co.bar : `color-mix(in oklch, ${a} 40%, ${color.card})`, ...(co ? { color: co.barInk } : {}) }}>
        <span style={{ width: compact ? 20 : 24, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRight: '2px solid ' + color.ink, background: color.white, color: color.ink, fontFamily: font.display, fontSize: compact ? 15 : 17 }}>{card.cost}</span>
        <span style={{ flex: 1, minWidth: 0, alignSelf: 'center', padding: '2px 0', fontFamily: font.display, fontSize: compact || viewH() < 700 || viewW() < 400 ? 11.5 : 13.5, letterSpacing: '0', lineHeight: 0.95, overflow: 'hidden', display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: compact ? 1 : 3, overflowWrap: 'anywhere', ...(co?.barShadow ? { textShadow: co.barShadow } : {}) }}>{card.name.toUpperCase()}</span>
      </div>
      <CardArt cardId={card.id} type={card.type} iconSize={34} style={{ flex: '1 1 0', minHeight: 24, borderBottom: compact ? 0 : '2px solid ' + color.ink }} />
      {compact ? null : <div style={{ flex: '0 1 auto', minHeight: 40, maxHeight: '62%', overflowY: 'auto', padding: '4px 5px 30px', fontFamily: font.body, fontWeight: 700, fontSize: viewH() < 700 ? 10.5 : 11.5, lineHeight: 1.25 }}>{card.text ? card.text.replace(/\n/g, ' ').split(/Madness\s*[—-]\s*/).flatMap((part, i, all) => i === 0 ? [<span key={i}>{part} </span>] : [<span key={'m' + i} style={{ display: 'inline-flex', verticalAlign: 'middle', padding: '1px 3px', marginRight: 3, background: color.madness, borderRadius: 2 }}><MadnessMark size={10} /></span>, <span key={i}>{part}{i < all.length - 1 ? ' ' : ''}</span>]) : '(No effect)'}</div>}
      {onRead ? <button data-sfx="read" onClick={e => { e.stopPropagation(); onRead() }} style={{ position: 'absolute', right: -2, bottom: -2, width: compact ? 44 : 48, height: compact ? 26 : 28, zIndex: 3, border: 0, borderRadius: '6px 0 4px 0', background: color.ink, color: color.card, fontFamily: font.display, fontSize: compact ? 13 : 14, letterSpacing: '.04em', cursor: 'pointer' }}>READ</button> : null}
    </div>
  )
}

/** The cards to pick from: three across with their text up to six, three across compact up to nine, four across
 *  after; a picked card leaves its ghost. */
/** Two-Face (Round A 7a): the screen split into his two sides, paper and ink, a coin each (the costs it means under it),
 *  the card on the seam (tap to read), and what's in your deck. The called coin turns gold with ✓. */
export function TwoFaceCoins({ source, call, onCall, deckCosts, onReadSource }: {
  source: CardFaceData; call: string | null; onCall: (id: 'even' | 'odd') => void; deckCosts: number[]; onReadSource?: () => void
}) {
  const tight = viewH() < 700
  const cs = tight ? 112 : 132
  const by = new Map<number, number>()
  for (const c of deckCosts) by.set(c, (by.get(c) ?? 0) + 1)
  const deckLine = 'Your deck: ' + deckCosts.length + ' card' + (deckCosts.length === 1 ? '' : 's') + [...by.entries()].sort((a, b) => a[0] - b[0]).map(([c, n]) => ' · ' + n + ' cost ' + c).join('')
  const coin = (id: 'even' | 'odd', digits: number[], dark: boolean) => {
    const on = call === id
    return (
      <div role="button" data-sfx="coinCall" aria-pressed={on} onClick={() => onCall(id)} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: '16px 8px 48px', cursor: 'pointer', color: dark ? color.card : color.ink }}>
        <div style={{ position: 'relative', width: cs, height: cs, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'transform 160ms',
          ...(on ? { background: color.gold, color: color.ink, border: '3px solid ' + color.ink, transform: 'translateY(-6px) scale(1.04)', boxShadow: '0 0 0 4px ' + color.ink + ', 0 10px 0 4px #000' }
            : dark ? { background: '#3a2e24', border: '3px solid ' + color.card, boxShadow: '0 6px 0 #1b140f, 4px 10px 0 #000' } : { background: color.card, border: '3px solid ' + color.ink, boxShadow: '0 6px 0 ' + color.ink + ', 4px 10px 0 #000' }) }}>
          <span aria-hidden style={{ position: 'absolute', inset: 8, borderRadius: '50%', border: '2px dashed currentColor', opacity: 0.45 }} />
          {on ? <span style={{ position: 'absolute', top: 4, right: 4, width: 32, height: 32, borderRadius: '50%', background: color.ink, color: color.gold, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 17 }}>✓</span> : null}
          <span style={{ position: 'relative', fontFamily: font.display, fontSize: tight ? 38 : 46, letterSpacing: '.03em', lineHeight: 1 }}>{id.toUpperCase()}</span>
        </div>
        <div style={{ display: 'flex', gap: 3 }}>{digits.map(d => <span key={d} style={{ width: 24, height: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', background: color.white, color: color.ink, border: '2px solid ' + color.ink, fontFamily: font.display, fontSize: 17 }}>{d}</span>)}</div>
        <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12 }}>{on ? 'Your call' : 'Tap to call it'}</span>
      </div>
    )
  }
  return (
    <div style={{ flex: '1 1 0', minHeight: 0, position: 'relative', margin: '0 -12px', display: 'grid', gridTemplateColumns: '1fr 1fr', overflow: 'hidden', borderTop: '3px solid ' + color.ink,
      background: 'linear-gradient(100deg, #efe0bf 0 50%, ' + color.ink + ' 50% 100%)' }}>
      {coin('even', [0, 2, 4, 6, 8], false)}
      {coin('odd', [1, 3, 5, 7, 9], true)}
      {wlPoolKey() === 'balanced' ? <><EdScene label="Two-Face" fan="45%" /><Shout size={tight ? 26 : 32} className="dc-anim dc-slam dc-ease-snap" style={{ position: 'absolute', left: 10, top: 22, zIndex: 2, transform: 'rotate(-4deg)' }}>CALL IT!</Shout></> : null}
      <div role={onReadSource ? 'button' : undefined} aria-label={'Read ' + source.name} onClick={onReadSource}
        style={{ position: 'absolute', left: '50%', top: 14, transform: 'translateX(-50%) rotate(-4deg)', zIndex: 2, cursor: onReadSource ? 'pointer' : undefined }}>
        <CardFace card={source} variant="mini" riseBand={false} nameSize={12.5} style={{ width: tight ? 62 : 74, height: tight ? 88 : 104, boxShadow: '3px 3px 0 #000' }} />
        {onReadSource ? <span style={{ position: 'absolute', left: '50%', bottom: -22, transform: 'translateX(-50%)', height: 24, padding: '0 8px', borderRadius: 12, border: '2px solid ' + color.ink, background: color.card, color: color.ink, display: 'flex', alignItems: 'center', fontFamily: font.display, fontSize: 12, letterSpacing: '.04em', whiteSpace: 'nowrap' }}>TAP TO READ</span> : null}
      </div>
      <div style={{ position: 'absolute', left: '50%', bottom: 12, transform: 'translateX(-50%)', background: color.card, color: color.ink, border: '2px solid ' + color.ink, borderRadius: 14, padding: '4px 12px', whiteSpace: 'nowrap', boxShadow: '2px 2px 0 #000', fontFamily: font.body, fontWeight: 700, fontSize: 12.5 }}>{deckLine}</div>
    </div>
  )
}

export function PickGrid({ cards, selected, ghost, onToggle, onRead, destroy }: {
  cards: { key: string; card: CardFaceData }[]; selected: string[]; ghost: string; onToggle: (key: string) => void; onRead?: (key: string) => void
  /** picking tears the card (the sound is rrrip, not select) */
  destroy?: boolean
}) {
  const n = cards.length
  const cols = n >= 10 ? 4 : 3
  const compact = n > 6
  const tight = viewH() < 700
  const rowMin = compact ? (tight ? 100 : 118) : tight ? 150 : 170
  // the rows share the height (they grow on a tall phone), at most this tall each
  const rowMax = compact ? 200 : n <= 3 ? 760 : 290
  const rows = Math.ceil(n / cols)
  return (
    <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
    <div style={{ flex: 'none', height: `min(100%, ${rows * rowMax + (rows - 1) * 8 + 8}px)`, display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(${rowMin}px, 1fr))`, gap: 8, padding: '2px 2px 6px' }}>
      {cards.map(c => selected.includes(c.key)
        ? <div key={c.key} style={{ border: '2.5px dashed #b9ad9a', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 12, color: color.muted, cursor: 'pointer' }} data-sfx="unselect" onClick={() => onToggle(c.key)}>{ghost}</div>
        : <PickTile key={c.key} anchor={'hand:' + c.key} card={c.card} compact={compact} sfx={destroy ? 'rrrip' : 'select'} onPress={() => onToggle(c.key)} {...(onRead ? { onRead: () => onRead(c.key) } : {})} />)}
    </div>
    </div>
  )
}
