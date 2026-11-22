// The audio root of a DC room: mounted once above the lobby, the table and the end screen, so the set's ambience bed runs
// for the whole game and one delegated listener gives every button its tap sound.
import { useEffect } from 'react'
import { useAmbience } from '../../audio/useSound'
import type { DcFlavour } from '../../audio/derive/dcCues'
import { useDcSfx } from './useDcSfx'
import { markDcMounted, setDcFlavour } from './sound'

export function DcAudio({ bed, flavour }: { bed: string; flavour: DcFlavour }) {
  useAmbience('dc', bed)
  useDcSfx()
  setDcFlavour(flavour)
  useEffect(() => { markDcMounted(); setDcFlavour(flavour) }, [flavour])
  return null
}
