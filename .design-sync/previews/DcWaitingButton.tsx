import { DcBottomBar, DcWaitingButton, DcFrame } from 'party-games-ds'

// Someone else's turn, in the bottom bar.
export const SamsTurn = () => (
  <DcFrame style={{ height: 'auto',  width: 375 }}><DcBottomBar><DcWaitingButton>SAM’S TURN · 5 POWER</DcWaitingButton></DcBottomBar></DcFrame>
)
