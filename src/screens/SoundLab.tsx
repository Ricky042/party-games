// The sound lab at /#/sound-lab: every pack and every cue as a button, with its haptic, to judge each game's sound by ear.
// Sorted by game, then by what each sound is for (the pack's `groups`); Back returns to Development tools.

import { useEffect, useState } from 'react'
import { loadAllPacks } from '../audio/packs'
import { sharedPack } from '../audio/packs/shared'
import type { SoundPack } from '../audio/types'
import { cue, startAudio } from '../audio/useSound'
import { haptic } from '../audio/haptics'
import { HAPTIC_PATTERNS } from '../audio/haptics'
import type { HapticId } from '../audio/types'
import { SoundSettingsRows } from '../components/SoundSettingsRows'
import { AmbienceRows } from '../components/AmbienceRows'
import { C, T, chalkA } from '../design/tokens'
import { openHomeView } from './homeView'

const btn = {
  minHeight: 44,
  padding: '0 14px',
  borderRadius: 10,
  border: `1px solid ${chalkA(0.2)}`,
  background: chalkA(0.06),
  color: C.chalk,
  cursor: 'pointer',
  ...T.small,
} as const

/** A cue's button label: the prefix a group already names goes (wonder:zeus → zeus), camelCase opens into words. */
const label = (name: string) => {
  const bare = /^(wonder|hero|villain|ring|commander|defeat):/.test(name) ? name.slice(name.indexOf(':') + 1) : name
  return bare.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
}

/** The pack's groups, keeping only cues it has, then any cue no group names under Other. */
function groupsOf(pack: SoundPack): { label: string; cues: string[] }[] {
  const all = Object.keys(pack.cues)
  const seen = new Set<string>()
  const out = (pack.groups ?? []).map(g => {
    const cues = g.cues.filter(c => c in pack.cues && !seen.has(c))
    cues.forEach(c => seen.add(c))
    return { label: g.label, cues }
  }).filter(g => g.cues.length > 0)
  const rest = all.filter(c => !seen.has(c))
  if (rest.length) out.push({ label: pack.groups ? 'Other' : 'Every sound', cues: rest })
  return out
}

const h2 = { ...T.lead, color: C.chalk, margin: '0 0 4px' } as const
const h3 = { ...T.label, color: C.smoke, cursor: 'pointer', minHeight: 36, display: 'flex', alignItems: 'center' } as const

export default function SoundLab() {
  const [packs, setPacks] = useState<SoundPack[]>([sharedPack])
  useEffect(() => {
    startAudio()
    let live = true
    void loadAllPacks().then(ps => { if (live) setPacks([sharedPack, ...ps]) })
    return () => { live = false }
  }, [])

  return (
    <div style={{ minHeight: 'var(--pg-app-h, 100vh)', background: C.ink, color: C.chalk, padding: 'calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) + 16px) 16px calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 24px)', overflowY: 'auto' }}>
      <button type="button" style={{ ...btn, marginBottom: 12 }} onClick={() => openHomeView('devtools')}>‹ Development tools</button>
      <h1 style={{ ...T.label, color: C.smoke, margin: '0 0 12px' }}>SOUND LAB</h1>
      <p style={{ ...T.small, color: C.smoke, margin: '0 0 16px' }}>Tap a cue to hear it (and feel it, where the phone can). Sound starts after your first tap.</p>

      <SoundSettingsRows />

      <nav style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 20 }}>
        {packs.map(p => (
          <button key={p.id} type="button" style={btn} onClick={() => document.getElementById('pack-' + p.id)?.scrollIntoView({ behavior: 'smooth' })}>
            {p.name ?? p.id}
          </button>
        ))}
        <button type="button" style={btn} onClick={() => document.getElementById('pack-haptics')?.scrollIntoView({ behavior: 'smooth' })}>Haptics</button>
      </nav>

      {packs.map(pack => (
        <section key={pack.id} id={'pack-' + pack.id} style={{ marginTop: 28, paddingTop: 16, borderTop: `1px solid ${chalkA(0.12)}` }}>
          <h2 style={h2}>{pack.name ?? pack.id}</h2>
          {pack.ambience && (
            <details open style={{ marginTop: 8 }}>
              <summary style={h3}>AMBIENCE</summary>
              <AmbienceRows packs={[{ id: pack.id, names: Object.keys(pack.ambience) }]} />
            </details>
          )}
          {groupsOf(pack).map(g => (
            <details key={g.label} open style={{ marginTop: 8 }}>
              <summary style={h3}>{g.label.toUpperCase()} · {g.cues.length}</summary>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>
                {g.cues.map(name => (
                  <button key={name} style={btn} title={name} onClick={() => cue(pack.id, name)}>
                    {label(name)}{pack.haptic?.[name] ? ` · ${pack.haptic[name]}` : ''}
                  </button>
                ))}
              </div>
            </details>
          ))}
        </section>
      ))}

      <section id="pack-haptics" style={{ marginTop: 28, paddingTop: 16, borderTop: `1px solid ${chalkA(0.12)}` }}>
        <h2 style={h2}>Haptics</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 8 }}>
          {(Object.keys(HAPTIC_PATTERNS) as HapticId[]).map(id => (
            <button key={id} style={btn} onClick={() => haptic(id)}>{id}</button>
          ))}
        </div>
      </section>
    </div>
  )
}
