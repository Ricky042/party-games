// Tend's in-game Sound page: a full-screen dialog in the Valley look (cream panel, Bricolage title) opened from the game
// menu. The shared sound rows wear the Tend skin; below them the music switch says whether this phone plays the valley's
// songs (the host's phone plays them for the table by default, anyone else can turn them on for their own).
import type { CSSProperties } from 'react'
import { SoundSettingsRows } from '../../../SoundSettingsRows'
import type { MixRow, SoundSkin } from '../../../SoundSettingsRows'
import { setTendMusicPref, tendMusicOn, useTendMusicPref } from '../../sound'
import { SAFE_BOTTOM, SAFE_TOP, TEND_FONT } from '../../theme'
import { VR, VR_FONT } from '../palette'

export const TEND_MIX: MixRow[] = [
  { id: 'ui', title: 'Interface', note: 'Taps, the road, sheets' },
  { id: 'play', title: 'Farm sounds', note: 'Planting, harvests, digging, fishing, stamps' },
  { id: 'score', title: 'Music moments', note: 'Season scoring and the results' },
]

const body: CSSProperties = { fontFamily: TEND_FONT.ui, fontWeight: 700, fontSize: 16 }
const SKIN: SoundSkin = {
  text: VR.ink, muted: '#5C5670', line: 'rgba(35,32,47,.16)', on: VR.ink, track: 'rgba(35,32,47,.2)', knob: VR.cream,
  label: { fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 12, letterSpacing: '.12em' },
  body,
  small: { fontFamily: TEND_FONT.ui, fontSize: 13, lineHeight: 1.3 },
}

export function SoundSheet({ isHostOrSolo, onClose }: { isHostOrSolo: boolean; onClose: () => void }) {
  const pref = useTendMusicPref()
  const on = tendMusicOn(pref, isHostOrSolo)
  return (
    <div role="dialog" aria-modal="true" aria-label="Sound" style={{
      position: 'fixed', top: 0, left: 0, right: 0, height: 'var(--pg-app-h, 100%)', zIndex: 300, display: 'flex', flexDirection: 'column',
      background: VR.cream, color: VR.ink, fontFamily: TEND_FONT.ui, boxSizing: 'border-box', paddingTop: SAFE_TOP,
    }}>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, padding: '14px 12px 8px 16px' }}>
        <h2 style={{ flex: 1, margin: 0, fontFamily: VR_FONT.display, fontWeight: 800, fontSize: 26, lineHeight: 1.1, letterSpacing: '-.01em' }}>Sound</h2>
        <button type="button" data-sfx="sheetClose" onClick={onClose} style={{
          appearance: 'none', height: 44, padding: '0 16px', borderRadius: 11, border: `1.5px solid ${VR.ink}`, background: VR.ink, color: VR.cream,
          fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 13, cursor: 'pointer',
        }}>Close</button>
      </div>
      <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch', padding: `4px 16px calc(20px + ${SAFE_BOTTOM})` }}>
        <SoundSettingsRows game="tend" skin={SKIN} mix={TEND_MIX} ambienceNote="The valley's songs" />
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, padding: '8px 0' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ ...SKIN.body, color: SKIN.text }}>Play the music on this phone</div>
            <div style={{ ...SKIN.small, color: SKIN.muted }}>
              {isHostOrSolo ? 'Turn it off to keep the table quiet' : "The host's phone plays it for the table by default; turn it on here to hear it on this phone too"}
            </div>
          </div>
          <button type="button" role="switch" aria-checked={on} aria-label="Play the music on this phone" data-sfx="toggle"
            onClick={() => setTendMusicPref(on ? 'off' : 'on')}
            style={{ flex: 'none', width: 62, height: 44, border: 0, padding: 0, cursor: 'pointer', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ width: 50, height: 30, borderRadius: 15, padding: 3, boxSizing: 'border-box', background: on ? SKIN.on : SKIN.track, display: 'flex', alignItems: 'center', justifyContent: on ? 'flex-end' : 'flex-start', transition: 'background .15s' }}>
              <span style={{ width: 24, height: 24, borderRadius: 12, background: on ? VR.cream : SKIN.muted }} />
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}
