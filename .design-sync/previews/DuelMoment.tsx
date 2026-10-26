import { DuelMoment, duelSkin, duelSkinVars } from 'party-games-ds'

// A moment over the scene, in its three tones, with the game's own words.
const Frame = ({ children }: { children: React.ReactNode }) => (
  <div style={{ ...duelSkinVars, position: 'relative', background: duelSkin.ages[2].ground[0], width: 375, height: 170 }}>{children}</div>
)
export const Plain = () => <Frame><DuelMoment title="The seventh Wonder" line="Only seven are built: the last one is out of the game." style={{ top: 20 }} /></Frame>
export const Gold = () => <Frame><DuelMoment title="A pair" line="You have two wheels: a progress token." tone="gold" style={{ top: 20 }} /></Frame>
export const Alert = () => <Frame><DuelMoment title="Careful" line="Priya is one shield from your capital." tone="alert" style={{ top: 20 }} /></Frame>
