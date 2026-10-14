import type { ReactNode } from 'react'
import { SecretCard, GameThemeProvider, getGame, useGameTheme } from 'party-games-ds'

function Table({ children }: { children: ReactNode }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, padding: 28, width: 375, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>{children}</div>
}
const In = ({ game, children }: { game: string; children: ReactNode }) => (
  <GameThemeProvider flavor={getGame(game)}><Table>{children}</Table></GameThemeProvider>
)

export const FaceDown = () => (
  <In game="spyfall"><SecretCard kind="Location" value="The submarine" detail="You are the sonar operator." width={260} /></In>
)
export const FaceUp = () => (
  <In game="spyfall"><SecretCard kind="Location" value="The submarine" detail="You are the sonar operator." width={260} faceUp /></In>
)
export const WithHint = () => (
  <In game="fakeArtist"><SecretCard kind="Word" value="Lighthouse" detail="Category: buildings" width={260} hint hintNoun="word" holdRing /></In>
)
export const FaceUpWord = () => (
  <In game="fakeArtist"><SecretCard kind="Word" value="Lighthouse" detail="Category: buildings" width={260} faceUp /></In>
)
