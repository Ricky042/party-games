import { DuelBar, duelSkin, duelSkinVars } from 'party-games-ds'

// The game's top bar: the Age and its light, the room code, the menu.
const Strip = ({ age, title }: { age: 1 | 2 | 3; title?: string }) => (
  <div style={{ ...duelSkinVars, background: duelSkin.ages[age].bar, width: 375 }}><DuelBar age={age} code="K7QM2X" title={title} /></div>
)
export const AgeI = () => <Strip age={1} />
export const AgeIII = () => <Strip age={3} />
export const TheDraft = () => <Strip age={1} title="Wonders" />
