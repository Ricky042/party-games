import { HeroDisc, DcFrame } from 'party-games-ds'

// Each hero's disc (its art loads from the live app), face down, and away.
const heroes = ['aquaman', 'batman', 'cyborg', 'flash', 'greenLantern', 'superman', 'wonderWoman'] as const
export const EveryHero = () => (
  <DcFrame style={{ height: 'auto',  width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'row', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
    {heroes.map(h => <HeroDisc key={h} hero={h} size={40} />)}
  </DcFrame>
)
export const FaceDownAndAway = () => (
  <DcFrame style={{ height: 'auto',  width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'row', gap: 14, justifyContent: 'center' }}>
    <HeroDisc hero="batman" size={40} faceDown /><HeroDisc hero="flash" size={40} away />
  </DcFrame>
)
