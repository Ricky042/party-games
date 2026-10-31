// The changes lab at /#/changes (also Home › Development tools): pick a commit, see what it changed that can be seen, and
// try each change in its game's motion lab, one after another. Every try is the build you're running, not the old commit.
// `?c=<decision>` is a commit, `&t=<n>` a try in it, so reloading and the back button keep your place. Nothing is saved.
import type { CSSProperties, ReactNode } from 'react'
import { LotrMotionLab } from './LotrLab'
import { DuelMotionLab } from './DuelLab'
import { COMMIT_CHANGES } from './changesLabData'
import type { Change, ChangeTry, CommitChanges } from './changesLabData'

const go = (c?: number, t?: number) => {
  window.location.hash = c == null ? '#/changes' : t == null ? `#/changes?c=${c}` : `#/changes?c=${c}&t=${t}`
}

const INK = '#2b2119', PAPER = '#f6eedb'
const btn: CSSProperties = { minHeight: 44, padding: '0 12px', borderRadius: 8, border: `1.5px solid ${INK}`, background: PAPER, color: INK, fontWeight: 700, fontSize: 14, cursor: 'pointer', touchAction: 'manipulation' }
const small: CSSProperties = { fontSize: 13, lineHeight: 1.4, opacity: 0.8 }

function Page({ title, onBack, children }: { title: string; onBack?: () => void; children: ReactNode }) {
  return (
    <div style={{ height: 'var(--pg-app-h)', overflowY: 'auto', background: PAPER, color: INK, fontFamily: 'system-ui, sans-serif', boxSizing: 'border-box',
      padding: 'calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) + 12px) 16px calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 16px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <button style={btn} onClick={onBack ?? (() => { window.location.hash = '' })}>‹ Back</button>
        <strong style={{ fontSize: 18 }}>{title}</strong>
      </div>
      {children}
    </div>
  )
}

const tally = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
const triesOf = (c: CommitChanges) => c.changes.flatMap(ch => ch.tries.map(t => ({ change: ch, tryIt: t })))
const hashOf = (c: CommitChanges) => c.hash ?? 'newest'

function Commits() {
  return (
    <Page title="Changes lab">
      <p style={{ ...small, margin: '0 0 12px' }}>Pick a commit to see what it changed and try each thing. Every try runs this build on a pretend table, so a later commit’s changes show too.</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {COMMIT_CHANGES.map(c => (
          <button key={c.decision} onClick={() => go(c.decision)} style={{ ...btn, padding: 12, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 4, fontWeight: 500 }}>
            <span style={{ ...small, fontFamily: 'ui-monospace, monospace' }}>{hashOf(c)} · {c.date}</span>
            <span style={{ fontWeight: 700, lineHeight: 1.3 }}>{c.subject}</span>
            <span style={small}>{tally(c.changes.length, 'change')} · {tally(triesOf(c).length, 'thing')} to try</span>
          </button>
        ))}
      </div>
    </Page>
  )
}

function Commit({ c }: { c: CommitChanges }) {
  const flat = triesOf(c)
  const indexOf = (ch: Change, t: ChangeTry) => flat.findIndex(x => x.change === ch && x.tryIt === t)
  return (
    <Page title={hashOf(c)} onBack={() => go()}>
      <p style={{ margin: '0 0 12px', fontWeight: 700, lineHeight: 1.3 }}>{c.subject}</p>
      <button style={{ ...btn, width: '100%', background: '#f4cd4b', marginBottom: 14 }} onClick={() => go(c.decision, 0)}>▶ Try everything, in order</button>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {c.changes.map(ch => (
          <section key={ch.title}>
            <h2 style={{ fontSize: 16, margin: '0 0 4px' }}>{ch.title}</h2>
            <p style={{ ...small, margin: '0 0 8px', opacity: 1 }}>{ch.what}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {ch.tries.map(t => <button key={t.label} style={btn} onClick={() => go(c.decision, indexOf(ch, t))}>{t.label}</button>)}
            </div>
          </section>
        ))}
      </div>
    </Page>
  )
}

function Trying({ c, t }: { c: CommitChanges; t: number }) {
  const flat = triesOf(c)
  const { change, tryIt } = flat[t]
  const guide = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingBottom: 8, borderBottom: `1px solid ${INK}40` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button style={{ ...btn, minHeight: 36 }} onClick={() => go(c.decision)}>‹ {hashOf(c)}</button>
        <span style={{ flex: 1, textAlign: 'center', fontSize: 13 }}>{t + 1} of {flat.length}</span>
        <button style={{ ...btn, minHeight: 36, opacity: t > 0 ? 1 : 0.4 }} disabled={t === 0} aria-label="The one before" onClick={() => go(c.decision, t - 1)}>‹</button>
        <button style={{ ...btn, minHeight: 36, opacity: t < flat.length - 1 ? 1 : 0.4 }} disabled={t === flat.length - 1} aria-label="The next one" onClick={() => go(c.decision, t + 1)}>Next ›</button>
      </div>
      <strong style={{ fontSize: 15 }}>{change.title}: {tryIt.label}</strong>
      <div style={{ fontSize: 13, lineHeight: 1.35 }}>{tryIt.look ?? change.what}</div>
    </div>
  )
  const key = `${c.decision}-${t}`
  return tryIt.lab === 'lotr'
    ? <LotrMotionLab key={key} initial={tryIt.entry} seat={tryIt.seat} guide={guide} />
    : <DuelMotionLab key={key} initial={tryIt.entry} seat={tryIt.seat} guide={guide} />
}

export default function ChangesLab() {
  const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
  const c = COMMIT_CHANGES.find(x => String(x.decision) === q.get('c'))
  if (!c) return <Commits />
  const t = Number(q.get('t') ?? NaN)
  if (Number.isInteger(t) && triesOf(c)[t]) return <Trying c={c} t={t} />
  return <Commit c={c} />
}
