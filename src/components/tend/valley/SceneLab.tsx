// The Valley Road scene lab (/#/tend-lab?scene): the panorama alone, with the road's six stops, a round slider and a
// season choice, to watch travel, the sun and the sky on a phone. Pretend data only; nothing touches the database.
import { useState } from 'react'
import { STOPS, seasonFor, type Season, type StopId } from '../../../utils/tend/tendValley'
import { useFrame } from '../../lotr/frame'
import { VR } from './palette'
import { Panorama } from './scene/Panorama'

const UI = "system-ui, -apple-system, 'Segoe UI', sans-serif"

export function SceneLab({ onBack }: { onBack: () => void }) {
  const fr = useFrame()
  const [stop, setStop] = useState<StopId>('farm')
  const [round, setRound] = useState(5)
  const [season, setSeason] = useState<Season | 'auto'>('auto')
  const s = season === 'auto' ? seasonFor(round) : season
  const at = STOPS.find((x) => x.id === stop)!
  const btn = (on: boolean) => ({
    appearance: 'none', minHeight: 44, padding: '0 12px', borderRadius: 11, cursor: 'pointer', fontFamily: UI, fontWeight: 800, fontSize: 14,
    background: on ? VR.ink : VR.cream, color: on ? VR.cream : VR.ink, border: `1.5px solid ${VR.ink}`, boxShadow: `0 3px 0 ${on ? '#000' : '#D2B892'}`,
  } as const)

  return (
    <div style={{ minHeight: 'var(--pg-app-h, 100dvh)', background: VR.sand, color: VR.ink, fontFamily: UI, display: 'flex', flexDirection: 'column' }}>
      <div style={{ position: 'relative', paddingTop: 'var(--pg-safe-top, env(safe-area-inset-top, 0px))', background: '#2A2660' }}>
        <Panorama stop={stop} round={round} season={s} />
        <div style={{ position: 'absolute', left: 10, bottom: 8, padding: '4px 9px', borderRadius: 9, background: VR.ink, color: VR.cream, fontWeight: 800, fontSize: fr.c ? 13 : 15, lineHeight: 1.15 }}>
          {at.title}
          {!fr.c && <div style={{ fontWeight: 700, fontSize: 12, opacity: 0.85 }}>Round {round} · Season {s}</div>}
        </div>
      </div>

      {/* the road: six stops */}
      <div style={{ position: 'relative', background: VR.road, height: 68, display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', alignItems: 'center' }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 22, borderTop: `2px dashed ${VR.roadDash}` }} />
        {STOPS.map((x) => (
          <button key={x.id} onClick={() => setStop(x.id)} aria-pressed={x.id === stop}
            style={{ appearance: 'none', background: 'none', border: 0, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, fontFamily: UI, fontWeight: 700, fontSize: 12, color: VR.ink, position: 'relative', minHeight: 60, justifyContent: 'center' }}>
            <span style={{ width: 30, height: 30, borderRadius: '50%', background: x.color, boxShadow: x.id === stop ? `0 0 0 3px ${VR.cream},0 0 0 5px ${VR.ink}` : `0 2px 0 rgba(35,32,47,.35)` }} />
            {x.label}
          </button>
        ))}
      </div>

      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <label style={{ fontWeight: 800, fontSize: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
          Round
          <input type="range" min={1} max={12} value={round} onChange={(e) => setRound(+e.target.value)} style={{ flex: 1, minHeight: 44 }} />
          <span style={{ minWidth: 28, textAlign: 'right' }}>{round}</span>
        </label>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 800, fontSize: 14, marginRight: 4 }}>Sky</span>
          {(['auto', 1, 2, 3] as const).map((k) => (
            <button key={k} style={btn(season === k)} onClick={() => setSeason(k)}>{k === 'auto' ? 'By round' : k === 1 ? 'Day' : k === 2 ? 'Sunset' : 'Night'}</button>
          ))}
        </div>
        <div style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.35 }}>
          Tap stops quickly to see travel retarget mid-slide. Panorama {Math.round(fr.W)} wide. Reduced motion snaps travel and stops the clouds and crops.
        </div>
        <button style={{ ...btn(false), alignSelf: 'flex-start' }} onClick={onBack}>Back to the Tend lab</button>
      </div>
    </div>
  )
}
