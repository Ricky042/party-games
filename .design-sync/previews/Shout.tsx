import { Shout, DcFrame } from 'party-games-ds'

// A comic shout in Bangers, with the game's own words.
export const TheGamesShouts = () => (
  <DcFrame style={{ height: 'auto',  width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
    <Shout size={54}>YOUR TURN!</Shout>
    <Shout size={60}>INCOMING!</Shout>
    <Shout size={44}>CLANG!</Shout>
  </DcFrame>
)
