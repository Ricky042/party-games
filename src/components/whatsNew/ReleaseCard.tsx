// One release of the app-wide What's new: a headline infographic (big number tiles, then one row per game with count pills)
// and, under each game's row, the small details. Colours come from each game's own lamp, never hard-coded.
import { useState } from 'react'
import { C, T, chalkA, typeFor } from '../../design/tokens'
import { getGame } from '../../design/games'
import { Icon } from '../../design/icons'
import type { IconName } from '../../design/icons'
import type { Release, ReleaseGame, ReleaseItem, ReleaseKind } from '../../data/whatsNew'
import { headlineStats, kindLabel, summarize } from '../../utils/whatsNew'
import type { GameSummary } from '../../utils/whatsNew'

/** The look of a game block: its lamp, its emblem and its short name. 'app' is the house. */
function skin(g: ReleaseGame) {
  const f = g === 'app' ? undefined : getGame(g)
  const lamp = f?.lamp
  return {
    name: g === 'app' ? 'The app' : (f?.shortName ?? g),
    emblem: (g === 'app' ? 'logo' : (f?.emblem ?? 'logo')) as IconName,
    deep: lamp?.deep ?? C.houseRaised,
    foil: lamp?.foil ?? C.chalk,
    accent: lamp?.accent ?? C.chalk,
    type: lamp ? typeFor(lamp) : T,
  }
}

