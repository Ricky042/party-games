// The Sound page behind SOUND in the DC menu: the volumes, the music, the ambience and vibration, in the menu's own look
// (a Back pill, SOUND in Bangers, the rows in a white card with an ink border and a hard shadow).
import { SoundSettingsRows } from '../SoundSettingsRows'
import type { MixRow, SoundSkin } from '../SoundSettingsRows'
import { color, font } from './tokens'
import { DcFrame, Pill } from './Frame'
import { BottomBar, PrimaryButton } from './BottomBar'

export const DC_MIX: MixRow[] = [
  { id: 'ui', title: 'Interface', note: 'Taps, cards opening, sheets and the menu' },
  { id: 'play', title: 'Game sounds', note: 'Cards played, POW!, KA-CHING!, the deal, attacks, the news' },
  { id: 'score', title: 'Music', note: 'Super-Villains’ themes, the opening, the final count' },
]

const skin: SoundSkin = {
  text: color.ink, muted: color.muted, line: 'rgba(43,33,25,.18)', on: color.alarm, track: 'rgba(43,33,25,.25)',
  label: { fontFamily: font.body, fontWeight: 700, fontSize: 12 },
  body: { fontFamily: font.body, fontWeight: 700, fontSize: 16, lineHeight: 1.2 },
  small: { fontFamily: font.body, fontWeight: 600, fontSize: 12.5, lineHeight: 1.25 },
}

export function DcSoundView({ onBack }: { onBack: () => void }) {
  return (
    <div role="dialog" aria-label="Sound" className="dc-anim dc-fade-in dc-ease-out" style={{ position: 'fixed', inset: 0, zIndex: 47, ['--d' as string]: '180ms' }}>
      <DcFrame>
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10, height: 40 }}>
          <Pill sfx="back" onPress={onBack}>← Back</Pill>
          <div style={{ flex: 1, fontFamily: font.display, fontSize: 26, letterSpacing: '.05em' }}>SOUND</div>
        </div>
        <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto' }}>
          <div style={{ color: color.ink, background: color.white, border: '2.5px solid ' + color.ink, boxShadow: '4px 4px 0 ' + color.ink, padding: '4px 14px 14px' }}>
            <SoundSettingsRows skin={skin} game="dc" mix={DC_MIX} ambienceNote="Gotham at night, the Crypt, the House of Mystery, the Lantern hum" />
          </div>
        </div>
        <BottomBar><PrimaryButton sfx="back" onPress={onBack}>BACK</PrimaryButton></BottomBar>
      </DcFrame>
    </div>
  )
}
