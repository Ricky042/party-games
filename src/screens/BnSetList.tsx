// Every card a Blackest Night game plays, at /#/bn-set (the changes lab links it, #271): the base set with its revised
// half (data/dcBnRevised.ts), Blackest Night's own cards (data/dcBnCards.ts), and the base cards left as printed, each
// marked REVISED, NEW or AS PRINTED. A revised card shows what it printed under its new text. Tap a card to read it in
// full (REVISED | PRINTED on a revised one). A development page, like the labs: not part of the design system.
import { useState } from 'react'
import type { CSSProperties } from 'react'
import { color, font, typeColor, typeLabel, typeTint } from '../components/dc/tokens'
import { CardView } from '../components/dc/Views'
import { faceOf } from '../components/dc/view'
import { KICK, MAIN_DECK, PUNCH, SUPER_HEROES, SUPER_VILLAINS, VULNERABILITY, WEAKNESS } from '../data/dcCards'
import { BN_BACKS, BN_HEROES, BN_MAIN_DECK, BN_REVISED_HEROES, BN_SUPER_VILLAINS } from '../data/dcBnCards'
import { BN_PATCHES, BN_REVISED, BN_REVISED_HERO_TEXT, revisedCard, setRevisedView } from '../data/dcBnRevised'
import type { DcCard, DcCardType, DcSuperHero } from '../types/dc'

type Status = 'revised' | 'new' | 'printed'
type Filter = 'all' | Status

interface Entry {
  id: string; name: string; type: DcCardType | 'superHero'; cost?: number; vp?: number | null; copies?: number
  text: string; firstAppearance?: string; superVillain?: boolean; status: Status
  /** what the base set printed, for a revised card */
  printed?: { text?: string; firstAppearance?: string }
  /** a Black Lantern side: its front's name */
  backOf?: string
  /** can be read in full (cards; not the Super Heroes) */
  card: boolean
}

const cardEntry = (c: DcCard, isNew: boolean): Entry => {
  const r = BN_REVISED[c.id]
  const shown = r ? revisedCard(c) : c
  const printed = r ? {
    ...(shown.text !== c.text ? { text: c.text } : {}),
    ...(shown.firstAppearance !== c.firstAppearance && c.firstAppearance ? { firstAppearance: c.firstAppearance } : {}),
  } : undefined
  return {
    id: c.id, name: c.name, type: c.type, cost: c.cost, vp: c.vp, copies: c.copies, text: shown.text,
    ...(shown.firstAppearance ? { firstAppearance: shown.firstAppearance } : {}),
    superVillain: !!c.superVillain,
    status: isNew ? 'new' : r ? 'revised' : 'printed',
    ...(printed ? { printed } : {}),
    ...(c.blFront ? { backOf: BN_MAIN_DECK.find(x => x.id === c.blFront)?.name } : {}),
    card: true,
  }
}
const heroEntry = (h: DcSuperHero, isNew: boolean): Entry => {
  const r = BN_REVISED_HERO_TEXT[h.id]
  return { id: h.id, name: h.name, type: 'superHero', text: r ?? h.text, status: isNew ? 'new' : r ? 'revised' : 'printed', ...(r ? { printed: { text: h.text } } : {}), card: false }
}
const byCost = (a: Entry, b: Entry) => (a.cost ?? 0) - (b.cost ?? 0) || a.name.localeCompare(b.name)

const MAIN = [...MAIN_DECK.map(c => cardEntry(c, false)), ...BN_MAIN_DECK.map(c => cardEntry(c, true))]
const MAIN_TYPES: DcCardType[] = ['hero', 'villain', 'superPower', 'equipment', 'location']
const PLURAL: Record<string, string> = { hero: 'Heroes', villain: 'Villains', superPower: 'Super Powers', equipment: 'Equipment', location: 'Locations' }

