import type { CSSProperties } from 'react'
import { NightHeader, GameThemeProvider, getGame, clocktower } from 'party-games-ds'

// The Clocktower sky is fixed-position: this frame (transformed) holds it to the preview's 375 px.
const Frame = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'relative', width: 375, overflow: 'hidden', transform: 'translateZ(0)' }}>{children}</div>

// The top of a night choice: your medallion, your role, the engine's prompt for tonight.
const box = { position: 'relative', width: 375, height: 120, overflow: 'hidden', transform: 'translateZ(0)' } as CSSProperties
function Head({ id }: { id: string }) {
  const gs = clocktower.situation(id)
  const me = gs.players[clocktower.you]
  const info = gs.nightInfoMap?.[clocktower.you]
  const prompt = info && 'prompt' in info ? info.prompt : undefined
  return (
    <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="night" lightsDown>
      <div style={box}><NightHeader roleId={me.displayRole} prompt={prompt} /></div>
    </GameThemeProvider></Frame>
  )
}
export const FortuneTeller = () => <Head id="nightChoice" />
export const TheImp = () => <Head id="demonNight" />
