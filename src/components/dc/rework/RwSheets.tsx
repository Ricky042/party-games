// The Rework's sheets in Direct Edition (design_handoff_rework/README.md §5, screens 30–34): your cards (with what's
// kept all game: Training counters and Mods), another player, the menu (Your Backstories, Keywords, table talk, leave),
// the Keywords sheet (all 15, one line each, never scrolls) and your Backstories read in full.
import type React from 'react'
import type { CardFaceData } from '../types'
import { DcFrame } from '../Frame'
import { rw, disp, num, body } from './theme'
import { Mark, SeatDisc, SubMark, TrainBadge } from './parts'
import type { MarkId } from './parts'
import { RwChip, RwDraftCard, RwMini } from './cards'
import { RwStrip, isShort } from './RwViews'
import type { RwChipData, RwSeat } from './RwViews'

/** A paper sheet under the strip: handle, title, Close ✕. */
function RwSheet({ title, sub, onClose, children, leading, right }: { title?: React.ReactNode; sub?: React.ReactNode; onClose: () => void; children: React.ReactNode; leading?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div role="dialog" className="dc-anim dc-rise dc-ease-out" style={{ flex: '1 1 0', minHeight: 0, margin: '0 -12px', background: rw.card, color: rw.ink, border: '2.5px solid ' + rw.ink, borderBottom: 'none', borderRadius: '14px 14px 0 0',
      padding: '10px 12px 0', paddingBottom: 'max(12px, calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 6px))', display: 'flex', flexDirection: 'column', gap: 10, boxShadow: '0 -4px 0 rgba(0,0,0,.15)', ...{ '--d': '240ms', '--y': '60px' } as React.CSSProperties }}>
      <i aria-hidden style={{ width: 40, height: 5, borderRadius: 3, background: rw.muted, opacity: 0.5, alignSelf: 'center', flex: 'none' }} />
      {title !== undefined || leading ? (
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10 }}>
          {leading}
          <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'baseline', gap: 8 }}>
            {title !== undefined ? <span style={disp(26)}>{title}</span> : null}
            {sub ? <span style={{ ...body(12, 600), color: rw.muted }}>{sub}</span> : null}
          </div>
          {right ?? (
            <button onClick={onClose} style={{ flex: 'none', minHeight: 44, minWidth: 44, padding: 0, background: 'transparent', border: 0, ...body(13, 700), color: rw.ink, cursor: 'pointer' }}>Close ✕</button>
          )}
        </div>
      ) : null}
      {children}
    </div>
  )
}

/** Segmented tabs: the active one ink. */
function RwTabs({ tabs, on, onTab }: { tabs: { id: string; label: string }[]; on: string; onTab: (id: string) => void }) {
  return (
    <div role="tablist" style={{ flex: 'none', display: 'flex', border: '2.5px solid ' + rw.ink, borderRadius: 6, overflow: 'hidden', height: 40, background: rw.white }}>
      {tabs.map((t, i) => (
        <button key={t.id} role="tab" aria-selected={t.id === on} onClick={() => onTab(t.id)} style={{ flex: 1, minWidth: 0, border: 0, borderLeft: i ? '2px solid ' + rw.ink : 0, background: t.id === on ? rw.ink : 'transparent', color: t.id === on ? rw.card : rw.ink,
          ...disp(15), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', cursor: 'pointer', padding: '0 4px' }}>{t.label}</button>
      ))}
    </div>
  )
}

/** A grid of minis (tap to read). */
function MiniGrid({ cards, onCard, note }: { cards: { key: string; card: CardFaceData }[]; onCard: (key: string) => void; note?: string }) {
  const w = isShort() ? 64 : 70
  return (
    <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
      {note ? <div style={{ ...body(12, 600), color: rw.muted }}>{note}</div> : null}
      {cards.length ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: '4px 4px 16px 8px' }}>
          {cards.map(c => <RwMini key={c.key} card={c.card} w={w} h={Math.round(w * 1.45)} onClick={() => onCard(c.key)} />)}
        </div>
      ) : <div style={{ ...body(14, 700), color: rw.muted, padding: 20, textAlign: 'center' }}>None</div>}
    </div>
  )
}

// ── 30 · Your cards ──

export interface PileTabData { id: string; label: string; cards: { key: string; card: CardFaceData }[]; note?: string }