interface Section { key: string; title: string; note: string; entries: Entry[] }
const SECTIONS: Section[] = [
  ...MAIN_TYPES.map(t => ({ key: t, title: PLURAL[t], note: 'Main deck', entries: MAIN.filter(e => e.type === t).sort(byCost) })),
  { key: 'sv', title: 'Super-Villains', note: 'Ra\'s al Ghul on top; seven of the base set\'s other eleven, and all four of Blackest Night\'s, shuffled under him',
    entries: [...SUPER_VILLAINS.map(c => cardEntry(c, false)), ...BN_SUPER_VILLAINS.map(c => cardEntry(c, true))].sort(byCost) },
  { key: 'backs', title: 'Black Lantern sides', note: 'The backs of five Blackest Night Heroes: a front turns over when it\'s destroyed',
    entries: BN_BACKS.map(c => cardEntry(c, true)).sort(byCost) },
  { key: 'heroes', title: 'Super Heroes', note: 'Dealt or drafted (Nightwing and Black Canary only with the base set revised)',
    entries: [...SUPER_HEROES.map(h => heroEntry(h, false)), ...BN_HEROES.map(h => heroEntry(h, true)), ...BN_REVISED_HEROES.map(h => heroEntry(h, true))] },
  { key: 'stacks', title: 'Starters and stacks', note: 'Each player\'s 7 Punches and 3 Vulnerabilities; the Kick and Weakness stacks',
    entries: [PUNCH, VULNERABILITY, KICK, WEAKNESS].map(c => cardEntry(c, false)) },
]

const ALL = SECTIONS.flatMap(s => s.entries)
const copiesOf = (es: Entry[]) => es.reduce((n, e) => n + (e.type === 'superHero' ? 0 : e.copies ?? 0), 0)

const STATUS: Record<Status, { label: string; bg: string; fg: string; border: string }> = {
  revised: { label: 'REVISED', bg: color.lantern, fg: color.white, border: color.lantern },
  new: { label: 'NEW · BLACKEST NIGHT', bg: color.ink, fg: color.lanternLight, border: color.ink },
  printed: { label: 'AS PRINTED', bg: 'transparent', fg: color.muted, border: `${color.ink}55` },
}
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Every card' }, { id: 'revised', label: 'Revised' }, { id: 'new', label: 'New' }, { id: 'printed', label: 'As printed' },
]

const pill = (s: Status): CSSProperties => ({
  fontFamily: font.body, fontWeight: 800, fontSize: 10.5, letterSpacing: '.08em', padding: '2px 7px', borderRadius: 20,
  background: STATUS[s].bg, color: STATUS[s].fg, border: `1.5px solid ${STATUS[s].border}`, whiteSpace: 'nowrap',
})

/** A card's lines, with its keywords (Attack:, Defense:, Ongoing:, Threshold —, Rise, Surveil) in bold. */
function Lines({ text, style }: { text: string; style?: CSSProperties }) {
  const lines = text ? text.split('\n') : ['Does nothing.']
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3, ...style }}>
      {lines.map((l, i) => {
        const m = /^(Attack:|Defense:|Ongoing:|Threshold —|First Appearance — Attack:)(.*)$/.exec(l)
        return <div key={i}>{m ? <><strong>{m[1]}</strong>{m[2]}</> : l.split(/(\bRise\.|Surveil \d\.?)/).map((p, j) => j % 2 ? <strong key={j}>{p}</strong> : p)}</div>
      })}
    </div>
  )
}

