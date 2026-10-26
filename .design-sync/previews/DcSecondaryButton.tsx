import { DcBottomBar, DcSecondaryButton, DcPrimaryButton, DcFrame } from 'party-games-ds'

// The other bottom-bar button, beside the gold one.
export const BesideEndTurn = () => (
  <DcFrame style={{ height: 'auto',  width: 375 }}><DcBottomBar><DcSecondaryButton onPress={() => {}}>← Hand</DcSecondaryButton><DcPrimaryButton onPress={() => {}} width={150}>END TURN</DcPrimaryButton></DcBottomBar></DcFrame>
)
