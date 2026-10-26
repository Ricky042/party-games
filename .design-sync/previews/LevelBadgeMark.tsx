import { LevelBadgeMark, DcFrame, DcNight } from 'party-games-ds'

// A Nemesis's level, 1 to 4.
export const EveryLevel = () => (
  <DcNight.Provider value>
    <DcFrame on="ink" style={{ height: 'auto',  width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'row', gap: 16, alignItems: 'center', justifyContent: 'center' }}>
      <LevelBadgeMark level={1} height={24} /><LevelBadgeMark level={2} height={24} /><LevelBadgeMark level={3} height={24} /><LevelBadgeMark level={4} height={24} />
    </DcFrame>
  </DcNight.Provider>
)
