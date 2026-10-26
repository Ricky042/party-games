import { DcBottomBar, DcPrimaryButton, DcFrame } from 'party-games-ds'

// The gold button for your move, with the game's own labels.
export const Labels = () => (
  <DcFrame style={{ height: 'auto',  width: 375 }}>
    <DcBottomBar><DcPrimaryButton onPress={() => {}}>END TURN</DcPrimaryButton></DcBottomBar>
    <DcBottomBar><DcPrimaryButton onPress={() => {}}>TO THE RACK · 8 POWER</DcPrimaryButton></DcBottomBar>
    <DcBottomBar><DcPrimaryButton onPress={() => {}}>PLAY AGAIN</DcPrimaryButton></DcBottomBar>
  </DcFrame>
)
