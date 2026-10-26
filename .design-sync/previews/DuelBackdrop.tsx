import { DuelBackdrop } from 'party-games-ds'

// The sky and the plain for each Age: dawn, day, dusk.
const Frame = ({ age }: { age: 1 | 2 | 3 }) => (
  <div style={{ position: 'relative', width: 375, height: 260, overflow: 'hidden' }}><DuelBackdrop age={age} horizon={170} /></div>
)
export const AgeIDawn = () => <Frame age={1} />
export const AgeIIDay = () => <Frame age={2} />
export const AgeIIIDusk = () => <Frame age={3} />
