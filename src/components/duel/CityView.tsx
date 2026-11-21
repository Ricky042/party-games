// 7 Wonders Duel, round 2: a city as a place you go to (HANDOFF_SEVENWONDERS.md §5.5). The camera glides down to
// your city (or up to theirs); the table's edge stays in view. Districts by colour, each card readable (name and
// effect at 16 px), the Wonders, the science, what it makes, the points so far. It scrolls inside itself.

import type { ReactNode } from 'react'
import type { Card, CardColour, ProgressToken, Science, Wonder } from '../../types/duel'
import type { CitySummary, CostView } from './view'
import { COLOURS, SCIENCE_ORDER, RESOURCE_ORDER, PROGRESS, PROGRESS_ART } from './art'
import { Effects, ColourMark, ScienceGlyph, ResourceChip, Coin, Glyph, LABEL_FONT } from './glyphs'
import { WonderPlaque } from './Lift'
import { DISTRICTS } from './Pieces'
import { useSkin } from './Scene'
import { TYPE } from './skin'

function H({ children, right }: { children: ReactNode; right?: ReactNode }) {
  const skin = useSkin()
  return <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, margin: '14px 0 6px' }}>
    <h3 style={{ ...skin.display, fontSize: 22, lineHeight: '26px', margin: 0, color: skin.plateInk }}>{children}</h3>
    {right && <span style={{ marginLeft: 'auto', ...LABEL_FONT, fontSize: TYPE.small, color: skin.plateInkSoft }}>{right}</span>}
  </div>
}

export function ProgressBadge({ token, size = 40 }: { token: ProgressToken; size?: number }) {
  return (
    <span title={token.name} style={{ width: size, height: size, borderRadius: '50%', background: PROGRESS.disc, boxShadow: `inset 0 0 0 2.5px ${PROGRESS.rim}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
      <Glyph d={PROGRESS_ART[token.id] ?? ''} size={size * 0.6} color={PROGRESS.ink} sw={1.8} />
    </span>
  )
}

export function CityView({ city, side, cards, wonders, progress, points, onBack, onReadWonder, backLabel = 'Back to the table' }: {
  city: CitySummary; side: 'you' | 'them'
  cards: Card[]
  wonders: { wonder: Wonder; state: 'open' | 'built' | 'out'; cost?: CostView | null }[]
  progress: ProgressToken[]
  points: [string, number][]
  onBack?: () => void
  /** tap a Wonder: read it in full */
  onReadWonder?: (id: string) => void
  /** the back button's words (the end screen: "Back to the count") */
  backLabel?: string
}) {
  const skin = useSkin()
  const by = new Map<CardColour, Card[]>()
  cards.forEach(c => by.set(c.colour, [...(by.get(c.colour) ?? []), c]))
  const distinct = new Set<Science>(city.science)
  return (
    // fills its place (flex: 1): the place itself carries the plate behind the notch or the home indicator
    <div style={{ position: 'relative', flex: 1, minHeight: 0, background: skin.plate, borderRadius: side === 'you' ? '22px 22px 0 0' : '0 0 22px 22px', boxShadow: `0 0 0 1px ${skin.plateEdge}`, color: skin.plateInk, display: 'flex', flexDirection: 'column' }}>
      <button type="button" data-sfx="cityClose" className="pg-focus" onClick={onBack} aria-label={backLabel} style={{ height: 44, flex: 'none', border: 'none', background: 'transparent', color: skin.plateInkSoft, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, ...LABEL_FONT, fontSize: TYPE.small, fontWeight: 600, cursor: 'pointer', order: side === 'you' ? 0 : 2 }}>
        <Glyph d={side === 'you' ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} size={18} /> {backLabel}
      </button>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', touchAction: 'pan-y', padding: '0 16px 16px', order: 1 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {points.map(([l, n]) => (
            <span key={l} style={{ minWidth: 64, padding: '6px 10px', borderRadius: 12, background: '#2E2523', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <span style={{ ...LABEL_FONT, fontSize: 20, fontWeight: 750 }}>{n}</span>
              <span style={{ ...LABEL_FONT, fontSize: TYPE.small, color: skin.plateInkSoft }}>{l}</span>
            </span>
          ))}
        </div>
        <H right={`${cards.length} cards`}>Districts</H>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {DISTRICTS.filter(c => by.has(c)).map(c => (
            <div key={c} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <span style={{ width: 92, flex: 'none', display: 'flex', alignItems: 'center', gap: 6, paddingTop: 4 }}><ColourMark colour={c} size={24} /><span style={{ ...LABEL_FONT, fontSize: TYPE.small, fontWeight: 700 }}>{COLOURS[c].short}</span></span>
              <span style={{ display: 'flex', flexWrap: 'wrap', gap: 6, flex: 1 }}>
                {by.get(c)!.map(card => (
                  <span key={card.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 8px', borderRadius: 10, background: skin.card.face, color: skin.card.ink, boxShadow: `inset 3px 0 0 ${COLOURS[c].band}` }}>
                    <span style={{ ...LABEL_FONT, fontSize: TYPE.body, fontWeight: 600 }}>{card.name}</span>
                    <Effects effects={card.effects} size={20} compact gap={2} />
                  </span>
                ))}
              </span>
            </div>
          ))}
          {!cards.length && <span style={{ ...LABEL_FONT, fontSize: TYPE.body, color: skin.plateInkSoft }}>Nothing built yet.</span>}
        </div>
        <H right={`${distinct.size} of 6 different`}>Science</H>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{SCIENCE_ORDER.map(s => <ScienceGlyph key={s} s={s} size={36} dim={!distinct.has(s)} />)}</div>
        <H>Makes every turn</H>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          {RESOURCE_ORDER.map(r => <span key={r} style={{ display: 'flex', alignItems: 'center', gap: 4, opacity: city.produce[r] ? 1 : 0.45 }}><ResourceChip r={r} size={26} /><span style={{ ...LABEL_FONT, fontSize: 18, fontWeight: 750 }}>{city.produce[r] ?? 0}</span></span>)}
          {city.choices.map((ch, i) => <span key={i} style={{ display: 'flex', gap: 2, padding: 3, borderRadius: 8, boxShadow: `inset 0 0 0 1px ${skin.plateEdge}` }}>{ch.map(r => <ResourceChip key={r} r={r} size={20} />)}</span>)}
        </div>
        <H right={`${wonders.filter(w => w.state === 'built').length} built`}>Wonders</H>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>{wonders.map(w => <WonderPlaque key={w.wonder.id} wonder={w.wonder} state={w.state} cost={w.cost} width="100%" compact onRead={onReadWonder && (() => onReadWonder(w.wonder.id))} />)}</div>
        <H>Progress tokens</H>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {progress.length ? progress.map(t => <span key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 6 }}><ProgressBadge token={t} size={36} /><span style={{ ...LABEL_FONT, fontSize: TYPE.body }}>{t.name}</span></span>)
            : <span style={{ ...LABEL_FONT, fontSize: TYPE.body, color: skin.plateInkSoft }}>None yet.</span>}
        </div>
        <H><span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Coin n={city.coins} size={26} /> coins</span></H>
      </div>
    </div>
  )
}
