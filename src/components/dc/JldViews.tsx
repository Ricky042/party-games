// Justice League Dark's own pieces for the DC screens (final_A/dc-jld/README.md "Ritual Circle"), as plain views: the
// characters dealt (keep one), the Transform / Revert takeover, the Sealed toast, the ability chips, the score-pile
// medal. Everything comes in as props; DcGameScreen decides. Built in the Newsstand parts and motion-dc.css classes.
import type { CardFaceData } from './types'
import type { Seat } from './PlayerStrip'
import { CardArt } from './CardArt'
import { CardFace } from './CardFace'
import { PlayerStrip } from './PlayerStrip'
import { BottomBar, PrimaryButton, WaitingButton } from './BottomBar'
import { DcFrame, RaysLayer, Shout, mo } from './Frame'
import { color, font, night, radius } from './tokens'
import { viewH } from '../../design/simulate'

// ── The chip row ────────────────────────────────────────────────────────────────────────────────────────────────

/** Your score pile: the seal medal with its count. Tap opens Your cards › Score pile. */
export function ScoreMedal({ count, onOpen }: { count: number; onOpen: () => void }) {
  return (
    <button onClick={onOpen} data-dc="scorePile" aria-label={'Your score pile: ' + count + ' Sealed'}
      style={{ flex: 'none', minHeight: 44, minWidth: 44, padding: 0, background: 'transparent', border: 0, display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 5, height: 34, padding: '0 10px 0 6px', borderRadius: 17, background: night.mysticDeep, border: '2.5px solid ' + night.mystic,
        boxShadow: '2px 2px 0 #000', color: color.white, whiteSpace: 'nowrap' }}>
        <SealMark size={20} />
        <span style={{ fontFamily: font.display, fontSize: 18, lineHeight: 1 }}>{count}</span>
        <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.06em', color: night.mysticSoft }}>SEALED</span>
      </span>
    </button>
  )
}

/** The seal mark: a ring with a five-pointed star (svg/seal.svg). */
export function SealMark({ size = 22, tone = color.white }: { size?: number; tone?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ flex: 'none' }}>
      <circle cx="12" cy="12" r="10" fill="none" stroke={tone} strokeWidth="2" />
      <path d="M12 4.5 14.1 10.3 20.1 10.4 15.3 14 17 19.8 12 16.3 7 19.8 8.7 14 3.9 10.4 9.9 10.3Z" fill="none" stroke={tone} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}

export interface AbilityChipData { key: string; label: string; ready: boolean; paid?: boolean }

/** Your character's (or a Location's) ability you use: mystic USE while you can, dashed when you can't yet. */
export function AbilityChip({ a, onUse }: { a: AbilityChipData; onUse: (key: string) => void }) {
  return (
    <button onClick={a.ready ? () => onUse(a.key) : undefined} disabled={!a.ready} aria-label={a.label + (a.ready ? '' : ', not now')}
      style={{ flex: 'none', minHeight: 44, padding: 0, background: 'transparent', border: 0, display: 'flex', alignItems: 'center', cursor: a.ready ? 'pointer' : undefined }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 6, maxWidth: 230, minHeight: 34, padding: '2px 4px 2px 9px', borderRadius: 17, border: '2px ' + (a.ready ? 'solid' : 'dashed') + ' ' + night.mystic,
        background: 'transparent', color: color.card, opacity: a.ready ? 1 : 0.65 }}>
        <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11.5, lineHeight: 1.1, textAlign: 'left' }}>
          {a.paid ? <span style={{ display: 'block', fontSize: 9.5, letterSpacing: '.07em', color: night.mystic }}>PAY · ANY NUMBER OF TIMES</span> : null}
          {a.label}
        </span>
        <span style={{ flex: 'none', height: 26, padding: '0 9px', borderRadius: 13, background: a.ready ? night.mystic : 'transparent', color: a.ready ? color.ink : night.mystic,
          border: a.ready ? 0 : '1.5px dashed ' + night.mystic, display: 'flex', alignItems: 'center', fontFamily: font.display, fontSize: 14, letterSpacing: '.05em' }}>USE</span>
      </span>
    </button>
  )
}

// ── 02 · Characters dealt ───────────────────────────────────────────────────────────────────────────────────────

export interface CharacterChoice { id: string; name: string; text: string; paid?: string }

