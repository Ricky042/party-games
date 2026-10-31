// The changes lab's list (/#/changes): what each commit changed that can be seen, newest first, and where to try it. A
// new commit with something to see gets an entry here, in the same commit (CLAUDE.md, "Docs"). A commit can't name its
// own hash, so `hash` is filled in by the next entry; the decision number is what identifies an entry.
export type LabId = 'lotr' | 'duel'

/** One place to try a change: a situation in a game's motion lab (lotrLabScenarios, duelLabScenarios; tested). */
export interface ChangeTry {
  label: string
  lab: LabId
  entry: string
  /** opens on Priya's phone, not Sam's */
  seat?: 'them'
  /** what to do or look for here, when it's more than the change's own line */
  look?: string
}

export interface Change {
  title: string
  /** what's different, and what should be seen */
  what: string
  tries: ChangeTry[]
}

export interface CommitChanges {
  decision: number
  hash?: string
  date: string
  subject: string
  changes: Change[]
}

export const COMMIT_CHANGES: CommitChanges[] = [
  {
    decision: 204, date: '2026-10-31',
    subject: 'Lord of the Rings Duel: every chapter deals face down with no flash, cards fly down from the tree, tabs slide with their cards, a danger strip that stays up',
    changes: [
      {
        title: 'Chapter I deals too',
        what: 'The first chapter used to be on the table already when its opening lifted. Now it deals like the others, and the other player’s first move waits until it has finished.',
        tries: [
          { label: 'The start of a game', lab: 'lotr', entry: 'opening', look: 'It plays as this opens: the sides, then chapter I, then the deal. ↺ Reset plays it again. Tap to skip the opening: it still deals.' },
          { label: 'Priya moves straight away', lab: 'lotr', entry: 'pOpening', look: 'Tap Run. Her popup comes only once the opening and the deal have finished.' },
        ],
      },
      {
        title: 'Minis deal face down',
        what: 'Every mini flies in showing its back, and the face-up ones turn from back to face as they land, not from front to front.',
        tries: [{ label: 'A chapter’s last card', lab: 'lotr', entry: 'rEnd', look: 'Tap Run. After Priya’s popup and the chapter opening, watch the tree as it deals. Half speed is in the panel.' }],
      },
      {
        title: 'No flash before the deal',
        what: 'The opening lifts onto an empty table: no glimpse of the new cards and a flicker before they deal.',
        tries: [{ label: 'A chapter’s last card', lab: 'lotr', entry: 'rEnd', look: 'Tap Run, and watch the moment the chapter opening lifts.' }],
      },
      {
        title: 'A card joining the row flies down from the tree',
        what: 'From either phone: the new card leaves its mini in the tree and flies, growing, to its place in the row. A mini turning over mid-chapter also goes from its back to its face now.',
        tries: [
          { label: 'A card that turns over first', lab: 'lotr', entry: 'rStay', look: 'Tap Run. After Priya’s popup: the mini turns from its back to its face, then the card flies down.' },
          { label: 'A face-up card, uncovered', lab: 'lotr', entry: 'rUncovers', look: 'Tap Run. Nothing to turn over: it flies straight down.' },
          { label: 'From the player who took', lab: 'lotr', entry: 'rStay', seat: 'them', look: 'Tap Run. Priya’s phone: the same flight.' },
        ],
      },
      {
        title: '“Reveals n” slides with its card',
        what: 'A card that moves carries its tab with it, already showing its new count, instead of it popping in after the card has stopped.',
        tries: [
          { label: 'Four become three', lab: 'lotr', entry: 'rDown', look: 'Tap Run, and watch the tabs on the cards as they slide into one row.' },
          { label: 'A take that reveals two', lab: 'lotr', entry: 'rShift', look: 'Tap Run. The tab rides on the card that slides.' },
        ],
      },
      {
        title: 'Closing a covered card',
        what: 'A card further up the tree shrinks as it flies back, turns into its mini on the way and lands behind the cards over it, with no stop in front of the tree.',
        tries: [{ label: 'Read a covered card', lab: 'lotr', entry: 'chapter2', look: 'Hide the panel, tap a card in the tree that’s covered by others, then close it.' }],
      },
      {
        title: 'The dot on a brazier both sides hold',
        what: 'It’s the other side’s colour: amber on Sauron’s phone, red on the Fellowship’s.',
        tries: [
          { label: 'As Sauron', lab: 'lotr', entry: 'sharedRegion', seat: 'them', look: 'The Regions’ row: the red flame with the yellow dot.' },
          { label: 'As the Fellowship', lab: 'lotr', entry: 'sharedRegion', look: 'The same brazier: the yellow flame with the red dot.' },
        ],
      },
      {
        title: 'The danger strip stands still',
        what: 'It stays up through every move, with no wipe. Its number rolls when it changes.',
        tries: [
          { label: 'A move with the strip up', lab: 'lotr', entry: 'dHold', look: 'Tap Run. The table resets once as it starts; from there the strip doesn’t move, all through the move.' },
          { label: 'A step closer', lab: 'lotr', entry: 'dTick', look: 'Tap Run. Once the move has played, “2 steps” rolls to “1 step”.' },
        ],
      },
    ],
  },
  {
    decision: 201, hash: 'bca6ed8', date: '2026-10-31',
    subject: 'Lord of the Rings Duel: every move told in the popup, a table that stands still, rings one by one; motion labs for it and 7 Wonders Duel',
    changes: [
      {
        title: 'The popup tells every move',
        what: 'Whatever the other player takes, the popup opens: the card flies up from its slot into the window, and when the popup times out (or you tap it) flies on to where it belongs.',
        tries: [
          { label: 'A green card', lab: 'lotr', entry: 'pGreen', look: 'It flies on from the window to its brazier.' },
          { label: 'A blue card', lab: 'lotr', entry: 'pBlue', look: 'It flies on to the Nazgûl’s token, and the road walks.' },
          { label: 'A yellow card', lab: 'lotr', entry: 'pYellow', look: 'It flies to mid-screen and breaks into coins.' },
          { label: 'A grey card', lab: 'lotr', entry: 'pGrey', look: 'It flies into her skills on the top bar.' },
          { label: 'A purple card', lab: 'lotr', entry: 'pPurple' },
          { label: 'A discard', lab: 'lotr', entry: 'pDiscard', look: 'The card burns where it stands in the window, and its coins rise from the burn onto her coin.' },
          { label: 'A Landmark', lab: 'lotr', entry: 'pLandmark', look: 'The Landmark in the popup, then the map sheet.' },
        ],
      },
      {
        title: 'The popup keeps its time',
        what: 'The other player choosing a Region a second later no longer cuts the popup short, and until they choose it says which Regions are on offer.',
        tries: [{ label: 'A red card', lab: 'lotr', entry: 'pRed', look: 'Priya picks about a second in. The popup stays its full time, reading “Choosing … or …”, then the map sheet follows.' }],
      },
      {
        title: 'The opening holds the popup',
        what: 'A first move made while the chapter opening is still up waits for it, instead of playing out underneath.',
        tries: [{ label: 'Priya moves during the opening', lab: 'lotr', entry: 'pOpening', look: 'Priya moves while the opening plays; the popup comes only once it has gone. Tap to skip the opening, too.' }],
      },
      {
        title: 'The table stands still',
        what: 'The sky, the road and the tree never move, whatever the cards do. Keep your eye on the road through a whole move.',
        tries: [
          { label: 'Three cards left', lab: 'lotr', entry: 'rDown', look: 'Four become three: one row, larger, in the middle. The road doesn’t move.' },
          { label: 'A danger strip', lab: 'lotr', entry: 'dangerQuest', look: 'The strip takes its band from the cards, which are a little smaller. The road stands where it does on every other screen. Play a card by hand: the cards keep their size through the move.' },
          { label: 'A chapter’s last card', lab: 'lotr', entry: 'rEnd', look: 'The next chapter deals into the same frame.' },
        ],
      },
      {
        title: 'One row floats, larger',
        what: 'Three cards or fewer sit in one row in the middle of the same space, growing as there are fewer.',
        tries: [
          { label: 'Three cards', lab: 'lotr', entry: 'rThree' },
          { label: 'Two cards', lab: 'lotr', entry: 'rTwo' },
          { label: 'One card', lab: 'lotr', entry: 'rOne' },
        ],
      },
      {
        title: 'No more 2 × 2 → 3 × 1 → 2 × 2',
        what: 'A take that will reveal a card holds that card’s place: nothing closes up only to open again.',
        tries: [
          { label: 'Four cards, reveals one', lab: 'lotr', entry: 'rStay', look: 'The other three don’t move at all. The new card turns over into the space.' },
          { label: 'A take that reveals two', lab: 'lotr', entry: 'rShift', look: 'The row grows, so the others slide, once, straight to their places, still in left-to-right order.' },
          { label: 'From your own phone', lab: 'lotr', entry: 'rStay', seat: 'them', look: 'Priya’s phone: the same take, from the player who made it. Tap Run, or play it by hand from her read.' },
        ],
      },
      {
        title: 'Rings drawn one by one',
        what: 'The 3-ring card shows three ring icons rather than “3” and a ring, on the card and in the tree.',
        tries: [{ label: 'The 3-ring card', lab: 'lotr', entry: 'pThreeRings', look: 'Three rings on the card; Run to see them in the popup too.' }],
      },
      {
        title: 'Regions on the tree’s red cards',
        what: 'A red card still covered in the tree shows its Regions beside “1 + flag” in the strip you can see. At 375 wide there’s only room for the count and Regions.',
        tries: [{ label: 'Look at the tree', lab: 'lotr', entry: 'rStay', look: 'The red cards in the tree, above the row. Tap one to read it.' }],
      },
      {
        title: 'Motion labs for both games',
        what: 'Pick a move, tap Run, watch it from either seat, on a table of its own. Both are in Development tools.',
        tries: [
          { label: 'Middle-earth’s lab', lab: 'lotr', entry: 'pBlue', look: 'Use the panel’s list for any other move or situation. Half speed is in the panel.' },
          { label: '7 Wonders Duel’s lab', lab: 'duel', entry: 'mBuild', look: 'Use the panel’s list for any other move or situation.' },
        ],
      },
    ],
  },
  {
    decision: 199, hash: '8c4cc3b', date: '2026-10-29',
    subject: 'Lord of the Rings Duel: every Alliance token has its own picture in C4',
    changes: [{
      title: 'Each Alliance token’s own picture',
      what: 'The choice of Alliance token shows each token’s own picture, so two of one Race never match.',
      tries: [{ label: 'Choosing a token', lab: 'lotr', entry: 'choiceAlliance' }],
    }],
  },
  {
    decision: 198, hash: 'bc3cf3b', date: '2026-10-28',
    subject: 'Lord of the Rings Duel: the read lands exactly on its slot, and the chapter opening fades out fully',
    changes: [{
      title: 'A read lands exactly',
      what: 'Reading a card leaves its space empty, and closing it flies the card back onto its slot with no snap. Press and hold a card before you let go, too: that used to land it off.',
      tries: [{ label: 'Read a card, close it', lab: 'lotr', entry: 'chapter2', look: 'Hide the panel, tap a front card, then close its read.' }],
    }],
  },
]
