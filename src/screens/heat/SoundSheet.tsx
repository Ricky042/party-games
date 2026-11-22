// Heat's in-game Sound page: a full-screen dialog in the Autumn Touge look (lacquer over the track's night, Cinzel title,
// brass switches), opened from the race Menu. The shared sound rows wear the Heat skin; below them the music switch says
// whether this phone plays the trackside song, the race music (the host's phone plays it for the table by default, anyone else can turn
// it on for their own). docs/audio.md ("Heat")
import type { CSSProperties } from 'react'
import { SoundSettingsRows } from '../../components/SoundSettingsRows'
import type { MixRow, SoundSkin } from '../../components/SoundSettingsRows'
import { heatCrowdOn, setHeatCrowdPref, useHeatCrowdPref } from './sound'
import { BRASS, BRASS_LIT, CREAM, FD, FL, lacquerOf, useT } from './u/theme'
import { Btn, safeBottom, safeTop } from './u/kit'

export const HEAT_MIX: MixRow[] = [
  { id: 'ui', title: 'Interface', note: 'Taps, the gear knob, cards, sheets' },
  { id: 'play', title: 'Race sounds', note: 'Engines, corners, Heat, slipstream, spin outs' },
  { id: 'score', title: 'Race moments', note: 'Start lights, laps, the flag, the podium' },
]

const body: CSSProperties = { fontFamily: FL, fontWeight: 700, fontSize: 17, letterSpacing: 0.3 }
const SKIN: SoundSkin = {
  text: CREAM, muted: 'rgba(255,246,226,.62)', line: 'rgba(232,190,100,.22)', on: BRASS, track: 'rgba(255,255,255,.16)', knob: '#2A0F0A',
  label: { fontFamily: FD, fontWeight: 800, fontSize: 12, letterSpacing: '.16em' },
  body,
  small: { fontFamily: FL, fontWeight: 600, fontSize: 14, lineHeight: 1.25 },
}

export function HeatSoundSheet({ isHostOrSolo, onClose }: { isHostOrSolo: boolean; onClose: () => void }) {
  const t = useT()
  const pref = useHeatCrowdPref()
  const on = heatCrowdOn(pref, isHostOrSolo)
  return (
    <div role="dialog" aria-modal="true" aria-label="Sound" style={{
      ...lacquerOf(t), borderRadius: 0, position: 'fixed', top: 0, left: 0, right: 0, height: 'var(--pg-app-h, 100%)', zIndex: 300,
      display: 'flex', flexDirection: 'column', boxSizing: 'border-box', paddingTop: safeTop,
    }}>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, padding: '16px 16px 6px' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: FD, fontWeight: 700, fontSize: 11, letterSpacing: 2.2, textTransform: 'uppercase', color: t.eyebrow }}>{t.name} · race day</div>
          <h2 style={{ margin: 0, fontFamily: FD, fontWeight: 800, fontSize: 30, lineHeight: 1.05, letterSpacing: 2, color: BRASS_LIT, textShadow: '0 2px 0 rgba(0,0,0,.45)' }}>SOUND</h2>
        </div>
      </div>
      <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch', padding: '4px 16px 12px', maskImage: 'linear-gradient(180deg, transparent 0, #000 10px, #000 calc(100% - 22px), transparent 100%)', WebkitMaskImage: 'linear-gradient(180deg, transparent 0, #000 10px, #000 calc(100% - 22px), transparent 100%)' }}>
        <SoundSettingsRows game="heat" skin={SKIN} mix={HEAT_MIX} ambienceNote="The race music: guitar, drums and bass that follow the race" />
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, padding: '8px 0' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ ...SKIN.body, color: SKIN.text }}>Play the race music on this phone</div>
            <div style={{ ...SKIN.small, color: SKIN.muted }}>
              {isHostOrSolo ? 'Turn it off to keep the table quiet' : "The host's phone plays it for the table; turn it on to hear it here too"}
            </div>
          </div>
          <button type="button" role="switch" aria-checked={on} aria-label="Play the race music on this phone" data-sfx="toggle"
            onClick={() => setHeatCrowdPref(on ? 'off' : 'on')}
            style={{ flex: 'none', width: 62, height: 44, border: 0, padding: 0, cursor: 'pointer', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ width: 50, height: 30, borderRadius: 15, padding: 3, boxSizing: 'border-box', background: on ? SKIN.on : SKIN.track, display: 'flex', alignItems: 'center', justifyContent: on ? 'flex-end' : 'flex-start', transition: 'background .15s' }}>
              <span style={{ width: 24, height: 24, borderRadius: 12, background: on ? SKIN.knob : SKIN.muted }} />
            </span>
          </button>
        </div>
      </div>
      <div style={{ flex: 'none', padding: `8px 16px calc(${safeBottom} + 12px)` }}>
        <Btn big sfx="sheetOut" onClick={onClose} style={{ width: '100%' }}>Back to the race</Btn>
      </div>
    </div>
  )
}
