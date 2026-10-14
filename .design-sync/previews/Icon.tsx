import type { ReactNode } from 'react'
import { Icon, colors, useGameTheme } from 'party-games-ds'

function Row({ children }: { children: ReactNode }) {
  const { lamp } = useGameTheme()
  return <div style={{ background: lamp.table, padding: 24, display: 'flex', gap: 20, alignItems: 'center' }}>{children}</div>
}
const icons = (names: string[], size = 24) => names.map(n => <Icon key={n} name={n} size={size} color={colors.chalk} />)

export const GameEmblems = () => <Row>{icons(['clocktower', 'brush', 'saucer', 'pin', 'doors', 'skull', 'harmonies', 'duel'], 32)}</Row>
export const Interface = () => <Row>{icons(['back', 'close', 'check', 'plus', 'minus', 'share', 'sliders', 'book', 'person', 'leave', 'eye', 'alert'])}</Row>
export const Sizes = () => <Row>{[16, 20, 24, 32, 48].map(s => <Icon key={s} name="clocktower" size={s} color={colors.chalk} />)}</Row>
export const Colours = () => (
  <Row>
    <Icon name="good" size={28} color={colors.good} />
    <Icon name="evil" size={28} color={colors.evil} />
    <Icon name="check" size={28} color={colors.highlighter} />
    <Icon name="alert" size={28} color={colors.smoke} />
  </Row>
)
