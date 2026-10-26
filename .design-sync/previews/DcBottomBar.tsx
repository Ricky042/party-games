import { DcBottomBar, DcPrimaryButton, DcSecondaryButton, DcWaitingButton, DcFrame } from 'party-games-ds'

// The bottom bar's buttons, with the game's own labels.
export const YourTurn = () => (
  <DcFrame style={{ height: 'auto',  width: 375 }}><DcBottomBar><DcSecondaryButton onPress={() => {}}>← Hand</DcSecondaryButton><DcPrimaryButton onPress={() => {}} width={150}>END TURN</DcPrimaryButton></DcBottomBar></DcFrame>
)
export const ToTheRack = () => (
  <DcFrame style={{ height: 'auto',  width: 375 }}><DcBottomBar><DcPrimaryButton onPress={() => {}}>TO THE RACK · 8 POWER</DcPrimaryButton></DcBottomBar></DcFrame>
)
export const Waiting = () => (
  <DcFrame style={{ height: 'auto',  width: 375 }}><DcBottomBar><DcWaitingButton>SAM’S TURN · 5 POWER</DcWaitingButton></DcBottomBar></DcFrame>
)
