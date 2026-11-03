// What happened at the table, for both sets: the log (read from the seats' row, the ribbon's sheet), the panel that tells
// a player what was done to them, and the recap of what the last player bought. Not from a design round: built from the
// Newsstand's parts at the user's request; the words come from view.ts.
import { useEffect, useState } from 'react'
import type { HappenedItem, LogTurn, TurnRecapData } from './view'
import { faceOf } from './view'
import { CardArt } from './CardArt'
import { CardFace } from './CardFace'
import { CardView } from './Views'
import { PrimaryButton } from './BottomBar'
import { mo } from './Frame'
import { color, font, night, radius } from './tokens'
import { useDcNight } from './night'
import { baseId } from '../../utils/dcLogic'

const useTone = () => {
  const dark = useDcNight()
  return { dark, band: dark ? night.band : color.ink, edge: dark ? night.mystic : color.gold, line: dark ? 'rgba(143,211,208,.25)' : 'rgba(246,238,219,.2)' }
}

/** A small picture of a card, or a dot when the row has no card. */
function RowArt({ inst }: { inst?: string }) {
  if (!inst) return <i aria-hidden style={{ flex: 'none', width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', color: color.mutedOnInk, fontStyle: 'normal' }}>·</i>
  const c = faceOf(inst)
  return <CardArt cardId={c.id} type={c.type} iconSize={22} fit style={{ flex: 'none', width: 34, height: 34, border: '1.5px solid ' + color.card, borderRadius: 4, position: 'relative', overflow: 'hidden' }} />
}

/** The log itself: newest turn first, a row per thing that happened; a row with a card opens it. */
export function LogRows({ turns, onCard }: { turns: LogTurn[]; onCard: (inst: string) => void }) {
  const t = useTone()
  if (!turns.length) return <div style={{ padding: 24, textAlign: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 14, color: color.mutedOnInk }}>Nothing has happened yet.</div>
  return (
    <>
      {turns.map(turn => (
        <div key={turn.n} style={{ display: 'flex', flexDirection: 'column' }}>
          {/* a pixel above the top, and its shadow above that: a phone's rounding left a hairline over it where the rows
              scrolling under showed through */}
          <div style={{ position: 'sticky', top: -1, zIndex: 1, background: t.band, boxShadow: '0 -6px 0 ' + t.band, padding: '9px 0 4px', borderBottom: '1.5px solid ' + t.edge, fontFamily: font.display, fontSize: 18, letterSpacing: '.04em', color: t.edge, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            ▶ {turn.title}
          </div>
          {turn.rows.map(r => {
            const press = r.card ? () => onCard(r.card!) : undefined
            return (
              <div key={r.n} role={press ? 'button' : undefined} onClick={press} style={{ display: 'flex', alignItems: 'center', gap: 9, minHeight: 44, padding: '4px 0', borderBottom: '1px solid ' + t.line, cursor: press ? 'pointer' : undefined }}>
                <RowArt inst={r.card} />
                <div style={{ flex: 1, minWidth: 0, fontFamily: font.body, fontWeight: 700, fontSize: 14, lineHeight: 1.22, color: color.card }}>{r.line}</div>
                {press ? <span aria-hidden style={{ flex: 'none', fontFamily: font.display, fontSize: 18, color: t.edge }}>›</span> : null}
              </div>
            )
          })}
        </div>
      ))}
    </>
  )
}

/** The log as its own sheet, from the LOG button beside the seats, on any screen. */
export function LogSheet({ turns, onClose }: { turns: LogTurn[]; onClose: () => void }) {
  const t = useTone()
  const [reading, setReading] = useState<string | null>(null)
  if (reading) return <div style={{ position: 'fixed', inset: 0, zIndex: 57 }}><CardView card={faceOf(reading, false)} where="FROM THE LOG" power={0} onBack={() => setReading(null)} /></div>
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 57 }}>
      <div aria-hidden onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.45)' }} />
      <div role="dialog" aria-label="What has happened" className="dc-anim dc-rise dc-ease-out"
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: 'calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) + 42px)', background: t.band, color: color.card,
          borderTop: '2.5px solid ' + t.edge, borderRadius: '14px 14px 0 0', display: 'flex', flexDirection: 'column', ...mo({ '--d': '220ms', '--y': '60px' }) }}>
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px 6px' }}>
          <span style={{ flex: 1, fontFamily: font.display, fontSize: 26, letterSpacing: '.04em', lineHeight: 1 }}>WHAT HAPPENED</span>
          <button onClick={onClose} aria-label="Close" style={{ width: 44, height: 44, flex: 'none', border: '2px solid ' + color.card, borderRadius: '50%', background: 'transparent', color: color.card, fontFamily: font.body, fontWeight: 700, fontSize: 20, cursor: 'pointer' }}>✕</button>
        </div>
        <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', padding: '0 12px calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 12px)' }}>
          <LogRows turns={turns} onCard={setReading} />
        </div>
      </div>
    </div>
  )
}

