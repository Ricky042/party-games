import { StructureMap, duel, duelSkin, duelSkinVars } from 'party-games-ds'

// The whole structure, small: what's coming and what a take will uncover. Each Age from a real game.
function Map({ id, age }: { id: string; age: 1 | 2 | 3 }) {
  const st = duel.situation(id)
  const slots = duel.slotViews(st, duel.you)
  const lifted = slots.find(s => s.accessible && !s.taken && s.cover)?.index
  const reveal = lifted === undefined ? [] : st.structure.map((_, i) => i).filter(i => {
    const t = st.structure[i]
    return !t.taken && !t.faceUp && t.coveredBy.includes(lifted) && t.coveredBy.every(j => j === lifted || st.structure[j].taken)
  })
  return (
    <div style={{ ...duelSkinVars, background: duelSkin.ages[age].ground[1], width: 375, padding: '12px 16px', boxSizing: 'border-box', display: 'flex', justifyContent: 'center' }}>
      {/* the table's map region on a 375 × 812 phone (planTable): 343 × 112, centred as Play.tsx centres it */}
      <StructureMap age={age} slots={slots} width={343} height={112} lifted={lifted} reveal={reveal} />
    </div>
  )
}
export const AgeI = () => <Map id="ageI" age={1} />
export const AgeIIWithALift = () => <Map id="ageII" age={2} />
export const AgeIII = () => <Map id="ageIII" age={3} />