/** Two characters: tap one to keep it (a gold ring and a tick), then KEEP. After that, who's still choosing. */
export function CharactersView(p: {
  seats: Seat[]; choices: CharacterChoice[]; selected: string | null; onSelect: (id: string) => void; onKeep: () => void
  /** you've kept one: the names of those still choosing */
  waitingFor?: string[]; status: string
}) {
  const short = viewH() < 740
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 49, overflow: 'hidden', background: night.ground }}>
      <RaysLayer a={night.ground} b="#173b3f" spin={false} />
      <DcFrame on="none" style={{ color: color.card }}>
        <PlayerStrip seats={p.seats} />
        <div style={{ flex: 'none' }}>
          <Shout size={short ? 24 : 28} className="dc-anim dc-slam dc-ease-snap" style={mo({ '--d': '240ms', '--t': '200ms' })}>DEALT TWO · KEEP ONE</Shout>
          <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12.5, lineHeight: 1.25, color: color.mutedOnInk, marginTop: 4 }}>
            {p.waitingFor ? 'Kept. The other went back.' : 'Tap a character to choose it. The other goes back in the box.'}
          </div>
        </div>
        <div style={{ flex: '1 1 0', minHeight: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, alignItems: 'stretch' }}>
          {p.choices.map((c, i) => {
            const on = p.selected === c.id
            const gone = !!p.waitingFor && !on
            return (
              <button key={c.id} onClick={p.waitingFor ? undefined : () => p.onSelect(c.id)} aria-pressed={on} aria-label={c.name + '. ' + c.text}
                className="dc-anim dc-rise dc-ease-out"
                style={{ position: 'relative', minHeight: 0, display: 'flex', flexDirection: 'column', padding: 0, textAlign: 'left', background: color.card, color: color.ink,
                  border: (on ? 3.5 : 2.5) + 'px solid ' + (on ? color.gold : color.ink), borderRadius: radius.cover, boxShadow: on ? '0 0 0 3px ' + color.ink + ', 4px 4px 0 #000' : '4px 4px 0 #000',
                  overflow: 'hidden', opacity: gone ? 0.35 : 1, cursor: p.waitingFor ? undefined : 'pointer', ...mo({ '--d': '240ms', '--t': `${300 + 100 * i}ms` }) }}>
                <div style={{ flex: 'none', padding: '5px 8px', borderBottom: '2.5px solid ' + color.ink, fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.08em' }}>CHARACTER</div>
                <CardArt cardId={c.id} type="hero" iconSize={90} dot={5} fit style={{ flex: '1 1 auto', minHeight: 40, maxHeight: short ? 120 : 170, borderBottom: '2.5px solid ' + color.ink }} />
                <div style={{ flex: 'none', padding: '6px 8px 8px', display: 'flex', flexDirection: 'column', gap: 4, overflowY: 'auto', maxHeight: short ? 170 : 230 }}>
                  <div style={{ fontFamily: font.display, fontSize: 22, lineHeight: 0.95, letterSpacing: '.03em' }}>{c.name.toUpperCase()}</div>
                  {c.paid ? (
                    <div style={{ border: '2px solid ' + night.mysticDeep, background: '#e3efec', borderRadius: 4, padding: '3px 5px' }}>
                      <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 9.5, letterSpacing: '.07em', color: night.mysticDeep }}>PAY · ANY NUMBER OF TIMES</div>
                      <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12.5, lineHeight: 1.2 }}>{c.paid}</div>
                    </div>
                  ) : null}
                  <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12.5, lineHeight: 1.2 }}>{c.text}</div>
                </div>
                {on ? <div aria-hidden style={{ position: 'absolute', top: 4, right: 4, width: 26, height: 26, borderRadius: '50%', background: color.gold, border: '2px solid ' + color.ink,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 15 }}>✓</div> : null}
              </button>
            )
          })}
        </div>
        <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 12.5, lineHeight: 1.2, color: color.mutedOnInk }}>{p.status}</div>
        <BottomBar>
          {p.waitingFor ? <WaitingButton>{p.waitingFor.length ? 'WAITING FOR ' + p.waitingFor.length : 'STARTING…'}</WaitingButton>
            : p.selected ? <PrimaryButton onPress={p.onKeep}>KEEP {(p.choices.find(c => c.id === p.selected)?.name ?? '').toUpperCase()}</PrimaryButton>
            : <WaitingButton>PICK ONE</WaitingButton>}
        </BottomBar>
      </DcFrame>
    </div>
  )
}

// ── 05 · Transforming / Reverting ───────────────────────────────────────────────────────────────────────────────

/** The moment, over the hand: the old card dims and drops into your score pile; the new one rises, with its glow
 *  (Transform) or plain (Revert). Waits for the button. Reduced motion: motion-dc.css drops the travel. */