export function RwPilesView({ seats, onSeat, onLog, owned, tabs, tab, onTab, kept, onCard, onClose }: {
  seats: RwSeat[]; onSeat: (id: string) => void; onLog: () => void; owned: number
  tabs: PileTabData[]; tab: string; onTab: (id: string) => void
  kept: { training: { name: string; n: number }[]; mods: { mod: string; on: string }[] }
  onCard: (key: string) => void; onClose: () => void
}) {
  const cur = tabs.find(t => t.id === tab) ?? tabs[0]
  return (
    <DcFrame>
      <RwStrip seats={seats} onSeat={onSeat} onLog={onLog} />
      <RwSheet title="Your cards" sub={`${owned} owned`} onClose={onClose}>
        <RwTabs tabs={tabs.map(t => ({ id: t.id, label: `${t.label} ${t.cards.length}` }))} on={cur.id} onTab={onTab} />
        {kept.training.length || kept.mods.length ? (
          <div style={{ flex: 'none', border: '2px solid ' + rw.ink, borderRadius: 6, padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 6, background: rw.white }}>
            <b style={disp(16)}>Kept all game</b>
            {kept.training.length ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                {kept.training.map((t, i) => (
                  <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, ...body(13, 600) }}><TrainBadge n={t.n} style={{ position: 'static' }} />{t.name}</span>
                ))}
              </div>
            ) : null}
            {kept.mods.map((m, i) => <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, ...body(13, 600) }}><Mark k="mod" size={14} />{m.mod} on {m.on}</span>)}
          </div>
        ) : null}
        <MiniGrid cards={cur.cards} onCard={onCard} note={cur.note} />
      </RwSheet>
    </DcFrame>
  )
}

// ── 31 · Another player ──

