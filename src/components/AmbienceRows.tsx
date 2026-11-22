// Ambience beds as on/off buttons, for the labs: each bed a pack has (the Nile at night), to hear it on its own.

import { useEffect, useState } from 'react'
import { ambienceOn, startAmbience, stopAmbience } from '../audio/engine'
import { loadPack } from '../audio/packs'
import { startAudio } from '../audio/useSound'
import { C, T, chalkA } from '../design/tokens'

export function AmbienceRows({ packs, ink }: { packs: { id: string; names: string[] }[]; ink?: string }) {
  const [, tick] = useState(0)
  useEffect(() => { startAudio(); packs.forEach(p => void loadPack(p.id)) }, [packs])
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {packs.flatMap(p => p.names.map(n => {
        const on = ambienceOn(p.id, n)
        return (
          <button key={p.id + n} type="button" style={{ minHeight: 44, padding: '0 14px', borderRadius: 10, border: ink ? `1.5px solid ${ink}` : `1px solid ${chalkA(on ? 0.6 : 0.2)}`, background: ink ? (on ? 'rgba(0,0,0,.14)' : 'transparent') : chalkA(on ? 0.18 : 0.06), color: ink ?? C.chalk, cursor: 'pointer', ...T.small }}
            onClick={() => { if (on) stopAmbience(p.id, n); else void loadPack(p.id).then(() => { startAmbience(p.id, n); tick(x => x + 1) }); tick(x => x + 1) }}>
            {p.id}:{n} · {on ? 'ON (tap to stop)' : 'OFF (tap to play)'}
          </button>
        )
      }))}
    </div>
  )
}
