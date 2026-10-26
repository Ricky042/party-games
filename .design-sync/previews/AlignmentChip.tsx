import { AlignmentChip, colors } from 'party-games-ds'

export const OnACard = () => (
  <div style={{ background: colors.bone, padding: 20, display: 'flex', gap: 12 }}>
    <AlignmentChip alignment="good" />
    <AlignmentChip alignment="evil" />
  </div>
)
export const OnTheTable = () => (
  <div style={{ background: '#2E2924', padding: 20, display: 'flex', gap: 12 }}>
    <AlignmentChip alignment="good" onBone={false} />
    <AlignmentChip alignment="evil" onBone={false} />
  </div>
)