export function RwPlayerView({ seats, onSeat, onLog, seat, name, line, counts, chips, onChip, flipped, counters, villains, discardTop, onCard, onClose, mute }: {
  seats: RwSeat[]; onSeat: (id: string) => void; onLog: () => void; seat: number; name: string; line: string
  counts: { hand: number; deck: number; discard: number }; chips: RwChipData[]; onChip: (key: string) => void
  flipped: number; counters: number; villains: { key: string; card: CardFaceData }[]; discardTop?: string
  onCard: (key: string) => void; onClose: () => void; mute?: { on: boolean; onToggle: () => void }
}) {
  return (
    <DcFrame>
      <RwStrip seats={seats} onSeat={onSeat} onLog={onLog} />
      <RwSheet onClose={onClose} leading={<SeatDisc seat={seat} initial={name[0]?.toUpperCase() ?? '?'} size={52} />}
        title={name} sub={undefined}
        right={mute ? (
          <button onClick={mute.onToggle} aria-pressed={mute.on} style={{ flex: 'none', height: 44, padding: '0 12px', border: '2.5px solid ' + rw.ink, borderRadius: 22, background: mute.on ? rw.ink : 'transparent', color: mute.on ? rw.card : rw.ink, ...disp(16), cursor: 'pointer' }}>{mute.on ? 'Muted' : 'Mute'}</button>
        ) : <button onClick={onClose} style={{ flex: 'none', minHeight: 44, minWidth: 44, padding: 0, background: 'transparent', border: 0, ...body(13, 700), color: rw.ink, cursor: 'pointer' }}>Close ✕</button>}>
        <div style={{ flex: 'none', marginTop: -8, marginLeft: 62, ...body(12, 600), color: rw.muted }}>{line}</div>
        <div style={{ flex: 'none', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          {(['hand', 'deck', 'discard'] as const).map(k => (
            <div key={k} style={{ border: '2.5px solid ' + rw.ink, borderRadius: 6, background: rw.white, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, padding: '10px 0', boxShadow: '2px 2px 0 ' + rw.ink }}>
              <b style={num(28)}>{counts[k]}</b><span style={{ ...body(11, 700), letterSpacing: '.06em' }}>{k.toUpperCase()}</span>
            </div>
          ))}
        </div>
        {chips.length ? <span style={{ flex: 'none', ...disp(18) }}>In front of {name}</span> : null}
        {chips.length ? <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}>{chips.map(c => <RwChip key={c.key} card={c.card} kind={c.kind} sub={c.sub} onClick={() => onChip(c.key)} />)}</div> : null}
        <div style={{ flex: 'none', display: 'flex', gap: 14, alignItems: 'center', ...body(12.5, 600) }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Mark k="transform" size={14} />{flipped} flipped card{flipped === 1 ? '' : 's'} owned</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Mark k="training" size={14} />{counters} Training counter{counters === 1 ? '' : 's'}</span>
        </div>
        <span style={{ flex: 'none', ...disp(18) }}>Super-Villains defeated</span>
        {villains.length ? (
          <div style={{ flex: 'none', display: 'flex', gap: 8, flexWrap: 'wrap', paddingLeft: 4 }}>{villains.map(v => <RwMini key={v.key} card={v.card} w={44} h={64} onClick={() => onCard(v.key)} />)}</div>
        ) : <div style={{ flex: 'none', ...body(12.5, 600), color: rw.muted }}>None yet</div>}
        {discardTop ? <div style={{ flex: 'none', ...body(12.5, 600), color: rw.muted }}>The top of {name}’s discard pile: {discardTop}</div> : null}
        <div style={{ flex: '1 1 0' }} />
      </RwSheet>
    </DcFrame>
  )
}

// ── 33 · The menu ──

export function RwMenuView({ seats, onSeat, onLog, roomCode, backstories, onCards, onBackstories, onKeywords, talk, onLeave, onClose }: {
  seats: RwSeat[]; onSeat: (id: string) => void; onLog: () => void; roomCode: string; backstories: string[]
  onCards: () => void; onBackstories: () => void; onKeywords: () => void
  talk?: { emotes: boolean; bubbles: boolean; onEmotes: () => void; onBubbles: () => void }
  onLeave: () => void; onClose: () => void
}) {
  const row = (title: string, sub: string, onPress: () => void) => (
    <button onClick={onPress} style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, minHeight: 56, padding: '6px 4px', border: 0, borderBottom: '1.5px solid rgba(26,27,43,.15)', background: 'transparent', color: rw.ink, textAlign: 'left', cursor: 'pointer' }}>
      <span style={{ flex: 1, minWidth: 0 }}><b style={{ ...disp(19), display: 'block' }}>{title}</b><span style={{ ...body(12, 600), color: rw.muted }}>{sub}</span></span>
      <span style={disp(18)}>›</span>
    </button>
  )
  const toggle = (title: string, on: boolean, onPress: () => void) => (
    <button onClick={onPress} role="switch" aria-checked={on} style={{ flex: 'none', display: 'flex', alignItems: 'center', minHeight: 56, padding: '6px 4px', border: 0, borderBottom: '1.5px solid rgba(26,27,43,.15)', background: 'transparent', color: rw.ink, cursor: 'pointer' }}>
      <b style={{ ...disp(19), flex: 1, textAlign: 'left' }}>{title}</b>
      <span style={{ width: 48, height: 28, borderRadius: 14, background: rw.ink, position: 'relative', flex: 'none' }}>
        <span style={{ position: 'absolute', top: 3, left: on ? 23 : 3, width: 22, height: 22, borderRadius: '50%', background: on ? rw.gold : rw.mutedOnInk }} />
      </span>
    </button>
  )
  return (
    <DcFrame>
      <RwStrip seats={seats} onSeat={onSeat} onLog={onLog} />
      <RwSheet onClose={onClose}>
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 12, border: '3px solid ' + rw.ink, boxShadow: '4px 4px 0 ' + rw.ink, background: rw.white, padding: '10px 12px' }}>
          <span style={{ ...body(12, 700), letterSpacing: '.08em' }}>ROOM</span>
          <b style={disp(36, { letterSpacing: '.12em', fontSize: 'clamp(24px, 9vw, 36px)' })}>{roomCode}</b>
          <span style={{ marginLeft: 'auto', ...body(12, 600), color: rw.muted }}>2–6 players</span>
        </div>
        {row('Your cards', 'Hand, deck, discard, in play', onCards)}
        {row('Your Backstories', backstories.join(' · ') || 'Drafted at the start', onBackstories)}
        {row('Keywords', 'All 15, one line each', onKeywords)}
        {talk ? <span style={{ flex: 'none', ...disp(17), marginTop: 4 }}>Table talk</span> : null}
        {talk ? toggle('Emotes', talk.emotes, talk.onEmotes) : null}
        {talk ? toggle('Chat bubbles', talk.bubbles, talk.onBubbles) : null}
        {row('Leave the game', 'Your seat is kept', onLeave)}
        <div style={{ flex: '1 1 0' }} />
        <button onClick={onClose} style={{ flex: 'none', minHeight: 52, border: '2.5px solid ' + rw.ink, borderRadius: 6, background: 'transparent', color: rw.ink, ...body(16, 700), cursor: 'pointer' }}>Back to the game</button>
      </RwSheet>
    </DcFrame>
  )
}

