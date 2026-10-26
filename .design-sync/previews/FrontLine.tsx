import { FrontLine, duel, duelSkin, duelSkinVars } from 'party-games-ds'

// The military track between the two capitals, from Sam's side.
function Line({ id }: { id: string }) {
  const st = duel.situation(id)
  const dir = duel.you === st.seatOrder[0] ? 1 : -1
  return (
    <div style={{ ...duelSkinVars, background: duelSkin.ages[st.age].ground[1], width: 375, padding: '16px 0' }}>
      <FrontLine pawn={dir * st.pawn} tokens={st.militaryTokens.map(t => ({ ...t, at: dir * t.at }))} width={375} theirName="Priya" />
    </div>
  )
}
export const AgeII = () => <Line id="ageII" />
export const AgeIII = () => <Line id="ageIII" />
export const AtACapital = () => <Line id="endMilitary" />
