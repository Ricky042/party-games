// Emerald Dawn's "your deck" caption (the user, 2026-12-09: "my deck part of it is bad"): the order is hidden, so show what
// can be known: the cards you have seen on top, what the rest is made of by Corps colour, and what joins at the next reshuffle.
import { color, font } from './tokens'
import { CORPS, CORPS_HEX } from './wlLook'
import type { WlCorps } from './wlLook'

export interface DeckCardLite { name: string; corps: WlCorps | null }

export function EdDeckCaption({ deck, known, discard, returning }: { deck: DeckCardLite[]; known: string[]; discard: number; returning: number }) {
  const n = deck.length
  const by = new Map<string, number>()
  for (const c of deck) by.set(c.corps ?? 'none', (by.get(c.corps ?? 'none') ?? 0) + 1)
  const parts = [...by.entries()].sort((a, b) => b[1] - a[1])
  const hex = (k: string) => (k === 'none' ? '#8a7f6e' : CORPS_HEX[k as WlCorps].hex)
  const label = (k: string) => (k === 'none' ? 'Starters' : CORPS[k as WlCorps]?.name ?? k)
  const head = (t: string) => <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11, letterSpacing: '.1em', color: color.muted }}>{t}</div>
  return (
    <div data-dc="edDeck" style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 8, padding: '8px 10px', background: color.white, border: '2px solid ' + color.ink, boxShadow: '3px 3px 0 ' + color.ink }}>
      <div>
        {head('NEXT DRAWS')}
        {known.length ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
            {known.map((k, i) => (
              <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 26, padding: '0 9px 0 3px', borderRadius: 13, border: '2px solid ' + color.ink, background: color.card, fontFamily: font.display, fontSize: 14, letterSpacing: '.03em' }}>
                <b style={{ width: 20, height: 20, borderRadius: '50%', background: color.gold, border: '1.5px solid ' + color.ink, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 400, fontSize: 12 }}>{i + 1}</b>{k.toUpperCase()}
              </span>
            ))}
          </div>
        ) : <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12.5, marginTop: 3 }}>No card on top is known to you. Surveil shows the top of your deck.</div>}
      </div>
      <div>
        {head(`THEN, SHUFFLED · ${n} CARD${n === 1 ? '' : 'S'}`)}
        {n ? (
          <>
            <div aria-hidden style={{ display: 'flex', height: 12, marginTop: 5, border: '2px solid ' + color.ink, borderRadius: 6, overflow: 'hidden' }}>
              {parts.map(([k, c]) => <span key={k} style={{ flex: c, background: hex(k), borderRight: '1px solid ' + color.ink }} />)}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px 10px', marginTop: 5, fontFamily: font.body, fontWeight: 700, fontSize: 12 }}>
              {parts.map(([k, c]) => (
                <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <i style={{ width: 9, height: 9, borderRadius: 5, background: hex(k), border: '1.5px solid ' + color.ink }} />{c} {label(k)} · {Math.round((c / n) * 100)}%
                </span>
              ))}
            </div>
          </>
        ) : <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12.5, marginTop: 3 }}>Empty: your discard ({discard}) is shuffled in when you next draw.</div>}
      </div>
      <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.muted }}>
        At your next reshuffle your discard pile ({discard}) joins{returning ? `, with ${returning} returning card${returning === 1 ? '' : 's'} (Ember, Black Lantern)` : ''}.
      </div>
    </div>
  )
}
