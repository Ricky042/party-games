import { SealMark, ScorePileMark, UnavoidableMark, LevelBadgeMark, DcFrame, DcNight, dc } from 'party-games-ds'

// Justice League Dark's marks: Seal, the score pile, Unavoidable, a Nemesis's level.
const Item = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, fontFamily: dc.font.body, fontWeight: 700, fontSize: 12 }}>{children}{label}</span>
)
export const TheMarks = () => (
  <DcNight.Provider value>
    <DcFrame on="ink" style={{ height: 'auto',  width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'row', gap: 16, alignItems: 'flex-end', justifyContent: 'center' }}>
      <Item label="Seal"><SealMark size={28} /></Item>
      <Item label="Score pile"><ScorePileMark size={28} /></Item>
      <Item label="Unavoidable"><UnavoidableMark size={24} /></Item>
      <Item label="Level 3"><LevelBadgeMark level={3} height={24} /></Item>
    </DcFrame>
  </DcNight.Provider>
)