export function TransformView(p: { kind: 'transform' | 'revert'; from: CardFaceData; to: CardFaceData | null; captions: string[]; action: string; onDone: () => void }) {
  const tf = p.kind === 'transform'
  const short = viewH() < 740
  return (
    <div role="alertdialog" aria-label={(tf ? 'Transform: ' : 'Revert: ') + p.from.name} style={{ position: 'fixed', inset: 0, zIndex: 47, overflow: 'hidden', background: night.ground }}>
      <div className="dc-anim dc-fade-in" style={{ position: 'absolute', inset: 0, ...mo({ '--d': '200ms' }) }}>
        <RaysLayer a={night.ground} b={tf ? '#173b3f' : '#3d3127'} spin={false} />
      </div>
      <DcFrame on="none" style={{ color: color.card }}>
        <div style={{ flex: 'none', textAlign: 'center', paddingTop: 6 }}>
          <Shout size={short ? 42 : 52} className="dc-anim dc-slam dc-ease-snap" style={{ ...(tf ? {} : { color: color.card }), ...mo({ '--d': '240ms', '--t': '120ms', '--k': 2 }) }}>{tf ? 'TRANSFORM!' : 'REVERT'}</Shout>
        </div>
        <div style={{ flex: '1 1 0', minHeight: 0, position: 'relative' }}>
          <div aria-hidden style={{ position: 'absolute', left: '50%', top: '50%', width: 300, height: 300, margin: '-150px 0 0 -150px', borderRadius: '50%', border: '1.5px solid rgba(143,211,208,.35)' }} />
          <div aria-hidden style={{ position: 'absolute', left: '50%', top: '50%', width: 250, height: 250, margin: '-125px 0 0 -125px', borderRadius: '50%', border: '1.5px dashed rgba(143,211,208,.5)' }} />
          <div className="dc-anim dc-sink dc-ease-in dc-fwd" style={{ position: 'absolute', left: 4, top: '18%', transform: 'rotate(-13deg)', opacity: 0.35, ...mo({ '--d': '360ms', '--t': '480ms', '--y': '60px' }) }}>
            <CardFace card={p.from} variant="mini" style={{ width: short ? 96 : 116, height: short ? 150 : 180 }} />
          </div>
          {p.to ? (
            <div className="dc-anim dc-fly dc-ease-snap" style={{ position: 'absolute', right: 0, top: '4%', bottom: '4%', display: 'flex', alignItems: 'center', transform: 'rotate(3deg)', ...mo({ '--d': '420ms', '--t': '760ms', '--k0': 0.6, '--o0': 0 }) }}>
              <CardFace card={p.to} variant="full" sfx={false} style={{ width: short ? 190 : 214, maxHeight: '100%',
                boxShadow: tf ? '0 0 0 4px rgba(143,211,208,.35), 0 0 46px rgba(143,211,208,.55)' : '0 0 0 4px rgba(246,238,219,.25)' }} />
            </div>
          ) : (
            <div style={{ position: 'absolute', right: 10, top: '35%', width: 180, fontFamily: font.display, fontSize: 22, lineHeight: 1.1, color: night.mystic, textAlign: 'center' }}>NOTHING TO GAIN: NONE LEFT</div>
          )}
        </div>
        <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 7 }}>
          {p.captions.map((c, i) => (
            <div key={i} className="dc-anim dc-rise dc-ease-out" style={{ fontFamily: font.body, fontWeight: 700, fontSize: 13.5, lineHeight: 1.2, ...mo({ '--d': '200ms', '--t': `${1080 + 60 * i}ms` }) }}>{c}</div>
          ))}
        </div>
        <BottomBar><PrimaryButton onPress={p.onDone}>{p.action}</PrimaryButton></BottomBar>
      </DcFrame>
    </div>
  )
}

// ── 06 · Sealed ─────────────────────────────────────────────────────────────────────────────────────────────────

/** SEALED · CARD over the hand label, for 1.6 s; several at once share one ("3 SEALED"). */
export function SealToast({ title, line }: { title: string; line: string }) {
  return (
    <div role="status" className="dc-anim dc-rise dc-ease-out" style={{ position: 'absolute', left: 12, right: 12, top: 'min(396px, 48%)', zIndex: 35, display: 'flex', alignItems: 'center', gap: 10,
      background: night.mysticDeep, border: '2px solid ' + night.mystic, borderRadius: 8, boxShadow: '3px 3px 0 #000', padding: '8px 10px', color: color.white, pointerEvents: 'none',
      ...mo({ '--d': '200ms', '--y': '-14px' }) }}>
      <SealMark size={28} />
      <div style={{ minWidth: 0 }}>
        <div style={{ fontFamily: font.display, fontSize: 19, letterSpacing: '.04em', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</div>
        <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, lineHeight: 1.2, color: night.mysticSoft }}>{line}</div>
      </div>
    </div>
  )
}