function CardRow({ e, onRead }: { e: Entry; onRead: (id: string) => void }) {
  const t: DcCardType = e.type === 'superHero' ? 'none' : e.type
  const sv = !!e.superVillain
  const meta = [
    e.type === 'superHero' ? 'Super Hero' : sv ? 'Super-Villain' : typeLabel[t],
    e.backOf ? `back of ${e.backOf}` : e.copies && e.type !== 'superHero' && !sv ? `×${e.copies}` : '',
    e.vp != null && e.type !== 'superHero' ? `${e.vp} VP` : e.type !== 'superHero' && e.vp === null ? '★ VP' : '',
  ].filter(Boolean).join(' · ')
  return (
    <div onClick={e.card ? () => onRead(e.id) : undefined} style={{
      display: 'flex', background: color.card, border: `2px solid ${color.ink}`, borderRadius: 6, boxShadow: `2px 2px 0 ${color.ink}`,
      cursor: e.card ? 'pointer' : 'default', overflow: 'hidden', position: 'relative', minWidth: 0,
    }}>
      <div style={{ width: 8, flex: 'none', background: e.type === 'superHero' ? color.gold : typeColor[t] }} />
      <div style={{ flex: 1, minWidth: 0, padding: '8px 10px 10px', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
          {e.cost != null && e.type !== 'superHero' && (
            <div style={{ flex: 'none', width: 30, height: 30, borderRadius: 15, background: typeTint[t], border: `2px solid ${color.ink}`,
              display: 'grid', placeItems: 'center', fontFamily: font.display, fontSize: 18, lineHeight: 1 }}>{e.cost}</div>
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: font.display, fontSize: 20, lineHeight: 1.05, letterSpacing: '.01em' }}>{e.name}</div>
            <div style={{ fontSize: 12, fontWeight: 700, color: color.muted, marginTop: 1 }}>{meta}</div>
          </div>
          <span style={pill(e.status)}>{STATUS[e.status].label}</span>
        </div>
        <Lines text={e.text} style={{ fontSize: 14, lineHeight: 1.3 }} />
        {e.firstAppearance && (
          <div style={{ fontSize: 13.5, lineHeight: 1.3, background: `${typeColor.villain}1f`, borderLeft: `3px solid ${typeColor.villain}`, padding: '4px 8px' }}>
            <strong>First Appearance — Attack:</strong> {e.firstAppearance}
          </div>
        )}
        {e.printed && (e.printed.text || e.printed.firstAppearance) && (
          <div style={{ fontSize: 12.5, lineHeight: 1.3, color: color.muted, border: `1.5px dashed ${color.lantern}88`, borderRadius: 4, padding: '5px 8px', display: 'flex', flexDirection: 'column', gap: 3 }}>
            <div style={{ fontWeight: 800, fontSize: 10.5, letterSpacing: '.08em', color: color.lantern }}>THE BASE SET PRINTED</div>
            {e.printed.text != null && <Lines text={e.printed.text} />}
            {e.printed.firstAppearance && <div><strong>First Appearance — Attack:</strong> {e.printed.firstAppearance}</div>}
          </div>
        )}
      </div>
    </div>
  )
}

/** /#/bn-set?patch=N: only the cards and heroes patch N changed (the changes lab's card list, data/dcBnRevised.ts). */
const patchOf = (): number => Number(new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('patch')) || 0

export default function BnSetList() {
  // a Blackest Night table with the base set revised: reading a card in full shows its revised face
  setRevisedView(true)
  const [filter, setFilter] = useState<Filter>('all')
  const [reading, setReading] = useState<string | null>(null)
  if (reading) {
    const card = faceOf(reading + '#0', false)
    return <CardView card={card} where="THE FULL SET · READ IN FULL" power={0} onBack={() => setReading(null)} />
  }
  const patch = patchOf()
  const inPatch = BN_PATCHES[patch] ? new Set(BN_PATCHES[patch]) : null
  const tally = (s: Status) => ALL.filter(e => e.status === s)
  const shown = SECTIONS.map(s => ({ ...s, entries: s.entries.filter(e => (inPatch ? inPatch.has(e.id) : filter === 'all' || e.status === filter)) })).filter(s => s.entries.length)
  const jump = (key: string) => document.getElementById('bn-set-' + key)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  return (
    <div style={{ height: 'var(--pg-app-h, 100%)', overflowY: 'auto', background: color.newsprint, color: color.ink, fontFamily: font.body, boxSizing: 'border-box',
      padding: 'calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) + 12px) 16px calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 32px)' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <button onClick={() => { if (window.history.length > 1) window.history.back(); else window.location.hash = '#/changes' }}
          style={{ minHeight: 40, padding: '0 12px', borderRadius: 6, border: `2px solid ${color.ink}`, background: color.card, color: color.ink, fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>‹ Back</button>
        <div style={{ fontFamily: font.shout, fontSize: 38, lineHeight: 1, marginTop: 12 }}>{inPatch ? `Blackest Night · patch #${patch}` : 'Blackest Night · the full set'}</div>
        <div style={{ fontSize: 14, fontWeight: 500, marginTop: 4, lineHeight: 1.35 }}>
          {inPatch
            ? <>Every card and hero this patch changed, each with what it said before. <a href="#/bn-set" style={{ color: color.lantern, fontWeight: 700 }}>The full set</a></>
            : 'Every card in a Blackest Night game with the base set REVISED (the lobby\'s default). Tap a card to read it in full.'}
        </div>

        {!inPatch && <>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 14 }}>
          {(['revised', 'new', 'printed'] as Status[]).map(s => {
            const es = tally(s)
            return (
              <button key={s} onClick={() => setFilter(filter === s ? 'all' : s)} style={{
                textAlign: 'left', padding: '8px 10px', borderRadius: 6, cursor: 'pointer', color: s === 'printed' ? color.ink : STATUS[s].fg,
                background: s === 'printed' ? color.card : STATUS[s].bg, border: `2px solid ${color.ink}`,
                boxShadow: filter === s ? `0 0 0 3px ${color.gold}` : `2px 2px 0 ${color.ink}`,
              }}>
                <div style={{ fontFamily: font.display, fontSize: 30, lineHeight: 1 }}>{es.length}</div>
                <div style={{ fontWeight: 800, fontSize: 11, letterSpacing: '.06em' }}>{s === 'new' ? 'NEW' : STATUS[s].label}</div>
                <div style={{ fontSize: 11.5, opacity: 0.85 }}>{copiesOf(es)} in the box</div>
              </button>
            )
          })}
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
          {FILTERS.map(f => (
            <button key={f.id} onClick={() => setFilter(f.id)} style={{
              minHeight: 36, padding: '0 12px', borderRadius: 20, border: `2px solid ${color.ink}`, cursor: 'pointer', fontWeight: 800, fontSize: 13,
              background: filter === f.id ? color.ink : color.card, color: filter === f.id ? color.newsprint : color.ink,
            }}>{f.label}</button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
          {shown.map(s => (
            <button key={s.key} onClick={() => jump(s.key)} style={{ border: 'none', background: 'none', padding: '4px 2px', fontSize: 13, fontWeight: 700, color: color.lantern, textDecoration: 'underline', cursor: 'pointer' }}>
              {s.title} ({s.entries.length})
            </button>
          ))}
        </div>
        </>}

        {shown.map(s => (
          <section key={s.key} id={'bn-set-' + s.key} style={{ marginTop: 22, scrollMarginTop: 12 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', borderBottom: `3px solid ${color.ink}`, paddingBottom: 4, marginBottom: 10 }}>
              <div style={{ fontFamily: font.shout, fontSize: 28, lineHeight: 1 }}>{s.title}</div>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: color.muted, flex: 1, minWidth: 160 }}>
                {s.note} · {s.entries.length} {s.key === 'heroes' ? (s.entries.length === 1 ? 'hero' : 'heroes') : s.entries.length === 1 ? 'card' : 'cards'}{s.key !== 'heroes' && s.key !== 'sv' && s.key !== 'backs' ? `, ${copiesOf(s.entries)} in the box` : ''}
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))', gap: 10 }}>
              {s.entries.map(e => <CardRow key={e.id} e={e} onRead={setReading} />)}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
