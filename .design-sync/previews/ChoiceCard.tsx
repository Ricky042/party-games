import type { CSSProperties } from 'react'
import { ChoiceCard, GameThemeProvider, getGame } from 'party-games-ds'

// The Clocktower sky is fixed-position: this frame (transformed) holds it to the preview's 375 px.
const Frame = ({ children }: { children: React.ReactNode }) => <div style={{ position: 'relative', width: 375, overflow: 'hidden', transform: 'translateZ(0)' }}>{children}</div>

// The choice card in your pool: empty, filled as you pick, sealed once sent; the Demon's is evil.
const box = { position: 'relative', width: 375, height: 230, overflow: 'hidden', transform: 'translateZ(0)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 } as CSSProperties
const W = 108, H = 150
export const PickingAndSent = () => (
  <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="night" lightsDown>
    <div style={box}>
      <ChoiceCard verb="Check" slots={[{ value: null, empty: 'Tap a player' }, { value: null, empty: 'Tap a player' }]} width={W} height={H} />
      <ChoiceCard verb="Check" slots={[{ value: 'Priya', empty: 'Tap a player' }, { value: 'Jo', empty: 'Tap a player' }]} width={W} height={H} />
      <ChoiceCard verb="Check" slots={[{ value: 'Priya', empty: 'Tap a player' }, { value: 'Jo', empty: 'Tap a player' }]} sealed sealedText="Check Priya and Jo" width={W} height={H} />
    </div>
  </GameThemeProvider></Frame>
)
export const TheDemon = () => (
  <Frame><GameThemeProvider flavor={getGame('botc')} skyPhase="night" lightsDown>
    <div style={box}>
      <ChoiceCard verb="Kill" slots={[{ value: 'Dela', empty: 'Tap a player to kill' }]} evil width={W} height={H} />
      <ChoiceCard verb="Kill" slots={[{ value: 'Dela', empty: 'Tap a player to kill' }]} evil sealed sealedText="Kill Dela" width={W} height={H} />
      <ChoiceCard verb="Kill" slots={[{ value: null, empty: 'Tap a player to kill' }]} evil timedOut width={W} height={H} />
    </div>
  </GameThemeProvider></Frame>
)
