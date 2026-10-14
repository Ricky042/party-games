import type { ReactNode } from 'react'
import { PrintedCardBack, getGame, colors } from 'party-games-ds'

const Felt = ({ game, children }: { game: string; children: ReactNode }) => (
  <div style={{ background: getGame(game)!.lamp.table, padding: 24, display: 'flex', gap: 16, alignItems: 'center' }}>{children}</div>
)
const back = (game: string, w = 120, h = 168) => {
  const g = getGame(game)!
  return <PrintedCardBack id={g.cardBack} lamp={g.lamp} width={w} height={h} label={g.shortName + ' card back'} />
}

export const Clocktower = () => <Felt game="botc">{back('botc')}</Felt>
export const FakeArtistAndSpyfall = () => (
  <div style={{ display: 'flex' }}><Felt game="fakeArtist">{back('fakeArtist')}</Felt><Felt game="spyfall">{back('spyfall')}</Felt></div>
)
export const WhatOnEarthAndTwoRooms = () => (
  <div style={{ display: 'flex' }}><Felt game="whatOnEarth">{back('whatOnEarth')}</Felt><Felt game="twoRooms">{back('twoRooms')}</Felt></div>
)
export const SmallHand = () => <Felt game="skull">{back('skull', 60, 84)}{back('skull', 60, 84)}{back('skull', 60, 84)}</Felt>
export const DeadTokenDisc = () => {
  const g = getGame('botc')!
  return <div style={{ background: colors.house, padding: 24 }}><PrintedCardBack id={g.cardBack} lamp={g.lamp} width={44} height={44} variant="token" /></div>
}
