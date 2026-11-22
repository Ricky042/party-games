// A sound for a screen that is just shown: plays once per mount (never on a reload's first moments: dcAuto's gate), and
// `fade` lets the scene it started go quietly when the screen closes.
import { useEffect, useRef } from 'react'
import { fadeScene } from '../../audio/engine'
import type { CueOpts } from '../../audio/types'
import { dcAuto } from './sound'

let seq = 0

export function useMountCue(name: string | null, opts?: CueOpts & { fade?: number }) {
  const key = useRef('mount:' + ++seq)
  const o = useRef(opts)
  useEffect(() => {
    const { fade, ...cueOpts } = o.current ?? {}
    if (name) dcAuto(name, key.current, cueOpts)
    return () => { if (fade) fadeScene(fade) }
  }, [name])
}