const GLYPH: Record<ReleaseKind, { g: string; color: string }> = {
  game: { g: '★', color: C.highlighter }, cards: { g: '+', color: C.chalk }, buff: { g: '▲', color: C.teamGreen },
  nerf: { g: '▼', color: C.evil }, gone: { g: '✕', color: C.smoke }, feature: { g: '✦', color: C.chalk },
  look: { g: '◐', color: C.chalk }, sound: { g: '♪', color: C.chalk }, fix: { g: '✓', color: C.smoke },
}
/** Said in words as well as drawn, so no meaning rides on colour alone. */
const KIND_WORD: Record<ReleaseKind, string> = {
  game: 'New game', cards: 'New cards', buff: 'Buff', nerf: 'Nerf', gone: 'Removed', feature: 'New', look: 'New look', sound: 'Sound', fix: 'Fix',
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return Number.isNaN(dt.getTime()) ? iso : dt.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

function StatTiles({ r }: { r: Release }) {
  const stats = headlineStats(r)
  if (!stats.length) return null
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))`, gap: 8, marginTop: 12 }}>
      {stats.map((s, i) => {
        const k = skin(s.game)
        return (
          <div key={i} style={{ position: 'relative', overflow: 'hidden', borderRadius: 14, padding: '12px 10px 10px', background: k.deep, boxSizing: 'border-box', minWidth: 0 }}>
            <Icon name={k.emblem} size={34} color={k.foil} strokeWidth={1.5} style={{ position: 'absolute', right: -4, top: -4, opacity: 0.22 }} />
            <div style={{ ...k.type.title, fontSize: s.n.length > 4 ? 26 : 34, lineHeight: '38px', color: k.foil, whiteSpace: 'nowrap' }}>{s.n}</div>
            <div style={{ ...T.small, color: C.chalk, marginTop: 2 }}>{s.label}</div>
          </div>
        )
      })}
    </div>
  )
}

function Pills({ s }: { s: GameSummary }) {
  const k = skin(s.game)
  const entries = (Object.entries(s.counts) as [ReleaseKind, number][]).sort((a, b) => (a[0] === 'fix' ? 1 : 0) - (b[0] === 'fix' ? 1 : 0) || b[1] - a[1])
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
      {entries.map(([kind, n]) => (
        <span key={kind} style={{ ...T.small, fontSize: 12, lineHeight: '16px', color: C.chalk, border: `1px solid ${k.accent}`, borderRadius: 999, padding: '1px 8px', whiteSpace: 'nowrap' }}>
          <span aria-hidden style={{ color: GLYPH[kind].color }}>{GLYPH[kind].g} </span>{n > 1 || kind === 'cards' ? `${n} ` : ''}{kindLabel(kind, n)}
        </span>
      ))}
    </div>
  )
}

function ItemRow({ it }: { it: ReleaseItem }) {
  const gl = GLYPH[it.kind]
  return (
    <li style={{ display: 'flex', gap: 10, padding: '8px 0', listStyle: 'none' }}>
      <span aria-hidden style={{ width: 18, flex: 'none', textAlign: 'center', color: gl.color, ...T.label }}>{gl.g}</span>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ ...T.label, color: C.chalk }}>
          <span style={{ ...T.small, color: C.smoke }}>{KIND_WORD[it.kind]}{it.set ? ` · ${it.set}` : ''}</span>
          <br />{it.title}
        </div>
        {it.text && <div style={{ ...T.small, color: C.smoke, marginTop: 2 }}>{it.text}</div>}
      </div>
    </li>
  )
}

function GameRow({ s, open, onToggle }: { s: GameSummary; open: boolean; onToggle: () => void }) {
  const k = skin(s.game)
  return (
    <div style={{ borderRadius: 12, background: C.houseRaised, overflow: 'hidden', borderLeft: `4px solid ${k.accent}` }}>
      <button type="button" onClick={onToggle} aria-expanded={open}
        style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 48, padding: '8px 10px', background: 'transparent', border: 0, cursor: 'pointer', textAlign: 'left', color: C.chalk }}>
        <span aria-hidden style={{ width: 34, height: 34, borderRadius: '50%', background: k.deep, display: 'grid', placeItems: 'center', flex: 'none' }}>
          <Icon name={k.emblem} size={20} color={k.foil} />
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ ...T.label, color: C.chalk, display: 'block' }}>{k.name}</span>
          <Pills s={s} />
        </span>
        <Icon name="chevron" size={18} color={C.smoke} style={{ transform: open ? 'rotate(90deg)' : 'none' }} />
      </button>
      {open && (
        <ul style={{ margin: 0, padding: '0 12px 6px 14px', borderTop: `1px solid ${chalkA(0.08)}` }}>
          {s.items.map((it, i) => <ItemRow key={i} it={it} />)}
        </ul>
      )}
    </div>
  )
}

/** `fold`: the whole release can be closed to just its title (history). `expandAll`: every game starts open (a filtered history). */
export function ReleaseCard({ r, fold, startOpen = true, expandAll = false }: { r: Release; fold?: boolean; startOpen?: boolean; expandAll?: boolean }) {
  const [open, setOpen] = useState(startOpen)
  const [openGames, setOpenGames] = useState<Set<string>>(() => new Set())
  const rows = summarize(r)
  const toggle = (g: string) => setOpenGames(prev => { const n = new Set(prev); if (n.has(g)) n.delete(g); else n.add(g); return n })
  const head = (
    <>
      <div style={{ ...T.small, color: C.smoke }}>{formatDate(r.date)}</div>
      <h3 style={{ ...T.heading, fontSize: 22, lineHeight: '26px', color: C.chalk, margin: '2px 0 0' }}>{r.title}</h3>
      {r.lead && open && <p style={{ ...T.small, color: C.smoke, margin: '4px 0 0' }}>{r.lead}</p>}
    </>
  )
  return (
    <section aria-label={r.title} style={{ padding: '14px 0', borderTop: `1px solid ${chalkA(0.08)}` }}>
      {fold ? (
        <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
          style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', minHeight: 44, background: 'transparent', border: 0, padding: 0, cursor: 'pointer', textAlign: 'left' }}>
          <span style={{ flex: 1, minWidth: 0 }}>{head}</span>
          <Icon name="chevron" size={18} color={C.smoke} style={{ transform: open ? 'rotate(90deg)' : 'none' }} />
        </button>
      ) : head}
      {open && (
        <>
          <StatTiles r={r} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
            {rows.map(s => <GameRow key={s.game} s={s} open={expandAll || openGames.has(s.game)} onToggle={() => toggle(s.game)} />)}
          </div>
        </>
      )}
    </section>
  )
}
