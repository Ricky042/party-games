// The changes lab at /#/changes (also Home › Development tools): pick a commit, see what it changed that can be seen, and
// try each change in its game's motion lab, one after another. Every try is the build you're running, not the old commit.
// `?c=<decision>` is a commit, `&t=<n>` a try in it, so reloading and the back button keep your place. Nothing is saved.
import type { ReactNode } from 'react'
import { LotrMotionLab } from './LotrLab'
import { DuelMotionLab } from './DuelLab'
import { DcMotionLabView } from './DcMotionLab'
import { HarmoniesMotionLab } from './HarmoniesLab'
import { LabPage, INK, btn, small } from './LabPage'
import { COMMIT_CHANGES } from './changesLabData'
import { COMMIT_LOG } from './commitLog.generated'
import type { Change, ChangeTry, CommitChanges } from './changesLabData'

const go = (c?: number, t?: number) => {
  window.location.hash = c == null ? '#/changes' : t == null ? `#/changes?c=${c}` : `#/changes?c=${c}&t=${t}`
}

/** One labelled line of a change: what was wrong, what changed, what to look for. */
function Said({ label, colour, children }: { label: string; colour: string; children: ReactNode }) {
  return (
    <div style={{ fontSize: 13, lineHeight: 1.4 }}>
      <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.06em', textTransform: 'uppercase', color: colour }}>{label}</div>
      {children}
    </div>
  )
}
const WRONG = '#a3281c', CHANGED = '#2f6b2a', LOOK = '#1f5a9e'

const tally = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
const triesOf = (c: CommitChanges) => c.changes.flatMap(ch => ch.tries.map(t => ({ change: ch, tryIt: t })))
const hashOf = (c: CommitChanges) => c.hash ?? 'newest'

/** Every commit, newest first: its message cut into points and the folders it touched. The ones with something to try link to it. */
function EveryCommit() {
  const tried = new Map(COMMIT_CHANGES.filter(c => c.hash).map(c => [c.hash as string, c]))
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {COMMIT_LOG.map(c => {
        const t = tried.get(c.h)
        return (
          <details key={c.h} style={{ ...btn, padding: 12, fontWeight: 500, textAlign: 'left' }}>
            <summary style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 4, listStyle: 'none' }}>
              <span style={{ ...small, fontFamily: 'ui-monospace, monospace' }}>{c.h} · {c.d} · {tally(c.n, 'file')}{t ? ' · has things to try' : ''}</span>
              <span style={{ fontWeight: 700, lineHeight: 1.3 }}>{c.t}</span>
            </summary>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10, fontSize: 13, lineHeight: 1.4 }}>
              {c.p.length > 0 && <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>{c.p.map((p, i) => <li key={i}>{p}</li>)}</ul>}
              {c.a.length > 0 && <div style={small}>Touched: {c.a.map(([f, n]) => `${f} ×${n}`).join(' · ')}</div>}
              {t && <button style={{ ...btn, alignSelf: 'flex-start' }} onClick={() => go(t.decision)}>See and try it ›</button>}
            </div>
          </details>
        )
      })}
    </div>
  )
}

function Commits() {
  const all = (window.location.hash.split('?')[1] ?? '').includes('view=all')
  const show = (a: boolean) => { window.location.hash = a ? '#/changes?view=all' : '#/changes' }
  return (
    <LabPage title="Changes lab">
      <p style={{ ...small, margin: '0 0 12px' }}>Pick a commit to see what it changed and try each thing. Every try runs this build on a pretend table, so a later commit’s changes show too.</p>
      <button style={{ ...btn, width: '100%', marginBottom: 12 }} onClick={() => { window.location.hash = '#/labs' }}>All the motion labs ›</button>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button style={{ ...btn, flex: 1, background: all ? undefined : '#f4cd4b' }} onClick={() => show(false)}>Things to try</button>
        <button style={{ ...btn, flex: 1, background: all ? '#f4cd4b' : undefined }} onClick={() => show(true)}>Every commit ({COMMIT_LOG.length})</button>
      </div>
      {all ? <EveryCommit /> : <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {COMMIT_CHANGES.map(c => (
          <button key={c.decision} onClick={() => go(c.decision)} style={{ ...btn, padding: 12, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 4, fontWeight: 500 }}>
            <span style={{ ...small, fontFamily: 'ui-monospace, monospace' }}>{hashOf(c)} · {c.date}</span>
            <span style={{ fontWeight: 700, lineHeight: 1.3 }}>{c.subject}</span>
            <span style={small}>{tally(c.changes.length, 'change')} · {tally(triesOf(c).length + c.changes.reduce((n, ch) => n + (ch.links?.length ?? 0), 0), 'thing')} to try</span>
          </button>
        ))}
      </div>}
    </LabPage>
  )
}