// ── 34 · Keywords ──

export const RW_KEYWORDS: { mark: MarkId | 'sub'; name: string; line: string }[] = [
  { mark: 'transform', name: 'Transform X', line: 'Pay X while it’s in play: it flips for good. The back works from its next play.' },
  { mark: 'rally', name: 'Rally type', line: 'A bonus if you’ve already played a card of that type this turn.' },
  { mark: 'duo', name: 'Duo name', line: 'A bonus if that card (either face) is in play.' },
  { mark: 'attack', name: 'Attack', line: 'Hits each foe. Each may discard one Defend card to ignore it.' },
  { mark: 'defend', name: 'Defend', line: 'Discard from your hand to ignore an attack; then its bonus.' },
  { mark: 'training', name: 'Training', line: '+1 counter (max 3), kept all game: +1 Power each.' },
  { mark: 'mimic', name: 'Mimic X', line: 'Copy the text of a Pack card costing X or less.' },
  { mark: 'deploy', name: 'Deploy', line: 'Stays in play. Each turn, discard a card to keep it.' },
  { mark: 'mod', name: 'Mod', line: 'Attaches to an Equipment for good; works each time it’s played.' },
  { mark: 'rampage', name: 'Rampage X', line: 'A bonus once you’ve made X Power this turn.' },
  { mark: 'conquer', name: 'Conquer', line: 'A bonus when you defeat a Super-Villain this turn.' },
  { mark: 'corrupt', name: 'Corrupt', line: 'Take a Weakness for a bonus.' },
  { mark: 'ritual', name: 'Ritual', line: 'Set aside; works at the start of your next turn.' },
  { mark: 'accelerate', name: 'Accelerate', line: 'Also play the top card of your deck (3 a turn).' },
  { mark: 'mutate', name: 'Mutate', line: 'Choose one of two; both with another Metahuman played.' },
]

export function RwKeywordsView({ seats, onSeat, onLog, onClose }: { seats: RwSeat[]; onSeat: (id: string) => void; onLog: () => void; onClose: () => void }) {
  const short = isShort()
  return (
    <DcFrame>
      <RwStrip seats={seats} onSeat={onSeat} onLog={onLog} />
      <RwSheet title="Keywords" onClose={onClose}>
        <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          {RW_KEYWORDS.map(k => (
            <div key={k.name} style={{ flex: '1 1 0', minHeight: 0, display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1.5px solid rgba(26,27,43,.12)' }}>
              {k.mark === 'sub' ? <SubMark sub="hero" size={18} /> : <Mark k={k.mark} size={short ? 16 : 18} />}
              <b style={{ ...disp(short ? 15 : 17), width: short ? 92 : 104, flex: 'none' }}>{k.name}</b>
              <span style={{ ...body(short ? 11.5 : 12.5, 600, { lineHeight: 1.2 }), minWidth: 0 }}>{k.line}</span>
            </div>
          ))}
        </div>
      </RwSheet>
    </DcFrame>
  )
}

// ── Your Backstories (from the menu) ──

export function RwBackstoriesView({ seats, onSeat, onLog, cards, onRead, onClose }: { seats: RwSeat[]; onSeat: (id: string) => void; onLog: () => void; cards: { key: string; card: CardFaceData; where: string }[]; onRead: (key: string) => void; onClose: () => void }) {
  return (
    <DcFrame>
      <RwStrip seats={seats} onSeat={onSeat} onLog={onLog} />
      <RwSheet title="Your Backstories" sub="drafted at the start · yours all game" onClose={onClose}>
        <div style={{ flex: '1 1 0', minHeight: 0, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 10, alignItems: 'center', padding: '4px 2px 6px' }}>
          {cards.map(c => (
            <div key={c.key} style={{ display: 'flex', flexDirection: 'column', gap: 6, minHeight: 0, maxHeight: '100%' }}>
              <RwDraftCard card={c.card} onRead={() => onRead(c.key)} nameSize={isShort() ? 17 : 20} style={{ flex: '1 1 auto' }} />
              <span style={{ ...body(12, 600), color: rw.muted, textAlign: 'center' }}>{c.where}</span>
            </div>
          ))}
        </div>
      </RwSheet>
    </DcFrame>
  )
}