/** Something was done to your cards while you weren't choosing: what, and whose card did it. Stays until you tap OK. */
export function HappenedPanel({ items, onDone }: { items: HappenedItem[]; onDone: () => void }) {
  const t = useTone()
  const [reading, setReading] = useState<string | null>(null)
  const sources = [...new Set(items.map(x => x.source))]
  if (reading) return <div style={{ position: 'fixed', inset: 0, zIndex: 58 }}><CardView card={faceOf(reading, false)} where="WHAT HAPPENED TO YOU" power={0} onBack={() => setReading(null)} /></div>
  return (
    <div role="alertdialog" aria-label="What happened to you" style={{ position: 'fixed', inset: 0, zIndex: 58, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '12px', boxSizing: 'border-box', background: 'rgba(0,0,0,.55)' }}>
      <div className="dc-anim dc-slam dc-ease-snap" style={{ display: 'flex', flexDirection: 'column', maxHeight: '100%', background: t.band, color: color.card, border: '3px solid ' + t.edge, borderRadius: radius.cover, boxShadow: '4px 4px 0 #000', overflow: 'hidden',
        ...mo({ '--d': '220ms', '--k': 1.2, '--ra': '-2deg', '--rb': '0deg' }) }}>
        <div style={{ flex: 'none', padding: '12px 14px 6px', fontFamily: font.display, fontSize: 27, letterSpacing: '.04em', lineHeight: 1, color: color.gold }}>WHAT HAPPENED TO YOU</div>
        <div style={{ flex: '0 1 auto', minHeight: 0, overflowY: 'auto', padding: '0 14px 8px' }}>
          {sources.map(src => (
            <div key={src}>
              {src ? <div style={{ padding: '6px 0 2px', fontFamily: font.body, fontWeight: 700, fontSize: 12.5, letterSpacing: '.06em', color: color.mutedOnInk }}>{src.toUpperCase()}</div> : null}
              {items.filter(x => x.source === src).map(x => (
                <div key={x.n} role={x.card ? 'button' : undefined} onClick={x.card ? () => setReading(x.card!) : undefined} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 48, padding: '4px 0', cursor: x.card ? 'pointer' : undefined }}>
                  <RowArt inst={x.card} />
                  <div style={{ flex: 1, minWidth: 0, fontFamily: font.body, fontWeight: 700, fontSize: 15, lineHeight: 1.22 }}>{x.line}</div>
                </div>
              ))}
            </div>
          ))}
        </div>
        <div style={{ flex: 'none', padding: '8px 12px 12px' }}><div style={{ display: 'flex' }}><PrimaryButton onPress={onDone}>OK</PrimaryButton></div></div>
      </div>
    </div>
  )
}

/** Handing over: what the last player bought and defeated, so it isn't lost when their turn is swept away. Over the
 *  top of the screen for a while (a tap closes it); the log keeps it after. */
export function TurnRecap({ recap, onDone, ms = 7000 }: { recap: TurnRecapData; onDone: () => void; ms?: number }) {
  const t = useTone()
  useEffect(() => {
    const id = window.setTimeout(onDone, ms)
    return () => clearTimeout(id)
    // the moment it shows starts the clock
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const shown = recap.cards.slice(0, 5)
  return (
    <div role="status" className="dc-anim dc-rise dc-ease-out"
      style={{ position: 'fixed', left: 8, right: 8, top: 'calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) + 48px)', zIndex: 42, display: 'flex', flexDirection: 'column', gap: 6, padding: '7px 9px 9px', background: t.band, color: color.card,
        border: '2.5px solid ' + t.edge, borderRadius: 8, boxShadow: '3px 3px 0 #000', cursor: 'pointer', ...mo({ '--d': '240ms', '--y': '-24px' }) }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span style={{ flex: 1, minWidth: 0, fontFamily: font.display, fontSize: 18, letterSpacing: '.04em', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: t.edge }}>{recap.name.toUpperCase()}’S LAST TURN</span>
        <span style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 11.5, color: color.mutedOnInk }}>Tap to close</span>
      </div>
      <div style={{ display: 'flex', gap: 6, overflow: 'hidden' }}>
        {shown.map(c => (
          <div key={c.inst} style={{ flex: '0 1 62px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <CardFace card={faceOf(baseId(c.inst))} variant="mini" style={{ width: '100%', height: 78 }} />
            <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.04em', textAlign: 'center', whiteSpace: 'nowrap', color: c.how === 'DEFEATED' ? color.gold : color.card }}>{c.how}</span>
          </div>
        ))}
        {recap.cards.length > shown.length ? <div style={{ alignSelf: 'center', fontFamily: font.display, fontSize: 20 }}>+{recap.cards.length - shown.length}</div> : null}
      </div>
      {/* a tap anywhere on it closes it: a button over the whole of it, since a phone can let a tap on its cards go by */}
      <button onClick={onDone} aria-label="Close" style={{ position: 'absolute', inset: 0, zIndex: 1, margin: 0, padding: 0, border: 0, background: 'transparent', cursor: 'pointer' }} />
    </div>
  )
}