function Commit({ c }: { c: CommitChanges }) {
  const flat = triesOf(c)
  const indexOf = (ch: Change, t: ChangeTry) => flat.findIndex(x => x.change === ch && x.tryIt === t)
  return (
    <LabPage title={hashOf(c)} onBack={() => go()}>
      <p style={{ margin: '0 0 12px', fontWeight: 700, lineHeight: 1.3 }}>{c.subject}</p>
      {flat.length > 0 && <button style={{ ...btn, width: '100%', background: '#f4cd4b', marginBottom: 14 }} onClick={() => go(c.decision, 0)}>▶ Try everything, in order</button>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
        {c.changes.map(ch => (
          <section key={ch.title} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h2 style={{ fontSize: 16, fontWeight: 800, margin: 0 }}>{ch.title}</h2>
            <Said label="What was wrong" colour={WRONG}>{ch.was}</Said>
            <Said label="What changed" colour={CHANGED}>{ch.what}</Said>
            <Said label="Look for" colour={LOOK}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
                {ch.links?.map(l => (
                  <div key={l.label} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <button style={{ ...btn, alignSelf: 'flex-start' }} onClick={() => { window.location.hash = l.href }}>▶ {l.label}</button>
                    <span style={small}>{l.look}</span>
                  </div>
                ))}
                {ch.tries.map(t => (
                  <div key={t.label} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <button style={{ ...btn, alignSelf: 'flex-start' }} onClick={() => go(c.decision, indexOf(ch, t))}>▶ {t.label}</button>
                    {t.look}
                  </div>
                ))}
              </div>
            </Said>
          </section>
        ))}
      </div>
    </LabPage>
  )
}

function Trying({ c, t }: { c: CommitChanges; t: number }) {
  const flat = triesOf(c)
  const { change, tryIt } = flat[t]
  const guide = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button style={{ ...btn, minHeight: 36 }} onClick={() => go(c.decision)}>‹ {hashOf(c)}</button>
        <span style={{ flex: 1, textAlign: 'center', fontSize: 13 }}>{t + 1} of {flat.length}</span>
        <button style={{ ...btn, minHeight: 36, opacity: t > 0 ? 1 : 0.4 }} disabled={t === 0} aria-label="The one before" onClick={() => go(c.decision, t - 1)}>‹</button>
        <button style={{ ...btn, minHeight: 36, opacity: t < flat.length - 1 ? 1 : 0.4 }} disabled={t === flat.length - 1} aria-label="The next one" onClick={() => go(c.decision, t + 1)}>Next ›</button>
      </div>
    </div>
  )
  const notes = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingBottom: 8, borderBottom: `1px solid ${INK}40` }}>
      <strong style={{ fontSize: 15 }}>{change.title}: {tryIt.label}</strong>
      <Said label="Look for" colour={LOOK}>{tryIt.look}</Said>
      <Said label="What was wrong" colour={WRONG}>{change.was}</Said>
      <Said label="What changed" colour={CHANGED}>{change.what}</Said>
    </div>
  )
  const key = `${c.decision}-${t}`
  if (tryIt.lab === 'harmonies') return <HarmoniesMotionLab key={key} initial={tryIt.entry} seat={tryIt.seat} guide={guide} notes={notes} />
  if (tryIt.lab === 'jld' || tryIt.lab === 'dc') return <DcMotionLabView key={key} jld={tryIt.lab === 'jld'} initial={tryIt.entry} guide={guide} notes={notes} />
  return tryIt.lab === 'lotr'
    ? <LotrMotionLab key={key} initial={tryIt.entry} seat={tryIt.seat} guide={guide} notes={notes} />
    : <DuelMotionLab key={key} initial={tryIt.entry} seat={tryIt.seat} guide={guide} notes={notes} />
}

export default function ChangesLab() {
  const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
  const c = COMMIT_CHANGES.find(x => String(x.decision) === q.get('c'))
  if (!c) return <Commits />
  const t = Number(q.get('t') ?? NaN)
  if (Number.isInteger(t) && triesOf(c)[t]) return <Trying c={c} t={t} />
  return <Commit c={c} />
}
