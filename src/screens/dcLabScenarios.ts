// The DC motion lab's situations (/#/dc-lab): a table set up as in the motion handoff's mock-ups and "Check on a
// phone" list (final_A/dc-motion/HANDOFF_DC_MOTION.md), then timed steps through the real engine, so each beat can be
// compared with Claude Design's drawn animations. Local only: nothing is written to Firebase.
//
// The table: You (Cyborg), Sam (Batman), Priya (Aquaman), Jo (The Flash). The Line-Up: The Riddler, X-Ray Vision,
// Robin, The Watchtower, Utility Belt. The Super-Villain on top: Black Manta.
import type { DcEmoteMood, DcPlayer, DcState } from '../types/dc'
import { WL_HEROES, WL_MAIN_DECK, WL_VP } from '../data/dcWolCards'
import { syncWlPool } from '../utils/dc/wolPatch'
import type { LabSay } from './labTalk'
import type { HintState } from '../components/dc/useChampionHints'
import type { WhyLines } from '../components/dc/ChampionHint'
import type { DcLabPickPlay, DcLabZoom } from './DcGameScreen'
import { seedReview, type Mark } from '../components/dc/moveGrades'
import { seedOdds, type OddsPoint } from '../components/dc/winOdds'
import { seedFullLog } from '../components/dc/fullLog'
import { labLog, marksOnLog } from './dcLabLog'
import { CHALLENGE_BOT, RUNGS, challengeLobby, dealDaily, dealRung } from '../utils/dc/challenge'
import { dailySet, dayKey } from '../utils/board/daily'
import { openChallengesOnLobby, seedLabChallenges, type LadderV1 } from '../components/dc/ladderStore'
import { activateDcAbility, answerDc, answerNext, buildDcPlayer, defaultAnswer, buildInitialDcState, buyCard, draftWith, endTurn, passAway, playCard, scoresOf, setDcBaseOptions, setDcOptions, startDc } from '../utils/dcLogic'
import { camelsOf, caravanOf, masterOf, srToll } from '../utils/dc/saltroad'

/** `say`: another seat sends an emote or a message (table talk); its `run` leaves the table as it is. */
export interface LabStep { wait: number; run: (st: DcState) => DcState | null; say?: LabSay }
export interface LabScenario {
  id: string
  title: string
  /** what to look for, and what to tap yourself */
  note: string
  /** whose phone the lab shows */
  me: string
  view?: 'hand' | 'rack'
  /** a lobby: the room's Open rooms listing (the lab has no Firebase, so this stands in for it) */
  listing?: 'on' | 'off'
  /** War of Light's move grades: every mark on the last log rows, one popped up and kept there */
  grades?: 'gallery'
  /** a Champion hint as given (no net behind it), and "Why?" open on one of its rows with these lines */
  hints?: HintState
  hintWhy?: { row: number; lines: WhyLines }
  /** a card read in full as it opens, its rulings up when `rulings` (the card lookup) */
  zoom?: DcLabZoom
  /** Play several: the hand in pick mode with these cards numbered, or (`run`) these being played in order */
  pickPlay?: DcLabPickPlay
  /** War of Light Balanced: the commanders' sheet open as it starts */
  cmds?: boolean
  /** Emerald Dawn: the opening plays as the situation starts */
  intro?: boolean
  /** a watcher's screen (decision 637): the real screens, read only, from seat `me` (and the next turn's, followed). The lab counts what the screens write: always 0 */
  watching?: boolean
  /** this phone's own records (the move grades, the win-chance readings) set before the screen draws */
  seed?: (st: DcState) => void
  build: () => DcState
  steps: LabStep[]
}

const SEATS: [string, string, string][] = [['p0', 'You', 'cyborg'], ['p1', 'Sam', 'batman'], ['p2', 'Priya', 'aquaman'], ['p3', 'Jo', 'flash']]
export const LAB_SEATS = SEATS.map(([id, name]) => ({ id, name }))

/** A started game with the lab's table; `turn` is whose turn it is. Instance ids from #50 up are the lab's own. */
function table(turn = 'p0'): DcState {
  const lobby = buildInitialDcState('LAB', 'p0', 'You')
  for (const [id, name] of SEATS.slice(1)) {
    lobby.players[id] = buildDcPlayer(id, name, false, lobby.seatOrder.length)
    lobby.seatOrder.push(id)
  }
  const st = startDc(lobby, 4242) as DcState
  SEATS.forEach(([id, , hero]) => { st.players[id].hero = hero })
  st.turn = { ...(st.turn as NonNullable<DcState['turn']>), pid: turn }
  st.lineUp = ['riddler#50', 'xRayVision#50', 'robin#50', 'watchtower#50', 'utilityBelt#50']
  st.superVillains = ['blackManta#0', 'darkseid#0', 'joker#0', 'sinestro#0']
  st.svFaceUp = true
  st.players.p0.hand = ['punch#50', 'kick#50', 'superStrength#50', 'kidFlash#50', 'vulnerability#50']
  // the log says it's `turn`'s turn, and Heroes dealt has been seen (the screen shows it while logCount is 1)
  st.log = [{ n: 2, kind: 'turn', by: turn }]
  st.logCount = 2
  return st
}
/** You's hand as the lab's table first dealt it, before table() gave it the lab's cards. */
function dealtHand(): string[] {
  const lobby = buildInitialDcState('LAB', 'p0', 'You')
  for (const [id, name] of SEATS.slice(1)) {
    lobby.players[id] = buildDcPlayer(id, name, false, lobby.seatOrder.length)
    lobby.seatOrder.push(id)
  }
  return (startDc(lobby, 4242) as DcState).players.p0.hand
}
const P = (st: DcState, id: string): DcPlayer => st.players[id]
const power = (st: DcState, n: number) => { st.turn!.power = n; return st }
const play = (pid: string, inst: string, wait = 900): LabStep => ({ wait, run: s => playCard(s, pid, inst) })
/** Another seat sends an emote or a message (table talk, final_A/dc-chat); the table stays as it is. */
export const say = (from: string, what: DcEmoteMood | { text: string }, wait = 600): LabStep =>
  ({ wait, run: s => s, say: typeof what === 'string' ? { from, mood: what } : { from, text: what.text } })
const fiveSeats = (s: DcState) => { s.players.p4 = { ...buildDcPlayer('p4', 'Deepika', false, 4), hero: 'greenLantern', hand: ['punch#54', 'kick#54'] }; s.seatOrder.push('p4'); return s }
const buyLine = (pid: string, inst: string, wait = 900): LabStep => ({ wait, run: s => buyCard(s, pid, { from: 'lineUp', inst }) })
const answer = (pid: string, cards: string[], wait = 1400, option?: string): LabStep => ({ wait, run: s => answerDc(s, pid, { cards, ...(option ? { option } : {}) }) })
const end = (pid: string, wait = 900): LabStep => ({ wait, run: s => endTurn(s, pid) })
/** apply steps now, while building (a table with cards already played) */
const now = (st: DcState, ...fns: ((s: DcState) => DcState | null)[]) => fns.reduce((s, f) => f(s) ?? s, st)

export const SCENARIOS: LabScenario[] = [
  {
    id: 'play', title: '1 · Play a card from the hand', me: 'p0',
    note: 'Super Strength flies from its tile to the table, lands tilted and squashes; +5 POWER rises; the burst rolls up when it lands; the tiles close up. Or tap a card yourself, then PLAY IT (it flies from the cover).',
    build: () => table(), steps: [play('p0', 'superStrength#50', 400)],
  },
  {
    id: 'play-three', title: '2 · Play three, Power rolling', me: 'p0',
    note: 'Punch, Kick, Super Strength one after another: each lands at its own angle, the burst rolls 1 → 3 → 8 (+1 Cyborg on the Kick).',
    build: () => table(), steps: [play('p0', 'punch#50', 400), play('p0', 'kick#50', 1100), play('p0', 'superStrength#50', 1100)],
  },
  {
    id: 'location', title: '3 · A Location, then its draw', me: 'p0',
    note: 'The Watchtower flies to its chip under the strip; then Kid Flash: the Watchtower draws one and Kid Flash one, dealt in from the deck.',
    build: () => { const s = table(); P(s, 'p0').hand = ['watchtower#51', 'kidFlash#50', 'punch#50', 'kick#50', 'vulnerability#50']; return s },
    steps: [play('p0', 'watchtower#51', 400), play('p0', 'kidFlash#50', 1300)],
  },
  {
    id: 'watch-play', title: '4 · Watch someone play and buy', me: 'p0',
    note: 'Sam\'s cards fly in from his token onto the table; then he buys Kid Flash: BOUGHT! on the row, into JUST BOUGHT.',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['utilityBelt#51', 'punch#51', 'punch#52']; s.lineUp[0] = 'kidFlash#51'; return s },
    steps: [play('p1', 'utilityBelt#51', 400), play('p1', 'punch#51', 1000), buyLine('p1', 'kidFlash#51', 1200)],
  },
  {
    id: 'buy', title: '5 · Buy from the rack', me: 'p0', view: 'rack',
    note: 'BOUGHT! slams on Robin, a sheen crosses it, it shrinks into its name in the Bought tray, the gap prints in, Power rolls down; then a Kick. The BUY strips you can afford shimmer. Or tap BUY yourself.',
    build: () => power(table(), 9), steps: [buyLine('p0', 'robin#50', 500), { wait: 1500, run: s => buyCard(s, 'p0', { from: 'kick' }) }],
  },
  {
    id: 'watch-buy', title: '6 · Watch someone buy', me: 'p0',
    note: 'Sam buys X-Ray Vision: the row stamps BOUGHT! and goes to JUST BOUGHT.',
    build: () => power(table('p1'), 9), steps: [buyLine('p1', 'xRayVision#50', 500)],
  },
  {
    id: 'end-turn', title: '7 · End your turn', me: 'p0',
    note: 'The table sweeps into your discard, your new hand deals in, the Line-Up refills Robin\'s gap with a flip, Sam\'s token pulses.',
    build: () => now(table(), s => playCard(s, 'p0', 'punch#50'), s => playCard(s, 'p0', 'kick#50'), s => playCard(s, 'p0', 'superStrength#50'),
      s => buyCard(s, 'p0', { from: 'lineUp', inst: 'robin#50' })),
    steps: [end('p0', 500)],
  },
  {
    id: 'your-turn', title: '8 · Your turn begins', me: 'p0',
    note: 'Jo ends her turn: her table sweeps to her token, the Line-Up refills, then YOUR TURN! and your token pulses twice.',
    build: () => now(table('p3'), s => { P(s, 'p3').hand = ['punch#53', 'kick#53']; return s }, s => playCard(s, 'p3', 'punch#53'), s => playCard(s, 'p3', 'kick#53')),
    steps: [end('p3', 500)],
  },
  {
    id: 'attack-block', title: '9 · Attacked: block it', me: 'p0',
    note: 'Sam plays Bane: the red takeover wipes in, INCOMING!, the shake. Tap BLOCK on the Lasso of Truth: the row lifts, BLOCKED!, CLANG!, the takeover shrinks away, a card deals in, then NOT A SCRATCH!: Bane stamped ✓ AVOIDED beside your Lasso tagged YOUR DEFENSE, two WHY lines. (Or TAKE IT: grey, OOF, it drains down, then pick a card to discard.)',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['bane#51']; P(s, 'p0').hand = ['punch#50', 'kick#50', 'lassoOfTruth#51', 'superSpeed#51', 'vulnerability#50']; return s },
    steps: [play('p1', 'bane#51', 500)],
  },
  {
    id: 'attack-take', title: '10 · Attacked with no Defense: a Weakness', me: 'p0',
    note: 'Sam plays Scarecrow and you have no Defense: the takeover with only TAKE IT. Tap it: then UGH, a Weakness drops in mid-screen, −1 VP, into your discard.',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['scarecrow#51']; return s },
    steps: [play('p1', 'scarecrow#51', 500)],
  },
  {
    id: 'watch-attack', title: '11 · An attack, seen by the attacker', me: 'p1',
    note: 'You are Sam. Bane: POW!, a red line draws to each target, each is knocked; Priya blocks (BLOCKED!, CLANG! by her token), the rest take it (OOF).',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['bane#51', 'punch#51']; P(s, 'p2').hand = ['lassoOfTruth#52', 'punch#54']; return s },
    steps: [play('p1', 'bane#51', 500)],
  },
  {
    id: 'defeat', title: '12 · Defeat a Super-Villain, then the next reveal', me: 'p0', view: 'rack',
    note: 'Buy Black Manta: DEFEATED!, a crack, a gold ring, KA-BOOM, it lifts into Bought, the next prints in face down. Then end turn: NEW SUPER-VILLAIN! Darkseid on every phone (BOOM, the band unrolls, the chips tick over).',
    build: () => power(table(), 12),
    steps: [{ wait: 500, run: s => buyCard(s, 'p0', { from: 'superVillain' }) }, end('p0', 2800)],
  },
  {
    id: 'manta-fa', title: '12g · Black Manta appears: your hand to choose with', me: 'p0', view: 'rack',
    note: 'Defeat Sinestro and end your turn: Black Manta appears. Your top card is discarded and costs 1 or more, so you choose: destroy it, or discard your hand. Tap ← Look at the table, then your hand (Your hand, bottom right): it shows the hand you just drew, not an empty PLAYED.',
    build: () => {
      const s = power(table(), 12); s.superVillains = ['sinestro#0', 'blackManta#0']
      P(s, 'p0').deck = ['kick#70', 'kick#71', 'kick#72', 'robin#70', 'kick#73', 'kick#74', 'kick#75', 'robin#71']
      return s
    },
    steps: [{ wait: 500, run: s => buyCard(s, 'p0', { from: 'superVillain' }) }, end('p0', 1800)],
  },
  {
    id: 'sinestro-fa', title: '12b · Sinestro appears: every hand revealed', me: 'p0', view: 'rack',
    note: 'Buy Black Manta and end your turn: Sinestro appears. Tap OK on him: HANDS SHOWN! (Round A 5a), yours first, the Heroes ringed gold with ✓ HERO, each group’s tag (▼ DISCARD 1, ✓ NO EFFECT). OK; whoever revealed Heroes discards that many.',
    build: () => {
      const s = power(table(), 12); s.superVillains = ['blackManta#0', 'sinestro#0']
      P(s, 'p1').hand = ['robin#51', 'punch#61', 'punch#62', 'vulnerability#61', 'kick#61']
      P(s, 'p2').hand = ['punch#63', 'punch#64', 'punch#65', 'vulnerability#62', 'vulnerability#63']
      P(s, 'p3').hand = ['greenArrow#51', 'manOfSteel#51', 'punch#66', 'punch#67', 'kick#62']
      return s
    },
    steps: [{ wait: 500, run: s => buyCard(s, 'p0', { from: 'superVillain' }) }, end('p0', 2800)],
  },
  {
    id: 'top-card', title: '12h · Sam’s Power Ring turns over his top card', me: 'p0',
    note: 'Sam plays Power Ring: TOP CARD! on ink rays on every phone (Round A 5b), his Kick big, and the news line: Costs 1 or more: +3 Power, +3 POWER. OK.',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['powerRing#51']; P(s, 'p1').deck = ['kick#70', ...P(s, 'p1').deck]; return s },
    steps: [play('p1', 'powerRing#51', 500)],
  },
  {
    id: 'parallax-fa', title: '12c · Parallax appears: hands revealed, the cheap ones discarded', me: 'p0', view: 'rack',
    note: 'Buy Black Manta and end your turn: Parallax appears. Tap OK, then every hand shows, a row each, the cards costing 2 or less ringed and marked Discarded.',
    build: () => {
      const s = power(table(), 12); s.superVillains = ['blackManta#0', 'parallax#0']
      P(s, 'p1').hand = ['robin#51', 'punch#61', 'kick#61']
      P(s, 'p2').hand = ['catwoman#51', 'vulnerability#62', 'superStrength#52']
      P(s, 'p3').hand = ['punch#66', 'greenArrow#51']
      return s
    },
    steps: [{ wait: 500, run: s => buyCard(s, 'p0', { from: 'superVillain' }) }, end('p0', 2800)],
  },
  {
    id: 'darkseid-fa', title: '12d · Darkseid appears: a Villain revealed', me: 'p0', view: 'rack',
    note: 'Buy Black Manta and end your turn: Darkseid appears. Tap OK: you, Sam and Jo each reveal a Villain from your hands (a panel, marked A Villain: no discard); Priya has none and discards two.',
    build: () => {
      const s = power(table(), 12); s.superVillains = ['blackManta#0', 'darkseid#0']
      P(s, 'p0').deck = ['penguin#59', ...P(s, 'p0').deck]
      P(s, 'p1').hand = ['penguin#61', 'punch#61', 'kick#61']
      P(s, 'p2').hand = ['punch#62', 'punch#63', 'vulnerability#62']
      P(s, 'p3').hand = ['harleyQuinn#61', 'punch#66']
      return s
    },
    steps: [{ wait: 500, run: s => buyCard(s, 'p0', { from: 'superVillain' }) }, end('p0', 2800)],
  },
  {
    id: 'brainiac-play', title: '12e · Sam plays Brainiac: a card from each hand', me: 'p0',
    note: 'Sam plays Brainiac: a random card from each other hand is shown (YOUR HAND, PRIYA’S HAND, JO’S HAND), each marked Played, or A Location: not played; then Sam plays them.',
    build: () => {
      const s = table('p1'); P(s, 'p1').hand = ['brainiac#51']
      P(s, 'p0').hand = ['kick#50']; P(s, 'p2').hand = ['robin#52']; P(s, 'p3').hand = ['watchtower#53']
      return s
    },
    steps: [play('p1', 'brainiac#51', 500)],
  },
  {
    id: 'sinestro-play', title: '12f · You play Sinestro: the top of the main deck', me: 'p0',
    note: 'Tap Sinestro in your hand and PLAY: THE MAIN DECK shows its top card, Robin, marked A Hero: +3 Power, destroyed.',
    build: () => { const s = table(); P(s, 'p0').hand = ['sinestro#5', 'punch#50']; s.mainDeck = ['robin#58', ...s.mainDeck.filter(c => c !== 'robin#58')]; return s },
    steps: [],
  },
  {
    id: 'reveal', title: '13 · A Super-Villain revealed', me: 'p0',
    note: 'Jo ends her turn with Darkseid waiting face down: the reveal takes over (taps are blocked while it lands; a tap skips). Then discard two cards, or reveal a Villain.',
    build: () => { const s = table('p3'); s.svFaceUp = false; s.superVillains = ['darkseid#0', 'joker#0']; return s },
    steps: [end('p3', 500)],
  },
  {
    id: 'destroy', title: '14 · Destroy a card (Heat Vision)', me: 'p0',
    note: 'Heat Vision, then it asks; the lab picks Vulnerability: DESTROY, the card tears in two, RRRIP!, the tiles close up.',
    build: () => { const s = table(); P(s, 'p0').hand = ['heatVision#51', 'punch#50', 'kick#50', 'vulnerability#50', 'kidFlash#50']; return s },
    steps: [play('p0', 'heatVision#51', 400), answer('p0', ['vulnerability#50'], 1600)],
  },
  {
    id: 'discard', title: '15 · Draw two, discard two (The Penguin)', me: 'p0',
    note: 'The Penguin: two cards deal in, then the lab discards two: each flies from its tile to your discard count.',
    build: () => { const s = table(); P(s, 'p0').hand = ['penguin#51', 'punch#50', 'kick#50', 'vulnerability#50', 'kidFlash#50']; return s },
    steps: [play('p0', 'penguin#51', 400), answer('p0', ['vulnerability#50', 'punch#50'], 1800)],
  },
  {
    id: 'choice-discard', title: '15b · The Penguin asks: you pick (Round A 6a)', me: 'p0',
    note: 'The Penguin draws two, then asks: the drop zone across the top (INTO YOUR DISCARD PILE, 0 OF 2, two dashed places, The Penguin on the corner, TAP TO READ), your hand three across. Tap a card: it lands in the zone with ↩ BACK and leaves IN THE PILE ↑; two picked, the bar says DISCARD … + ….',
    build: () => { const s = table(); P(s, 'p0').hand = ['penguin#51', 'punch#50', 'kick#50', 'vulnerability#50', 'kidFlash#50', 'watchtower#50']; return s },
    steps: [play('p0', 'penguin#51', 400)],
  },
  {
    id: 'choice-destroy', title: '14b · Heat Vision asks: destroy (Round A 6c)', me: 'p0',
    note: 'Heat Vision asks: the zone is red and torn, DESTROY UP TO 1 · GONE FOR GOOD. Tap Vulnerability: it lands torn with RRRIP!, its place says TORN ↑; Destroy none sits beside the bar.',
    build: () => { const s = table(); P(s, 'p0').hand = ['heatVision#51', 'punch#50', 'kick#50', 'vulnerability#50', 'kidFlash#50']; return s },
    steps: [play('p0', 'heatVision#51', 400)],
  },
  {
    id: 'choice-option', title: '15c · Two-Face asks: even or odd (Round A 7)', me: 'p0',
    note: 'Two-Face asks even or odd: the ink band with Two-Face on the corner and the question, then the answers as rows. Tap one: it turns gold with ✓, the bar says it (CALL EVEN in design’s 7a, which draws Two-Face’s own split screen: not built yet).',
    build: () => { const s = table(); P(s, 'p0').hand = ['twoFace#51', 'punch#50', 'kick#50']; return s },
    steps: [play('p0', 'twoFace#51', 400)],
  },
  {
    id: 'choice-order', title: '15d · Put in order (Round A 6d)', me: 'p0',
    note: 'Three cards go back on top of your deck in an order you choose: BACK ON TOP OF YOUR DECK, 0 OF 3, 1 is drawn first. Tap them in order: each lands numbered (1, 2, 3) and leaves its ghost; ↩ BACK takes one off.',
    build: () => {
      const s = table(); P(s, 'p0').hand = ['punch#50', 'kick#50']
      s.promptCount = 1
      s.pending = { id: 1, answers: {}, cont: { card: '_lab', step: 'order', by: 'p0' },
        prompts: { p0: { kind: 'choose', cardId: 'nthMetal', by: 'p0', text: 'Put these back on top of your deck. The first you pick ends up on top.', cards: ['kick#71', 'punch#71', 'kidFlash#71'], min: 3, max: 3, ordered: true, verb: 'ON TOP' } } }
      return s
    },
    steps: [],
  },
  {
    id: 'shuffle', title: '16 · Shuffle (deck empty mid-draw)', me: 'p0',
    note: 'Your deck is empty: Kid Flash makes you draw, the discard pile flies to the deck, SHUFFLE!, the card deals in.',
    build: () => { const s = table(); const p = P(s, 'p0'); p.discard = [...p.deck, 'punch#60', 'punch#61', 'robin#60', 'kick#60']; p.deck = []; return s },
    steps: [play('p0', 'kidFlash#50', 400)],
  },
  {
    id: 'draw', title: '17 · Draw two (The Fastest Man Alive)', me: 'p0',
    note: 'Two tiles fly in from the deck one after another, each with a sheen; the deck count rolls down and flashes.',
    build: () => { const s = table(); P(s, 'p0').hand = ['fastestManAlive#51', 'punch#50', 'kick#50']; return s },
    steps: [play('p0', 'fastestManAlive#51', 400)],
  },
  {
    id: 'freeze', title: '18 · Captain Cold freezes the heroes', me: 'p0',
    note: 'Jo ends her turn with Captain Cold waiting: the reveal, then the frost strip prints in, FROZEN!, every token shivers.',
    build: () => { const s = table('p3'); s.svFaceUp = false; s.superVillains = ['captainCold#0', 'joker#0']; return s },
    steps: [end('p3', 500)],
  },
  {
    id: 'thaw', title: '19 · Defeat Captain Cold: the thaw', me: 'p0', view: 'rack',
    note: 'Every hero frozen; buy Captain Cold: DEFEATED!, then a sheen crosses every token and the heroes come back.',
    build: () => { const s = power(table(), 9); s.superVillains = ['captainCold#0', 'joker#0']; for (const [id] of SEATS) P(s, id).heroDown = true; return s },
    steps: [{ wait: 500, run: s => buyCard(s, 'p0', { from: 'superVillain' }) }],
  },
  {
    id: 'the-end', title: '20 · The end', me: 'p0', view: 'rack',
    note: 'The last Super-Villain: buy it, end your turn. The final count: the screen goes dark, each kind of card is counted into each row, the rows change places as the lead changes, the Super-Villains last; AND THE WINNER IS…, the trembling, then the winner. A tap skips it. Then THE END. You own a Utility Belt with four other Equipment (a gold +5 UTILITY BELT chip as Equipment is counted) and Bizarro with three Weaknesses (+6 BIZARRO, +2 for each Weakness, in the Weaknesses).',
    build: () => {
      const s = power(table(), 12); s.superVillains = ['blackManta#0']
      P(s, 'p0').discard.push('utilityBelt#51', 'lassoOfTruth#51', 'nthMetal#51', 'powerRing#51', 'aquamansTrident#51', 'bizarro#51', 'weakness#51', 'weakness#52', 'weakness#53')
      return s
    },
    steps: [{ wait: 500, run: s => buyCard(s, 'p0', { from: 'superVillain' }) }, end('p0', 2800)],
  },
  {
    id: 'play-all', title: '21 · Play several', me: 'p0',
    note: 'Tap PLAY SEVERAL (beside RACK), then tap your cards in the order you want them: each takes the next gold number, and tapping a numbered card takes it out (the numbers after it close up). CONFIRM · N plays them in that order, close behind each other, each +N POWER reaching the count as it lands. If you picked The Penguin it stops for his question and goes on after your answer. The button says STOP while it runs.',
    build: () => { const s = table(); P(s, 'p0').hand = ['punch#50', 'kick#50', 'kidFlash#51', 'penguin#51', 'vulnerability#50', 'watchtower#51']; P(s, 'p0').deck = ['punch#52', 'superStrength#51', ...P(s, 'p0').deck]; return s },
    steps: [],
  },
  {
    id: 'attack-play-on', title: '22 · Attacking, and playing on', me: 'p0',
    note: 'You play Bane and carry on: the Punch and the buy land while Sam, Priya and Jo are still answering. On the rack END TURN says who it waits for, and comes back once they\'ve answered. Untick Others answer to keep them deciding. Watch as Sam to see their side.',
    build: () => { const s = power(table(), 3); P(s, 'p0').hand = ['bane#51', 'punch#50']; for (const id of ['p1', 'p2', 'p3']) P(s, id).hand = ['lassoOfTruth#5' + id[1], 'punch#6' + id[1], 'kick#6' + id[1]]; return s },
    steps: [play('p0', 'bane#51', 400), play('p0', 'punch#50', 500), { wait: 500, run: s => buyCard(s, 'p0', { from: 'kick' }) }],
  },
  {
    id: 'attack-no-defense', title: '23 · No Defense: you hear it at once', me: 'p0',
    note: 'Sam plays Bane. You have no Defense and Priya does, and she\'s still deciding: INCOMING! comes to you straight away anyway, with her in the line under it. Everyone hit then picks their card at the same moment.',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['bane#51']; P(s, 'p0').hand = ['punch#50', 'kick#50', 'vulnerability#50']; P(s, 'p2').hand = ['lassoOfTruth#52', 'punch#52']; return s },
    steps: [play('p1', 'bane#51', 500)],
  },
  {
    id: 'happened', title: '24 · What it did to you', me: 'p0',
    note: 'Sam plays Poison Ivy and it costs you: after INCOMING! and the card turned over, the news sheet hangs under the seats: YOU WERE HIT! with Poison Ivy in the red header, WHAT HAPPENED TO YOU with a result tag (▲ GAINED, a Weakness), the counts, OK · GOT IT.',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['poisonIvy#51']; P(s, 'p0').hand = ['punch#50', 'kick#50']; P(s, 'p0').deck = ['superStrength#51', ...P(s, 'p0').deck]; P(s, 'p2').hand = ['punch#52']; P(s, 'p3').hand = ['punch#53']; return s },
    steps: [play('p1', 'poisonIvy#51', 500)],
  },
  {
    id: 'untouched', title: '24b · It didn’t affect you', me: 'p0',
    note: 'Sam plays Bane, but your hand is empty, so there is nothing for you to discard. After INCOMING! and TAKE IT: NOT A SCRATCH!, Bane stamped ✓ AVOIDED, one WHY line. Tap OK.',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['bane#51']; P(s, 'p0').hand = []; P(s, 'p2').hand = ['punch#52']; P(s, 'p3').hand = ['punch#53']; return s },
    steps: [play('p1', 'bane#51', 500)],
  },
  {
    id: 'recap', title: '25 · What they bought', me: 'p0',
    note: 'Sam buys two cards and ends the turn. It\'s your turn and everything of theirs has gone from the table, so SAM’S LAST TURN flies up from the bar: Robin and Kick ▲ BOUGHT, 10 POWER, the gold line draining. It drops by itself after 7 s; tap above it to close it sooner. LOG beside the seats has it after.',
    build: () => { const s = power(table('p1'), 10); P(s, 'p1').hand = ['punch#51']; return s },
    steps: [{ wait: 500, run: s => buyCard(s, 'p1', { from: 'lineUp', inst: 'robin#50' }) }, { wait: 700, run: s => buyCard(s, 'p1', { from: 'kick' }) }, { wait: 900, run: s => endTurn(s, 'p1') }],
  },
  {
    id: 'recap-full', title: '25d · Their last turn, in full', me: 'p0',
    note: 'Sam’s turn (Poison Ivy gave Priya and Jo a Weakness each; Robin and Kick bought; Black Manta defeated; 11 Power) is written into the log and the turn passes to Priya, without the takeovers on the way. SAM’S LAST TURN flies up from the bar: four cards with their tags (▼ GAVE 2 on the Weakness), 11 POWER, the sentence; the gold line drains over 7 s. Tap a card to read it (the clock waits), above the sheet to close it.',
    build: () => table('p1'),
    steps: [{ wait: 600, run: st => {
      const s = structuredClone(st)
      const add = (e: Omit<DcState['log'][number], 'n'>) => { s.logCount += 1; s.log.push({ n: s.logCount, ...e }) }
      add({ kind: 'play', by: 'p1', card: 'poisonIvy#51', power: 1 })
      add({ kind: 'gain', by: 'p2', card: 'weakness#5', from: 'weakness' })
      add({ kind: 'gain', by: 'p3', card: 'weakness#6', from: 'weakness' })
      add({ kind: 'buy', by: 'p1', card: 'robin#50', from: 'lineUp', slot: 2 })
      add({ kind: 'buy', by: 'p1', card: 'kick#15', from: 'kick' })
      add({ kind: 'buy', by: 'p1', card: 'blackManta#0', from: 'superVillain' })
      add({ kind: 'defeat', by: 'p1', card: 'blackManta#0' })
      add({ kind: 'cleanup', by: 'p1', power: 11 })
      add({ kind: 'turn', by: 'p2' })
      s.turn = { ...(s.turn as NonNullable<DcState['turn']>), pid: 'p2', power: 0 }
      return s
    } }],
  },
  {
    id: 'log-sheet', title: '25e · The log', me: 'p0',
    note: 'Three turns are written into the log (yours: Green Arrow bought; Sam’s: Bane, which made you discard Kick, Poison Ivy’s Weakness to Jo, Robin and Kick bought, Black Manta defeated; Priya’s, going on). Tap LOG beside the seats: THE LOG hangs from under the seats, each turn a heading (disc, TURN N, its Power; Priya’s gold, NOW), a small news line per thing with its tag. Tap a line to read its card; BACK TO THE TABLE closes it.',
    build: () => table('p2'),
    steps: [{ wait: 400, run: st => {
      const s = structuredClone(st)
      s.log = []; s.logCount = 0
      const add = (e: Omit<DcState['log'][number], 'n'>) => { s.logCount += 1; s.log.push({ n: s.logCount, ...e }) }
      add({ kind: 'turn', by: 'p0', count: 6 })
      add({ kind: 'buy', by: 'p0', card: 'greenArrow#50', from: 'lineUp', slot: 1 })
      add({ kind: 'cleanup', by: 'p0', power: 6 })
      add({ kind: 'turn', by: 'p1', count: 7 })
      add({ kind: 'play', by: 'p1', card: 'bane#51', power: 2 })
      add({ kind: 'attack', by: 'p1', card: 'bane' })
      add({ kind: 'discard', by: 'p0', card: 'kick#50', from: 'hand' })
      add({ kind: 'play', by: 'p1', card: 'poisonIvy#51', power: 1 })
      add({ kind: 'attack', by: 'p1', card: 'poisonIvy' })
      add({ kind: 'gain', by: 'p3', card: 'weakness#6', from: 'weakness' })
      add({ kind: 'buy', by: 'p1', card: 'robin#50', from: 'lineUp', slot: 2 })
      add({ kind: 'buy', by: 'p1', card: 'kick#15', from: 'kick' })
      add({ kind: 'defeat', by: 'p1', card: 'blackManta#0' })
      add({ kind: 'cleanup', by: 'p1', power: 11 })
      add({ kind: 'turn', by: 'p2', count: 8 })
      add({ kind: 'play', by: 'p2', card: 'punch#52', power: 1 })
      add({ kind: 'play', by: 'p2', card: 'kick#52', power: 2 })
      s.turnCount = 8
      s.turn = { ...(s.turn as NonNullable<DcState['turn']>), pid: 'p2', power: 3, spent: 0 }
      return s
    } }],
  },
  {
    id: 'gain-watched', title: '25c · Sam gains from the Line-Up', me: 'p0',
    note: 'Sam plays Dark Knight, which gains every Equipment in the Line-Up: Utility Belt and the Batmobile fly from their rows to his seat as cards, upright, not as the rows squeezed sideways.',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['darkKnight#51']; s.lineUp[1] = 'batmobile#51'; return s },
    steps: [play('p1', 'darkKnight#51', 600)],
  },
  {
    id: 'skipped', title: '25b · Sam skipped', me: 'p0',
    note: 'Sam plays a card, then he is voted out and your phone (the host’s) passes his turn: it ends with nothing more played. Open LOG: the line says you skipped his turn, so a turn that passed by itself can be told from one skipped.',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['punch#51', 'kick#51']; return s },
    steps: [play('p1', 'punch#51', 500), { wait: 900, run: s => passAway(s, 'p1', 'p0') }],
  },
  {
    id: 'ribbon', title: '26 · The ribbon and the log', me: 'p0',
    note: 'Sam plays three cards and buys one. The band across the screen is now the ribbon: the cards, the latest in gold with what it did, what they bought, their Power. Tap it: the cards in full, and WHAT THEY DID for the log. LOG beside the seats opens the log from any screen.',
    build: () => { const s = power(table('p1'), 3); P(s, 'p1').hand = ['punch#51', 'kick#51', 'kidFlash#51']; return s },
    steps: [play('p1', 'punch#51', 500), play('p1', 'kick#51', 800), play('p1', 'kidFlash#51', 800), { wait: 800, run: s => buyCard(s, 'p1', { from: 'kick' }) }],
  },
  {
    id: 'five-seats', title: '27 · Five at the table', me: 'p0',
    note: 'The seats\' row with five players: everyone on it, and LOG still on the screen, on your turn and on someone else\'s (Watch as Sam, or Run).',
    build: () => { const s = table(); s.players.p4 = { ...buildDcPlayer('p4', 'Deepika', false, 4), hero: 'superman', hand: ['punch#54', 'kick#54'] }; s.seatOrder.push('p4'); return s },
    steps: [{ wait: 600, run: s => endTurn(s, 'p0') }],
  },
  // ── Table talk (final_A/dc-chat): emotes from the other seats, bubbles, the badge; your own by holding YOU ──
  {
    id: 'talk-emote', title: '28 · Sam laughs', me: 'p0',
    note: 'Sam (Batman) sends Laugh: the emote grows out of his disc on the strip, hangs under it with a tail back to it and SAM under it, and goes back in after about 2 s. His disc has a yellow ring meanwhile. Hold YOU for your own: a ring fills, then the picker rises.',
    build: () => table(),
    steps: [say('p1', 'laugh')],
  },
  {
    id: 'talk-bubble', title: '28b · A bubble, and a long message', me: 'p0',
    note: 'Priya sends “Don’t buy that!”: a bubble from her disc for 3 s, and LOG gets a red 1 that pops. Then Jo sends a long message: no bubble, the badge goes to 2. Tap LOG: it opens on CHAT, with both.',
    build: () => table(),
    steps: [say('p2', { text: 'Don’t buy that!' }), say('p3', { text: 'Sam you’ve had the Watchtower for three turns, let somebody else have a go' }, 2400)],
  },
  {
    id: 'talk-mine', title: '28e · Your message, on your phone', me: 'p0',
    note: 'You send “Robin is mine” (as if typed in CHAT): on your turn it pops from your hero’s disc at the right of the strip, beside LOG, not from YOU. Then Sam answers “Not today” from his disc.',
    build: () => table(),
    steps: [say('p0', { text: 'Robin is mine' }), say('p1', { text: 'Not today' }, 1600)],
  },
  {
    id: 'talk-mine-theirs', title: '28f · Your message, on Sam’s phone', me: 'p1',
    note: 'The same two messages as Sam’s phone sees them: yours pops from your disc on his strip (Cyborg, the gold pill whose turn it is), his own from YOU at the left, and his LOG counts yours.',
    build: () => table(),
    steps: [say('p0', { text: 'Robin is mine' }), say('p1', { text: 'Not today' }, 1600)],
  },
  {
    id: 'talk-taunts', title: '28g · Taunts and memes', me: 'p0',
    note: 'Sam sends LET HIM COOK, Priya RATIO, Jo POPCORN, 300 apart: rectangular tiles out of their seats, each that player’s hero. Hold YOU: the tray has REACT | TAUNT | MEME tabs, 8 in each.',
    build: () => table(),
    steps: [say('p1', 'cook'), say('p2', 'ratio', 300), say('p3', 'popcorn', 300)],
  },
  {
    id: 'talk-several', title: '28c · Several at once, five seats', me: 'p0',
    note: 'Watching Sam: Sam, Priya and Jo send emotes 300 apart and Deepika a bubble. From three at once they’re 80% the size; Priya’s slides along the first row, Jo’s drops to the second, and Deepika’s bubble steps under them.',
    build: () => fiveSeats(table('p1')),
    steps: [say('p1', 'laugh'), say('p2', 'angry', 300), say('p3', 'wow', 300), say('p4', { text: 'Good game' }, 300)],
  },
  {
    id: 'talk-attack', title: '28d · Over an attack', me: 'p0',
    note: 'Sam plays Bane on you, then taunts, and Priya says “Ouch.”: both play over the attack, from where the seats are, clear of its buttons.',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['bane#51']; P(s, 'p0').hand = ['punch#50', 'kick#50', 'lassoOfTruth#51', 'vulnerability#50']; return s },
    steps: [play('p1', 'bane#51', 500), say('p1', 'taunt', 1400), say('p2', { text: 'Ouch.' }, 400)],
  },

  // ── Blackest Night (docs/games/dc-blackest-night.md): the hand's pile rail ──
  {
    id: 'bn-hand', title: '47 · Your hand: the pile rail', me: 'p0',
    note: 'Frame 3a: the discard gauge (6 of 7, 1 MORE FOR THRESHOLD, RISE 2) and CRYPT 3 under the table; every seat\'s Crypt count. Tap the gauge: the pile opens, Rise cards first (3b); RISE on Jade, pick Black Mask to pay (3c, its gold strip), PAY.',
    build: () => {
      const s = bnTable()
      P(s, 'p0').hand = ['bnBlackMask#50', 'bnLifeDrain#50', 'bnSoulSight#50', 'bnHawk#50', 'punch#50']
      P(s, 'p0').discard = ['punch#60', 'vulnerability#60', 'bnResurrectionMan#60', 'bnBlackPowerBattery#60', 'bnJade#60', 'bnVandalSavage#60']
      P(s, 'p0').crypt = ['punch#61', 'vulnerability#61', 'bnGentlemanGhost#61']
      P(s, 'p1').crypt = ['punch#62', 'punch#63', 'punch#64']
      P(s, 'p2').crypt = ['punch#65']
      return s
    },
    steps: [],
  },
  {
    id: 'bn-hand-on', title: '48 · Your hand: Threshold on (Star Sapphire)', me: 'p0',
    note: 'Frame 3d: 8 in the pile, the gauge gold with THRESHOLD ON and +1 past the line; the Threshold tags in your hand gold with a tick.',
    build: () => {
      const s = bnTable()
      P(s, 'p0').hero = 'bnStarSapphire'
      P(s, 'p0').hand = ['bnLifeDrain#50', 'bnSpectre#50', 'bnArsenal#50', 'bnSpectralChill#50', 'punch#50']
      P(s, 'p0').discard = ['punch#60', 'punch#61', 'vulnerability#60', 'bnJade#60', 'bnVandalSavage#60', 'bnGentlemanGhost#60', 'punch#62', 'kick#60']
      P(s, 'p0').crypt = ['punch#63', 'punch#64', 'punch#65', 'punch#66']
      return s
    },
    steps: [],
  },
  {
    id: 'bn-hand-666', title: '49 · Your hand: Sector 666', me: 'p0',
    note: 'Frame 3e: Sector 666 in front of you moves the line to 5: five pips, the line labelled 5, the tags read THRESHOLD 5.',
    build: () => {
      const s = bnTable()
      P(s, 'p0').locations = ['bnSector666#50']
      P(s, 'p0').hand = ['bnLifeDrain#50', 'bnBlueLanternRing#50', 'bnSaintWalker#50', 'punch#50', 'punch#51']
      P(s, 'p0').discard = ['punch#60', 'punch#61', 'vulnerability#60', 'bnJade#60']
      return s
    },
    steps: [],
  },
  {
    id: 'bn-surveil-screen', title: '50 · Surveil 3 (Ganthet)', me: 'p0',
    note: 'Frame 4a: Run, and Ganthet deals the top three out, numbered. Tap one to drop it into the tray (the payoff counts up, +1 each); tap it in the tray to put it back; ◀ ▶ swap the order; DONE.',
    build: () => {
      const s = bnTable()
      P(s, 'p0').hand = ['bnGanthet#50', 'punch#50']
      P(s, 'p0').deck = ['bnSpectre#60', 'bnLifeDrain#60', 'vulnerability#60', 'punch#60', 'punch#61']
      P(s, 'p0').discard = ['punch#70', 'punch#71', 'punch#72', 'vulnerability#70', 'kick#70', 'punch#73']
      return s
    },
    steps: [play('p0', 'bnGanthet#50', 300)],
  },
  {
    id: 'bn-crypts-book', title: '51 · Book of the Black: play from any Crypt', me: 'p0',
    note: 'Frame 5a: Run. The yard of headstones, yours first; Locations say LOCATION across them; Jo\'s is empty. Tap Superboy in Sam\'s Crypt: it lifts on a violet beam. PLAY.',
    build: () => cryptTable('bnBookOfTheBlack#50'), steps: [play('p0', 'bnBookOfTheBlack#50', 300)],
  },
  {
    id: 'bn-crypts-kid', title: '52 · Kid Eternity: Heroes only', me: 'p0',
    note: 'Frame 5b: everything but a Hero says NOT A HERO; the bar waits, dashed, until you pick one.',
    build: () => cryptTable('bnKidEternity#50'), steps: [play('p0', 'bnKidEternity#50', 300)],
  },
  {
    id: 'bn-crypts-long', title: '65 · Nekron: four long Crypts on one screen', me: 'p0',
    note: 'Fix #277: every Crypt fits on one screen with no scrolling, sideways or down, however long (yours 9 cards, Sam 7, Jo 5, Kit 3); the cards shrink to fit. Only below 60 px wide would the yard scroll, down only, each Crypt whole.',
    build: () => {
      const s = cryptTable('bnNekron#50')
      const ids = ['bnGentlemanGhost', 'bnBlFirestorm', 'bnJade', 'bnBlackMask', 'bnSuperboy', 'bnVandalSavage', 'bnLifeDrain', 'bnSoulSight', 'bnHawk']
      P(s, 'p0').crypt = ids.map(id => id + '#60')
      P(s, 'p1').crypt = ids.slice(0, 7).map(id => id + '#61')
      P(s, 'p2').crypt = ids.slice(2, 7).map(id => id + '#62')
      P(s, 'p3').crypt = ids.slice(4, 7).map(id => id + '#63')
      return s
    },
    steps: [play('p0', 'bnNekron#50', 300)],
  },
  {
    id: 'bn-end', title: '53 · The end: the Crypt in the VP', me: 'p0',
    note: 'Frame 9: a CRYPT column (ink, +N) beside DECK; VP is deck + Crypt, then Weaknesses; the footnote says a destroyed Weakness went back to its stack.',
    build: () => {
      const s = bnTable()
      P(s, 'p0').crypt = ['bnSpectre#60', 'bnLyssaDrak#60', 'bnLifeDrain#60']
      P(s, 'p1').crypt = ['bnScytheOfNekron#61', 'bnNecromancy#61', 'bnJade#61', 'bnSuperboy#61', 'superStrength#61']
      P(s, 'p2').crypt = ['bnGentlemanGhost#62']
      P(s, 'p2').discard.push('weakness#62')
      P(s, 'p1').discard.push('bnBlackHand#0')
      s.superVillains = s.superVillains.filter(c => c !== 'bnBlackHand#0')
      s.phase = 'ended'
      delete s.turn
      s.scores = scoresOf(s)
      const best = Math.max(...s.scores.map(x => x.vp))
      s.winners = s.scores.filter(x => x.vp === best).map(x => x.pid)
      return s
    },
    steps: [],
  },
  {
    id: 'bn-rose', title: '54 · A Black Lantern flip on someone else\'s turn', me: 'p0',
    note: 'Frame 6b: Run. Sam\'s Black Power Battery destroys his Hawk: a lantern band drops under the strip, SAM\'S HAWK ROSE, and slides back up.',
    build: () => { const s = bnTable('p1'); P(s, 'p1').hand = ['bnBlackPowerBattery#51', 'bnHawk#51', 'punch#51']; return s },
    // one step: between steps the lab answers for the other seats, and Sam's answer is the point
    steps: [{ wait: 600, run: s => { const a = playCard(s, 'p1', 'bnBlackPowerBattery#51'); return a && answerDc(a, 'p1', { cards: ['bnHawk#51'] }) } }],
  },
  // ── Blackest Night (docs/games/dc-blackest-night.md): the lobby, the draft, and the keywords ──
  {
    id: 'bn-lobby', title: '44 · Lobby: the base game with Blackest Night', me: 'p0', listing: 'on',
    note: 'Frame 1a: BASE GAME chosen, Blackest Night added (tap it to take it out, tap again to add), HERO DRAFT and OPEN ROOM on, LISTED in the code box, Kit came via Open rooms.',
    build: () => lobbyOf({ bn: true }), steps: [],
  },
  {
    id: 'bn-lobby-jld', title: '45 · Lobby: Justice League Dark', me: 'p0',
    note: 'Frame 1b, without HERO DRAFT (the user\'s call): the night lobby, LENGTH in place of the shelf, a dashed line about expansions, OPEN ROOM off.',
    build: () => lobbyOf({ jld: true }), steps: [],
  },
  {
    id: 'bn-lobby-guest', title: '46 · Lobby: a guest', me: 'p1', listing: 'on',
    note: 'Frame 1c: read-only. No + to tap, the switches faded, “The host adds sets”, the bar waits for the host.',
    build: () => lobbyOf({ bn: true }), steps: [],
  },
  {
    id: 'bn-draft', title: '40 · Blackest Night: the hero draft', me: 'p0',
    note: 'Players + 1 heroes deal onto the rack (one goes back in the box); the pick order across the top says where each will play (the first to pick plays last). The others pick for themselves; on your pick, tap a hero to read it, then PICK. Then HEROES DRAFTED!',
    build: () => {
      const lobby = buildInitialDcState('LAB', 'p0', 'You')
      for (const [id, name] of SEATS.slice(1)) {
        lobby.players[id] = buildDcPlayer(id, name, false, lobby.seatOrder.length)
        lobby.seatOrder.push(id)
      }
      return startDc(setDcBaseOptions(lobby, { bn: true }) as DcState, 4242) as DcState
    },
    steps: [],
  },
  {
    id: 'bn-rise', title: '41 · Rise, and a Black Lantern back (Hawkman)', me: 'p0',
    note: 'Martian Manhunter is in your discard pile. RISE on his chip: discard the Punch, he\'s played from the pile (+2 and a card, Hawkman +1 and a card), then destroyed: a fallen hero, he flips and comes back to your hand as Black Lantern Martian Manhunter.',
    build: () => { const s = bnTable(); P(s, 'p0').hero = 'bnHawkman'; P(s, 'p0').hand = ['punch#50', 'kick#50']; P(s, 'p0').discard = ['bnMartianManhunter#50']; return s },
    steps: [{ wait: 1200, run: s => activateDcAbility(s, 'p0', 'rise:bnMartianManhunter#50') }, answer('p0', ['punch#50'])],
  },
  {
    id: 'bn-surveil', title: '42 · Surveil, then Threshold', me: 'p0',
    note: 'Ganthet surveils 3: put all three into the pile (+3), which takes it to 8. Then Lyssa Drak is past the Threshold line: +3 and two cards.',
    build: () => {
      const s = bnTable()
      P(s, 'p0').hand = ['bnGanthet#50', 'bnLyssaDrak#50']
      P(s, 'p0').deck = ['vulnerability#60', 'vulnerability#61', 'punch#60', 'kick#60', 'punch#61', 'punch#62']
      P(s, 'p0').discard = ['punch#70', 'punch#71', 'punch#72', 'vulnerability#70', 'punch#73']
      return s
    },
    steps: [play('p0', 'bnGanthet#50', 400), answer('p0', ['vulnerability#60', 'vulnerability#61', 'punch#60']), play('p0', 'bnLyssaDrak#50', 1400)],
  },
  {
    id: 'bn-crypt', title: '43 · The Crypt (The Black Racer)', me: 'p0',
    note: 'Black Power Battery destroys Super Strength from your hand: it goes to your Crypt and keeps its VP, and The Black Racer is +1 and draws a card. Then Hawk destroys Dove, who flips to his Black Lantern side: The Black Racer +1 more (#276).',
    build: () => { const s = bnTable(); P(s, 'p0').hero = 'bnBlackRacer'; P(s, 'p0').hand = ['bnBlackPowerBattery#50', 'superStrength#50', 'bnHawk#50', 'bnDove#50', 'punch#50']; return s },
    steps: [play('p0', 'bnBlackPowerBattery#50', 400), answer('p0', ['superStrength#50']), play('p0', 'bnHawk#50', 1400), answer('p0', ['bnDove#50'])],
  },
  {
    id: 'bn-revised', title: '55 · The base set, revised (Heroes lane)', me: 'p0',
    note: 'Blackest Night revises half the base set (#270): the violet corner on each revised card, REVISED on a card read in full with REVISED | PRINTED under it. The Watchtower is out: two Catwomen (+2, then +3), the first draws; J\'onn J\'onnz is the third Hero (+1, The Watchtower +2) and, after two other Heroes, plays Ra\'s al Ghul (+3). Doomsday waits in the pile with RISE.',
    build: () => {
      const s = bnTable()
      P(s, 'p0').hero = 'aquaman'
      P(s, 'p0').hand = ['catwoman#50', 'catwoman#51', 'jonnJonnz#50', 'superStrength#50', 'lassoOfTruth#50']
      P(s, 'p0').locations = ['watchtower#50']
      P(s, 'p0').discard = ['doomsday#50', 'punch#60']
      return s
    },
    steps: [play('p0', 'catwoman#50', 600), play('p0', 'catwoman#51'), play('p0', 'jonnJonnz#50', 1200)],
  },
  {
    id: 'bn-bane', title: '56 · Bane, revised: a random discard', me: 'p1',
    note: 'Blackest Night\'s rule for discards (#270): Bane is +2 and each foe discards a random card. On Sam\'s phone: the attack comes, TAKE IT, and a random card goes to the pile, with nothing to choose (Black Mask, if it\'s the one, gives nothing: it\'s not Sam\'s turn).',
    build: () => {
      const s = bnTable()
      P(s, 'p0').hand = ['bane#50']
      P(s, 'p1').hand = ['bnBlackMask#51', 'kick#51', 'punch#51', 'vulnerability#51']
      return s
    },
    steps: [play('p0', 'bane#50', 600)],
  },
  {
    id: 'bn-nightwing', title: '57 · Nightwing: +1 for each Hero', me: 'p0',
    note: 'A hero for the base set revised (#272), drafted only then: Nightwing is Batman for Heroes. Catwoman +2 and Nightwing +1; the second Catwoman +3 and +1; Kid Flash draws, and +1; the Punch 1 and nothing more. 9 Power.',
    build: () => {
      const s = bnTable()
      P(s, 'p0').hero = 'bnNightwing'
      P(s, 'p0').hand = ['catwoman#50', 'catwoman#51', 'kidFlash#50', 'punch#50']
      return s
    },
    steps: [play('p0', 'catwoman#50', 600), play('p0', 'catwoman#51'), play('p0', 'kidFlash#50'), play('p0', 'punch#50')],
  },
  {
    id: 'bn-black-canary', title: '58 · Black Canary: +2 an Attack', me: 'p0',
    note: 'A hero for the base set revised (#272), drafted only then. Scarecrow +2 and Black Canary +2, and her first Attack this turn draws a card; Harley Quinn +1, +2 after another Villain, and +2 more from Black Canary (no second card). Each foe gains a Weakness.',
    build: () => {
      const s = bnTable()
      P(s, 'p0').hero = 'bnBlackCanary'
      P(s, 'p0').hand = ['scarecrow#50', 'harleyQuinn#50', 'punch#50']
      P(s, 'p0').deck = ['kick#60', ...P(s, 'p0').deck]
      return s
    },
    steps: [play('p0', 'scarecrow#50', 600), play('p0', 'harleyQuinn#50', 1400)],
  },
  {
    id: 'bn-draft-speed', title: '59 · The draft: The Flash and Green Lantern, revised', me: 'p0',
    note: 'The base set revised (#273): The Flash and Green Lantern on the rack with Nightwing, Black Canary and Star Sapphire. Your pick first (you\'ll play last): tap each hero to read the ability, then PICK. The others pick for themselves.',
    build: () => {
      const lobby = buildInitialDcState('LAB', 'p0', 'You')
      for (const [id, name] of SEATS.slice(1)) {
        lobby.players[id] = buildDcPlayer(id, name, false, lobby.seatOrder.length)
        lobby.seatOrder.push(id)
      }
      const s = startDc(setDcBaseOptions(lobby, { bn: true }) as DcState, 4242) as DcState
      return draftWith(s, [...s.seatOrder], ['flash', 'greenLantern', 'bnNightwing', 'bnBlackCanary', 'bnStarSapphire'])
    },
    steps: [],
  },
  {
    id: 'bn-flash', title: '60 · The Flash, revised: +1 for each card that draws', me: 'p0',
    note: 'The speed lane (#273). Punch 1. Kid Flash draws, The Flash draws one more (his first each turn) and +1. Super Speed draws, +1, and The Flash\'s +1. The second Kid Flash draws, +1 after two other cards, and The Flash\'s +1. 6 Power.',
    build: () => {
      const s = bnTable()
      P(s, 'p0').hero = 'flash'
      P(s, 'p0').hand = ['punch#50', 'kidFlash#50', 'superSpeed#50', 'kidFlash#51']
      return s
    },
    steps: [play('p0', 'punch#50', 600), play('p0', 'kidFlash#50'), play('p0', 'superSpeed#50'), play('p0', 'kidFlash#51')],
  },
  {
    id: 'bn-green-lantern', title: '61 · Green Lantern, revised: +1 past the third', me: 'p0',
    note: 'The speed lane (#273). Kid Flash draws; a Kick +2; Super Speed draws and +1, the third name: Green Lantern\'s +3; Catwoman +3 (after a Hero), the fourth name: +1 more. 10 Power.',
    build: () => {
      const s = bnTable()
      P(s, 'p0').hero = 'greenLantern'
      P(s, 'p0').hand = ['kidFlash#50', 'kick#50', 'superSpeed#50', 'catwoman#50']
      return s
    },
    steps: [play('p0', 'kidFlash#50', 600), play('p0', 'kick#50'), play('p0', 'superSpeed#50'), play('p0', 'catwoman#50')],
  },
  {
    id: 'bn-rise-276', title: '63 · Rise, Haunt, Resurrection (Hawkman)', me: 'p0',
    note: 'Gentleman Ghost rises with no discard (+2, Hawkman +1 and a card) and goes to your Crypt, where he haunts you (#279). Vandal Savage rises for the Punch (+2, Hawkman +1, and the Ghost\'s Haunt +1). Resurrection +2 plays the Black Lantern Ring from your Crypt (+1); it stays there. 10 Power.',
    build: () => {
      const s = bnTable()
      P(s, 'p0').hero = 'bnHawkman'
      P(s, 'p0').hand = ['punch#50', 'bnResurrection#50']
      P(s, 'p0').discard = ['bnGentlemanGhost#50', 'bnVandalSavage#50']
      P(s, 'p0').crypt = ['bnBlackLanternRing#50']
      return s
    },
    steps: [
      { wait: 1200, run: s => activateDcAbility(s, 'p0', 'rise:bnGentlemanGhost#50') },
      { wait: 2200, run: s => activateDcAbility(s, 'p0', 'rise:bnVandalSavage#50') }, answer('p0', ['punch#50']),
      play('p0', 'bnResurrection#50', 1400), answer('p0', ['bnBlackLanternRing#50']),
    ],
  },
  {
    id: 'bn-cyborg', title: '64 · Cyborg, revised: the card needs both lanes', me: 'p0',
    note: 'Patch #276. The Cape and Cowl +2 and no card yet: Cyborg draws only once a Super Power and an Equipment are both played. The Kick +2, Cyborg +1, and now the card.',
    build: () => {
      const s = bnTable()
      P(s, 'p0').hero = 'cyborg'
      P(s, 'p0').hand = ['capeAndCowl#50', 'kick#50']
      return s
    },
    steps: [play('p0', 'capeAndCowl#50', 600), play('p0', 'kick#50', 1400)],
  },
  {
    id: 'bn-madness-choice', title: '66b · A choice with Madness cards in it (Round B 14b)', me: 'p0',
    note: 'The Penguin asks you to discard two: the key line says the red mark does something when discarded. Tap Black Mask: it lands in the zone and the zone says MADNESS · +3 POWER.',
    build: () => { const s = bnTable(); P(s, 'p0').hero = 'bnPsychoPirate'; P(s, 'p0').hand = ['penguin#51', 'bnBlackMask#50', 'bnSpectralChill#50', 'punch#50', 'kick#50']; return s },
    steps: [play('p0', 'penguin#51', 400)],
  },
  {
    id: 'bn-madness', title: '66 · Madness and an Ongoing outlet (Psycho-Pirate)', me: 'p0',
    note: '#279. Victor Zsasz stays in front of you; his button beside your Locations discards a card for +1. Discard Black Mask: its Madness +3, Psycho-Pirate +1. Discard Spectral Chill: its Madness draws two, Psycho-Pirate +1. 7 Power.',
    build: () => {
      const s = bnTable()
      P(s, 'p0').hero = 'bnPsychoPirate'
      P(s, 'p0').hand = ['bnZsasz#50', 'bnBlackMask#50', 'bnSpectralChill#50', 'punch#50']
      return s
    },
    steps: [
      play('p0', 'bnZsasz#50', 600),
      { wait: 1400, run: s => activateDcAbility(s, 'p0', 'use:bnZsasz#50') }, answer('p0', ['bnBlackMask#50']),
      { wait: 1600, run: s => activateDcAbility(s, 'p0', 'use:bnZsasz#50') }, answer('p0', ['bnSpectralChill#50']),
    ],
  },
  {
    id: 'bn-haunt', title: '67 · Haunts from the Crypt, Surveil into Madness (Tomar-Re, The Creeper)', me: 'p0',
    note: '#279. Jade and Vandal Savage are in your Crypt; Tomar-Re and Coast City in front of you. Soul Sight surveils 3 (Jade\'s Haunt adds 1): bin Mad Hatter. Tomar-Re counts it as discarded from your hand (The Creeper +1 and a card), its Madness plays your next card, and Coast City draws. Then Black Mask: Vandal Savage\'s Haunt +1 for your first Villain.',
    build: () => {
      const s = bnTable()
      P(s, 'p0').hero = 'bnCreeper'
      P(s, 'p0').hand = ['bnSoulSight#50', 'bnBlackMask#50']
      P(s, 'p0').crypt = ['bnJade#50', 'bnVandalSavage#50']
      P(s, 'p0').locations = ['bnTomarRe#50', 'bnCoastCity#50']
      P(s, 'p0').deck = ['bnMadHatter#50', 'punch#60', 'kick#60', 'punch#61', 'punch#62', ...P(s, 'p0').deck]
      return s
    },
    steps: [play('p0', 'bnSoulSight#50', 600), answer('p0', ['bnMadHatter#50']), answer('p0', ['punch#60', 'kick#60'], 1600), play('p0', 'bnBlackMask#50', 1600)],
  },
  // ── War of Light (docs/games/dc-war-of-light.md): a set of its own, on the existing screens before design ──
  {
    id: 'wl-lobby', title: '68 · War of Light: the lobby', me: 'p0', listing: 'on',
    note: 'War of Light in the slot Task Force X was kept for. Tap it: Blackest Night goes out (they are one or the other; War of Light is played on its own) and HERO DRAFT comes on.',
    build: () => lobbyOf({ wol: true }), steps: [],
  },
  {
    id: 'wl-draft', title: '69 · War of Light: the hero draft', me: 'p0',
    note: 'Its twelve heroes, two for each main Corps; players + 1 on the rack. The rack\'s set label says WAR OF LIGHT (text only: its mark is for design).',
    build: () => {
      const lobby = buildInitialDcState('LAB', 'p0', 'You')
      for (const [id, name] of SEATS.slice(1)) {
        lobby.players[id] = buildDcPlayer(id, name, false, lobby.seatOrder.length)
        lobby.seatOrder.push(id)
      }
      return startDc(setDcBaseOptions(lobby, { wol: true }) as DcState, 4242) as DcState
    },
    steps: [],
  },
  {
    id: 'wl-keywords', title: '95 · War of Light: keywords you can hear (DEVOUR!, DELIRIUM!, UNDYING!)', me: 'p0',
    note: '#442. Each keyword slams its word over your discard pile with its own sound. Blood Rage devours Arkillo from your discard pile (cost 4, Devour 3: +3): DEVOUR!, a chomp and a gulp. Love’s Embrace with three or more types in your pile and Crypt: DELIRIUM!, a music box out of tune. Scar from the pile: UNDYING!, a theremin.',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hand = ['wlBloodRage#50', 'wlEmbrace#50']
      P(s, 'p0').discard = ['wlArkillo#50', 'punch#71', 'wlKryb#50', 'wlFearGas#50', 'weakness#71', 'wlScar#50']
      return s
    },
    steps: [
      play('p0', 'wlBloodRage#50', 600), answer('p0', ['wlArkillo#50']),
      play('p0', 'wlEmbrace#50', 2200),
      { wait: 2200, run: s => activateDcAbility(s, 'p0', 'undying:wlScar#50') },
    ],
  },
  {
    id: 'wl-pile', title: '70 · War of Light: the pile deck (Madness into Undying)', me: 'p0',
    note: 'Yellow into Black. Book of Parallax stays in front of you: discard Fear Gas to it (+1, Madness +3: 4). Then Scar from your discard pile with Undying (+3: 7): UNDYING!, and it stays on the table with your other played cards. Then Talia: +2, +2 for the card played from the pile: 11. Open the pile: UNDYING · 1, played this turn. (Sinestro, your commander, waits beside you: not called.)',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hero = 'wlhSinestro'
      P(s, 'p0').hand = ['wlBookOfParallax#50', 'wlFearGas#50', 'wlTalia#50']
      P(s, 'p0').discard = ['wlScar#50', 'wlBlackRing#50', 'punch#70']
      return s
    },
    steps: [
      play('p0', 'wlBookOfParallax#50', 600),
      { wait: 1400, run: s => activateDcAbility(s, 'p0', 'use:wlBookOfParallax#50') }, answer('p0', ['wlFearGas#50']),
      { wait: 1800, run: s => activateDcAbility(s, 'p0', 'undying:wlScar#50') },
      play('p0', 'wlTalia#50', 2000),
    ],
  },
  {
    id: 'wl-crypt', title: '71 · War of Light: the Crypt deck (Devour into Resurrect), and an Attack on an Ongoing card', me: 'p0',
    note: 'Red into White (#310). Blood Rage: Devour 3. It eats Bleez from your hand (cost 4): +1, and +3 for a card costing 3 or more (4); Bleez goes to your Crypt. White Light: Resurrect 3 opens the Crypts: Jason Todd can come back to your hand, Bleez costs too much. Your three Punches lie as one stack marked ×3, Sam\'s two Vulnerabilities as ×2; READ a card and Back, and the yard stays as it was (no deal again). Then Relic: +3 (7), and it asks: you may discard Sam\'s Qward (the only card in play; since #454 it goes to Sam\'s discard pile, not the Crypt). (Kyle Rayner, your commander, waits beside you: not called.)',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hero = 'wlhKyle'
      P(s, 'p0').hand = ['wlBloodRage#50', 'wlBleez#50', 'wlWhiteLight#50', 'wlSvRelic#50']
      // three Punches lie as one stack marked ×3, Sam's two Vulnerabilities as ×2 (2026-12-08)
      P(s, 'p0').crypt = ['wlJasonTodd#50', 'punch#52', 'punch#53', 'punch#54']
      P(s, 'p1').crypt = ['vulnerability#55', 'vulnerability#56']
      P(s, 'p1').locations = ['wlQward#51']
      return s
    },
    steps: [
      play('p0', 'wlBloodRage#50', 600), answer('p0', ['wlBleez#50']),
      play('p0', 'wlWhiteLight#50', 1800), answer('p0', ['wlJasonTodd#50'], 2600),
      // "you may": the ask about Sam's one Ongoing card is left open
      play('p0', 'wlSvRelic#50', 2200),
    ],
  },
  {
    id: 'wl-sweep', title: '72 · War of Light: the line-up moves on', me: 'p0',
    note: '#281. You buy nothing and end your turn: Scarecrow, the card that has sat longest in the Line-Up, goes to the bottom of the main deck and a new card comes in its place. (Since the playtest it goes at the end of every turn, whatever was bought.)',
    build: () => {
      const s = wlTable()
      s.wlOrder = [...s.lineUp]
      s.mainDeck = ['wlKryb#50', 'wlSkallox#50', ...s.mainDeck]
      P(s, 'p0').hand = ['punch#80', 'punch#81']
      return s
    },
    steps: [play('p0', 'punch#80', 600), end('p0', 1400)],
  },
  {
    id: 'wl-tags', title: '74 · War of Light: the Corps on cards and the keyword tags', me: 'p0',
    note: 'Design round W, W1–W2 (option A): each card\'s name bar is its Corps, the text box a tint of the Corps too, the Corps named in the foot. The tags: Dex-Starr\'s DEVOUR 1, Jason Todd\'s RESURRECT 2 (and 2 sides: a Black Lantern card), Skallox\'s DREDGE 2 and TITHE 6 (gold ✓: your Crypt\'s two cards cost 9), Hope Flare\'s MILL 3 (gold ✓: three cards have gone into your pile this turn) and Star Sapphire Ring\'s DELIRIUM 3 (not yet: two types between your pile and Crypt). Book of Parallax\'s STAYS. Under the Power burst, Mill\'s chip: 3 INTO YOUR PILE THIS TURN. Small tiles can cut a tag off: tap the card to read it. Devour, Resurrect, Dredge and Tithe are our own tags (#310), not design\'s.',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hand = ['wlDexStarr#50', 'wlJasonTodd#50', 'wlHopeFlare#50', 'wlSapphireRing#50', 'wlBookOfParallax#50', 'wlSkallox#50']
      P(s, 'p0').discard = ['punch#81', 'wlKryb#50']
      P(s, 'p0').crypt = ['wlArkillo#40', 'wlScar#40']
      s.turn!.mem = { milled: 3 }
      return s
    },
    steps: [],
  },
  {
    id: 'wl-pilesheet', title: '75 · War of Light: the Delirium gauge and the pile sheet', me: 'p0',
    note: 'Design round W, W6 (since #452 each card names its own Delirium number): the pile rail\'s gauge shows the seven card types, filled for each type you hold (here Hero, Equipment, Starter) and says how many, with UNDYING 1 › beside them. Tap the gauge: the pile sheet shows the types again, then UNDYING (Deadman), and the rest by type.',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hand = ['wlLoveConquers#50', 'wlSapphireRing#50', 'punch#80', 'vulnerability#80']
      P(s, 'p0').discard = ['punch#81', 'vulnerability#81', 'wlCarol#50', 'wlSapphireRing#51', 'wlDeadman#50']
      return s
    },
    steps: [],
  },
  {
    id: 'wl-bars', title: '76 · War of Light: the TAP and ON bars and your commander', me: 'p0',
    note: 'Round B 16 and round W, W3–W4. Under the table: your commander Star Sapphire waiting (CALL 5, gold: your 5 Power covers it), then TAP (Book of Parallax ANY, Blood Altar 1×) and ON (Qward, Odym). Tap a pill: its note, and the tray says USE …. Tap Star Sapphire: her note and CALL HER · 5 POWER. Sam\'s Sinestro is in play (a filled crown on his token), Jo\'s Black Hand waits (a dashed crown).',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hero = 'wlhStarSapphire'
      P(s, 'p1').hero = 'wlhSinestro'
      P(s, 'p1').locations = ['wlcSinestro#p1']
      // three types in Sam's pile: tap him for 1 more type for Sam's Delirium
      P(s, 'p1').discard = ['punch#91', 'wlCarol#91', 'wlKryb#91']
      P(s, 'p2').hero = 'wlhBlackHand'
      P(s, 'p3').hero = 'wlhKyle'
      P(s, 'p3').locations = ['wlcKyle#p3']
      P(s, 'p0').locations = ['wlBookOfParallax#50', 'wlBloodAltar#50', 'wlQward#50', 'wlOdym#50']
      P(s, 'p0').discard = ['wlSapphireRing#51', 'punch#81', 'wlCarol#50']
      P(s, 'p0').hand = ['wlCarol#51', 'wlSapphireRing#50', 'punch#80', 'vulnerability#80']
      s.turn!.power = 5
      return s
    },
    steps: [],
  },
  {
    id: 'bn-bars', title: '77 · Blackest Night: the TAP and ON bars', me: 'p0',
    note: 'Round B 16 (option E). TAP: Victor Zsasz (ANY), Eclipso (1×), The Rising Dead (✕ destroy). ON: The Watchtower and Tomar-Re, then the Haunts in your Crypt in violet (Gentleman Ghost, Vandal Savage). Tap a pill for its note; the tray says USE ….',
    build: () => {
      const s = bnTable()
      P(s, 'p0').locations = ['bnZsasz#50', 'bnEclipso#50', 'bnRisingDead#50', 'watchtower#50', 'bnTomarRe#50']
      P(s, 'p0').crypt = ['bnGentlemanGhost#50', 'bnVandalSavage#50']
      P(s, 'p0').hand = ['bnBlackMask#50', 'kick#50', 'punch#80', 'vulnerability#80']
      return s
    },
    steps: [],
  },
  // ── The DC pass (final_A/dc-pass): the screens built without a situation of their own ──
  {
    id: 'wl-knock', title: '78 · War of Light: Relic and the cards in play', me: 'p0',
    note: 'You play Relic: “you may discard an Ongoing card or a Location in play”. Sam’s commander is in play and is not offered (#445: commanders can’t be destroyed), only Qward and The Lazarus Pit. Pick one: it goes to its owner’s discard pile, not the Crypt (#454). You may also take none.',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hand = ['wlSvRelic#50', 'punch#80']
      P(s, 'p1').locations = [cmdOf(s, 'p1'), 'wlQward#51']
      P(s, 'p2').locations = ['wlLazarusPit#52']
      return s
    },
    steps: [play('p0', 'wlSvRelic#50', 600)],
  },
  {
    id: 'wl-knocked', title: '79 · War of Light: Relic can’t touch your commander', me: 'p0',
    note: 'Your commander is the only card in play. Sam plays Relic (+3): nothing is offered and your commander stays where it is (#445). Before, Relic knocked it out.',
    build: () => {
      const s = wlTable('p1')
      P(s, 'p1').hand = ['wlSvRelic#51']
      P(s, 'p0').locations = [cmdOf(s, 'p0')]
      P(s, 'p2').hand = ['punch#52']; P(s, 'p3').hand = ['punch#53']
      return s
    },
    steps: [play('p1', 'wlSvRelic#51', 600)],
  },
  {
    id: 'wl-lineup', title: '80 · War of Light: two NEXT OUT and the Victory Point (W8, 2026-11-10)', me: 'p0', view: 'rack',
    note: 'The rack: Scarecrow and Saint Walker, there longest, each hang a dashed NEXT OUT ↓ tab, and the line over the rows says At the end of this turn Scarecrow and Saint Walker go to the bottom of the main deck, bought or not. The Kick tile is VICTORY POINT: 1 VP · never in your deck · 60 left, BUY with 6 Power; bought, it goes in front of you, not into your discard pile.',
    build: () => {
      const s = wlTable()
      s.wlOrder = [...s.lineUp]
      s.logCount += 1; s.log.push({ n: s.logCount, kind: 'refill', by: '', slots: [4] })
      return power(s, 6)
    },
    steps: [],
  },
  {
    id: 'bn-unburied', title: '81 · The Unburied, from your discard pile (Round B 17)', me: 'p0',
    note: 'The Unburied is in your discard pile: a gold UNBURIED › on the discard gauge, nothing in TAP. Tap the gauge: the pile sheet, WORKS FROM HERE first, with TAKE › · pay 1 card. Tap TAKE ›: pick a card to discard, The Unburied comes to your hand and you surveil 2.',
    build: () => {
      const s = bnTable()
      P(s, 'p0').discard = ['bnUnburied#50', 'punch#70', 'kick#70']
      P(s, 'p0').hand = ['punch#50', 'kick#50', 'vulnerability#50']
      return s
    },
    steps: [],
  },
  {
    id: 'bn-haunts', title: '82 · Your Haunts: the badge, the list, one going off (Round B 15)', me: 'p0',
    note: 'Vandal Savage and Gentleman Ghost are in your Crypt: the Crypt count says 2 HAUNTS. Play Black Mask (a Villain): Vandal Savage’s Haunt goes off (a ring on the Crypt, HAUNT · VANDAL SAVAGE, +1 to the burst) and its ON pill lights up at the front, ✓ went off. Tap 2 HAUNTS: YOUR HAUNTS, Vandal Savage WENT OFF ✓, Gentleman Ghost READY, then the rest of your Crypt.',
    build: () => {
      const s = bnTable()
      P(s, 'p0').crypt = ['bnVandalSavage#50', 'bnGentlemanGhost#50', 'kick#71']
      P(s, 'p0').hand = ['bnBlackMask#50', 'punch#50', 'kick#50']
      return s
    },
    steps: [play('p0', 'bnBlackMask#50', 800)],
  },
  {
    id: 'wl-commander', title: '73 · War of Light: calling a commander', me: 'p0',
    note: '#283. Psycho-Pirate is your commander, waiting beside you. Three Punches make 3 Power; CALL PSYCHO-PIRATE (an ability chip in the row in front of you) spends all 3 and puts him into play. Kryb draws Despotellis and discards it (the only card in hand): its Madness gives +2 and a card, and Psycho-Pirate gives +1 for the discard (the first two each turn, #310).',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hero = 'wlhPsychoPirate'
      P(s, 'p0').hand = ['punch#80', 'punch#81', 'punch#82', 'wlKryb#50']
      P(s, 'p0').deck = ['wlDespotellis#50', 'punch#83', 'punch#84', ...P(s, 'p0').deck]
      return s
    },
    steps: [
      play('p0', 'punch#80', 500), play('p0', 'punch#81', 700), play('p0', 'punch#82', 700),
      { wait: 1200, run: s => activateDcAbility(s, 'p0', 'call:wlcPsychoPirate#p0') },
      // Kryb's discard: Despotellis is the only card in hand, so it goes without asking
      play('p0', 'wlKryb#50', 1400),
    ],
  },
  // ── Playtest fixes (2026-11-08): the changes with no situation of their own ──
  {
    id: 'wl-zox', title: '83 · War of Light: Zilius Zox turns over every top card', me: 'p0',
    note: 'Sam plays Zilius Zox. INCOMING! comes first; tap TAKE IT: then TOP CARDS!, all on one screen (it goes by itself after 3.5 s): Priya’s Punch (costs 0, kept), Jo’s Kryb and your Carol (destroyed). Then YOU WERE HIT!.',
    build: () => {
      const s = wlTable('p1')
      P(s, 'p1').hand = ['wlZox#51']
      P(s, 'p0').hand = ['punch#50', 'kick#50']
      P(s, 'p0').deck = ['wlCarol#60', ...P(s, 'p0').deck]
      P(s, 'p2').hand = ['punch#52']; P(s, 'p2').deck = ['punch#62', ...P(s, 'p2').deck]
      P(s, 'p3').hand = ['punch#53']; P(s, 'p3').deck = ['wlKryb#63', ...P(s, 'p3').deck]
      return s
    },
    steps: [play('p1', 'wlZox#51', 600)],
  },
  {
    id: 'wl-krona', title: '84 · War of Light: Krona appears, and Sam reads what he asks', me: 'p1',
    note: 'On Sam’s phone. Jo ends her turn with Krona face down: he’s revealed, and his First Appearance asks Sam to destroy his highest card (Carol and Red Lantern Ring tie). Tap YOUR CALL, then the card asking (top left): Krona in full, with a red FIRST APPEARANCE line under him saying what he does now. Back returns to the choice.',
    build: () => {
      const s = wlTable('p3')
      s.svFaceUp = false
      s.superVillains = ['wlSvKrona#0', 'wlSvNekron#0', 'wlSvParallax#0']
      P(s, 'p1').hand = ['wlCarol#61', 'wlRedRing#61', 'punch#51']
      return s
    },
    steps: [end('p3', 500)],
  },
  {
    id: 'wl-into-crypt', title: '85 · War of Light: a foe plays a card from their pile (Undying)', me: 'p0',
    note: 'Sam plays Scar from his discard pile with Undying: UNDYING! over it on the table, and the news says he played it from his discard pile. Tap the ribbon: Scar is on his turn sheet with his other played cards. (Before #306 this showed a risen card going into the Crypt; nothing in War of Light does that now.)',
    build: () => {
      const s = wlTable('p1')
      P(s, 'p1').hero = 'wlhSinestro'
      P(s, 'p1').hand = ['punch#51']
      P(s, 'p1').discard = ['wlScar#51', 'punch#71']
      return s
    },
    steps: [
      play('p1', 'punch#51', 500),
      { wait: 1200, run: s => activateDcAbility(s, 'p1', 'undying:wlScar#51') },
    ],
  },
  {
    id: 'wl-topdeck', title: '86 · War of Light: an Attack that puts a card back on your deck, and a new Defense', me: 'p0',
    note: 'Sam plays Warth’s Staff. INCOMING!: TAKE IT says A CARD BACK ON YOUR DECK, and Trickster (a Defense since the second playtest) can block it. TAKE IT: pick a card from your hand to put on top of your deck; then the news.',
    build: () => {
      const s = wlTable('p1')
      P(s, 'p1').hand = ['wlWarthStaff#51']
      P(s, 'p0').hand = ['punch#50', 'wlTrickster#50', 'wlCarol#50']
      P(s, 'p2').hand = ['punch#52']; P(s, 'p3').hand = ['punch#53']
      return s
    },
    steps: [play('p1', 'wlWarthStaff#51', 600)],
  },
  {
    id: 'wl-mill-madness', title: '87 · War of Light: Madness off the top of your deck, and Undying', me: 'p0',
    note: 'Solomon Grundy (+2) puts the top two cards of your deck into your discard pile: Fear Gas and Despotellis, and both Madness go off (+3, then +2 and a card: 7). Then open the pile: UNDYING · 2 (Black Lantern Ring, Scar), PLAY on each; play Scar (+3: 10). Then the pile says played this turn, and the PLAY buttons are dashed: used.',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hand = ['wlGrundy#50', 'punch#50']
      P(s, 'p0').deck = ['wlFearGas#50', 'wlDespotellis#50', 'punch#60', 'punch#61', 'vulnerability#60']
      P(s, 'p0').discard = ['wlBlackRing#50', 'wlScar#50', 'punch#70']
      return s
    },
    steps: [play('p0', 'wlGrundy#50', 600)],
  },
  // ── The whole-set rework (#310): Devour, Resurrect, Dredge, Tithe, Black Lantern cards and Evolve ──
  {
    id: 'wl-evolve', title: '88 · War of Light: a Black Lantern card dies twice (Devour, Evolve, Resurrect)', me: 'p0',
    note: '#310. Hawk: Devour 2 eats Firestorm from your hand (+2, +1: 3). Firestorm is a Black Lantern card: it flips, and its Black Lantern side goes into your discard pile. Ice: Devour 1 eats that side out of your pile (+2, +1: 6): it goes to your Crypt with an Evolve counter. Brightest Day (+2: 8): Resurrect 5 opens the Crypts, and Black Lantern Firestorm comes back to your hand, still Black Lantern, EVOLVE 2 on its face. Play it: +4 with its Evolve (12). Sam\'s Crypt holds Razer: Resurrect could borrow it for the turn instead.',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hand = ['wlHawk#50', 'wlFirestorm#50', 'wlIce#50', 'wlBrightestDay#50']
      P(s, 'p1').crypt = ['wlRazer#51']
      return s
    },
    steps: [
      play('p0', 'wlHawk#50', 600), answer('p0', ['wlFirestorm#50']),
      play('p0', 'wlIce#50', 3400), answer('p0', ['wlBlFirestorm#50']),
      play('p0', 'wlBrightestDay#50', 1800), answer('p0', ['wlBlFirestorm#50'], 2600),
      play('p0', 'wlBlFirestorm#50', 1600),
    ],
  },
  {
    id: 'hit-discard', title: '24c · An attack that hits: forced to discard', me: 'p0',
    note: 'Sam plays Bane and you hold three cards: INCOMING!, TAKE IT, pick the card to discard. Then back to the table with no popup: you chose the card and watched it go, so it needs no news (the user, 2026-11-14). No NOT A SCRATCH! either, because it did hit.',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['bane#51']; P(s, 'p0').hand = ['punch#50', 'kick#50', 'superStrength#50']; return s },
    steps: [play('p1', 'bane#51', 500)],
  },
  {
    id: 'hit-topcard', title: '24d · An attack that hits: top card discarded', me: 'p0',
    note: 'Sam plays Poison Ivy and your top card is a Punch (cost 0, so no Weakness): INCOMING!, TAKE IT, then the news says TOP CARD DISCARDED! with the Punch. (Scenario 24 has the costlier top card that also gives a Weakness: YOU WERE HIT!, several effects at once.)',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['poisonIvy#51']; P(s, 'p0').hand = ['kick#50', 'vulnerability#50']; P(s, 'p0').deck = ['punch#61', ...P(s, 'p0').deck]; return s },
    steps: [play('p1', 'poisonIvy#51', 500)],
  },
  {
    id: 'untouched-deck', title: '24e · It didn’t affect you: no card in your deck', me: 'p0',
    note: 'Sam plays Poison Ivy and your deck and discard pile are empty: after TAKE IT, NOT A SCRATCH! once, with IT WAS MEANT TO · the Attack’s own text and the reason: your deck had no card for it to take. Scenario 24b is the empty hand, 9 the Defense.',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['poisonIvy#51']; P(s, 'p0').hand = ['punch#50', 'kick#50']; P(s, 'p0').deck = []; P(s, 'p0').discard = []; return s },
    steps: [play('p1', 'poisonIvy#51', 500)],
  },
  {
    id: 'bn-crypts-scroll', title: '65b · Nekron: five long Crypts, the yard scrolls', me: 'p0',
    note: 'Five seats with 14 cards in each Crypt, so the yard scrolls down. No line cuts across a Crypt as it moves (the ground strip only shows when the yard fits). Scroll up and down and look at the Crypts’ lower edges. Scenario 65 is where it all fits and the ground shows.',
    build: () => {
      const s = fiveSeats(cryptTable('bnNekron#50'))
      const ids = ['bnGentlemanGhost', 'bnBlFirestorm', 'bnJade', 'bnBlackMask', 'bnSuperboy', 'bnVandalSavage', 'bnLifeDrain']
      s.seatOrder.forEach((id, i) => { P(s, id).crypt = Array.from({ length: 14 }, (_, k) => ids[k % ids.length] + '#' + (60 + i * 20 + k)) })
      return s
    },
    steps: [play('p0', 'bnNekron#50', 300)],
  },
  {
    id: 'wl-vp', title: 'zz · WoL VP badges', me: 'p0',
    note: 'Check: VP badges on the strip, Victory Points tab.',
    build: () => { const s = wlTable(); P(s, 'p0').wlVp = ['wlVp#10', 'wlVp#11', 'wlVp#12']; P(s, 'p1').wlVp = ['wlVp#13']; P(s, 'p0').crypt = ['wlJasonTodd#60', 'wlBleez#60']; P(s, 'p1').crypt = ['wlQward#61']; s.kicks = s.kicks.filter(c => !['wlVp#10','wlVp#11','wlVp#12','wlVp#13'].includes(c)); return s },
    steps: [],
  },
  {
    id: 'wl-vp-end', title: 'zz · WoL VP end', me: 'p0',
    note: 'Check: end screen chip.',
    build: () => { const s = wlTable(); P(s, 'p0').wlVp = ['wlVp#10', 'wlVp#11', 'wlVp#12']; P(s, 'p1').wlVp = ['wlVp#13']; s.phase = 'ended'; delete s.turn; s.scores = scoresOf(s); const best = Math.max(...s.scores.map(x => x.vp)); s.winners = s.scores.filter(x => x.vp === best).map(x => x.pid); return s },
    steps: [],
  },
  {
    id: 'wl-dredge', title: '89 · War of Light: Dredge in a draw\'s place, and Tithe', me: 'p0',
    note: '#310. Skallox (Dredge 2) is in your discard pile. Veon: +1. Martian Manhunter draws a card: first you\'re asked, and Skallox comes back instead of the draw; the top two cards of your deck (Fear Gas, Arkillo) are destroyed into your Crypt, which now costs 6. Play Skallox: +1, and Tithe 6 is met: +3 more (7 Power). Then end your turn yourself: before the five cards you\'re asked again (Veon and Skallox, both played, are in your pile). Each one taken back replaces one card of the five and destroys two more from your deck.',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hand = ['wlVeon#50', 'wlMartianManhunter#50', 'punch#80']
      P(s, 'p0').discard = ['wlSkallox#50', 'punch#81']
      P(s, 'p0').deck = ['wlFearGas#50', 'wlArkillo#50', 'wlScar#50', 'wlBleez#50', ...P(s, 'p0').deck]
      return s
    },
    steps: [
      play('p0', 'wlVeon#50', 600),
      play('p0', 'wlMartianManhunter#50', 1400), answer('p0', ['wlSkallox#50'], 2600),
      play('p0', 'wlSkallox#50', 1600),
    ],
  },
  {
    id: 'wl-dredge-open', title: '89b · War of Light: a Dredge choice left open (Your deck pill)', me: 'p0',
    note: 'Same table as 89, but the choice is not answered for you: Martian Manhunter draws, and the Dredge ask stays open. Look at the table and Your deck sit in one row (in a real game, where you played the card by hand, Undo joins them on the right); Your deck opens the deck list, Back returns to the choice.',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hand = ['wlVeon#50', 'wlMartianManhunter#50', 'punch#80']
      P(s, 'p0').discard = ['wlSkallox#50', 'punch#81']
      P(s, 'p0').deck = ['wlFearGas#50', 'wlArkillo#50', 'wlScar#50', 'wlBleez#50', ...P(s, 'p0').deck]
      return s
    },
    steps: [
      play('p0', 'wlVeon#50', 600),
      play('p0', 'wlMartianManhunter#50', 1400),
    ],
  },
  // ── The changes lab's situations for the card changes of 2026-11-24 to 26 (#448–#467) ──
  {
    id: 'wl-sinestro', title: '96 · War of Light: Sinestro doubles only three Madness a turn', me: 'p0',
    note: '#449. Sinestro is in play beside Book of Parallax (discard a card: +1, any number of times). Four Madness cards go into the Book: Fear Gas +1 and +3 twice (7), Fear Gas again (14), Blue Beetle +1 and +2 twice (19), then Despotellis, the fourth, only once: +1 and +2 (22) and one card.',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hero = 'wlhSinestro'
      P(s, 'p0').locations = [cmdOf(s, 'p0'), 'wlBookOfParallax#50']
      P(s, 'p0').hand = ['wlFearGas#50', 'wlFearGas#51', 'wlBlueBeetle#50', 'wlDespotellis#50', 'punch#80']
      return s
    },
    steps: ['wlFearGas#50', 'wlFearGas#51', 'wlBlueBeetle#50', 'wlDespotellis#50'].flatMap(c => [
      { wait: 1500, run: (s: DcState) => activateDcAbility(s, 'p0', 'use:wlBookOfParallax#50') }, answer('p0', [c]),
    ]),
  },
  {
    id: 'wl-orange', title: '97 · War of Light: Agent Orange steals from your foes', me: 'p0',
    note: '#450. Play Agent Orange: the top card of each foe’s discard pile is offered (Sam’s Scar, Priya’s Carol Ferris; Jo’s pile is empty). Pick none, one or both: each goes from that foe’s pile into yours.',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hand = ['wlSvAgentOrange#50', 'punch#80']
      P(s, 'p1').discard = ['punch#90', 'wlScar#51']
      P(s, 'p2').discard = ['wlCarol#52']
      P(s, 'p3').discard = []
      return s
    },
    steps: [play('p0', 'wlSvAgentOrange#50', 600)],
  },
  {
    id: 'wl-battery', title: '98 · War of Light: the Violet Central Battery (Delirium needs one fewer type)', me: 'p0',
    note: '#454. Only two card types are in your pile (a Starter and a Hero). Play the Violet Central Battery: +2, it stays, and your Delirium needs one type fewer. Then Star Sapphire Ring: skip its discard, and its Delirium 3 is met on two types: +2 (4 Power).',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hand = ['wlVioletBattery#50', 'wlSapphireRing#50', 'punch#80']
      P(s, 'p0').discard = ['punch#81', 'wlCarol#50']
      return s
    },
    steps: [play('p0', 'wlVioletBattery#50', 600), play('p0', 'wlSapphireRing#50', 1600), answer('p0', [], 1600)],
  },
  {
    id: 'wl-agapo', title: '99 · War of Light: Queen Aga’po gives +1 for each card discarded', me: 'p0',
    note: '#464. Queen Aga’po: discard Amon Sur, Fear Gas and Blue Beetle. She gives +1 for each (3) and draws three. Their Madness: Amon Sur +1 and a card, Fear Gas +3, Blue Beetle +2. 9 Power.',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hand = ['wlAgapo#50', 'wlAmonSur#50', 'wlFearGas#50', 'wlBlueBeetle#50']
      return s
    },
    steps: [play('p0', 'wlAgapo#50', 600), answer('p0', ['wlAmonSur#50', 'wlFearGas#50', 'wlBlueBeetle#50'], 2200)],
  },
  {
    id: 'wl-madness-again', title: '100 · War of Light: one card’s Madness, three times in a turn (Amon Sur)', me: 'p0',
    note: '#465. Your deck and discard pile are empty. Discard Amon Sur to Book of Parallax: +1, and his Madness gives +1 and draws a card, which is Amon Sur himself, shuffled straight back. Do it again, and again: the Madness goes off every time (2, 4, 6 Power).',
    build: () => {
      const s = wlTable()
      P(s, 'p0').locations = ['wlBookOfParallax#50']
      P(s, 'p0').hand = ['wlAmonSur#50', 'punch#80']
      P(s, 'p0').deck = []
      P(s, 'p0').discard = []
      return s
    },
    steps: [1, 2, 3].flatMap(() => [
      { wait: 1600, run: (s: DcState) => activateDcAbility(s, 'p0', 'use:wlBookOfParallax#50') }, answer('p0', ['wlAmonSur#50']),
    ]),
  },
  {
    id: 'wl-retune', title: '101 · War of Light: Gravedigger, Grave Chill and Deborah, retuned', me: 'p0',
    note: '#467. Five cards are in your Crypt. Grave Chill gives +1 now. Gravedigger: +1, and +2 for five or more in the Crypt (4 Power; with four it gives only +1). Deborah draws two first, then asks you to discard two of your three: the new cards can go straight back out. Pick them and her Delirium 3 adds +2 (6).',
    build: () => {
      const s = wlTable()
      P(s, 'p0').crypt = ['wlArkillo#40', 'wlScar#40', 'wlCarol#40', 'wlBloodRage#40', 'wlQward#40']
      P(s, 'p0').hand = ['wlGraveChill#50', 'wlGravedigger#50', 'wlDeborah#50', 'punch#80']
      // two different cards on top: three alike would be discarded without asking
      P(s, 'p0').deck = ['wlScar#60', 'wlCarol#60', ...P(s, 'p0').deck]
      return s
    },
    steps: [play('p0', 'wlGraveChill#50', 600), play('p0', 'wlGravedigger#50', 1600), play('p0', 'wlDeborah#50', 1600)],
  },
  {
    id: 'wl-volthoom', title: '90 · War of Light: Volthoom appears (your commander costs 2 more)', me: 'p0',
    note: 'Sam ends his turn and Volthoom turns up: his First Appearance makes calling a commander cost each player 2 more for the rest of the game. No card of yours moves, so it used to pass in silence (and must never read NOT A SCRATCH!). After the reveal: COMMANDER COSTS MORE!, Volthoom in the header, one row tagged ▲ COSTS 2 MORE saying what calling Sinestro costs now. OK · GOT IT; the CALL price under the table is 2 higher.',
    build: () => {
      const s = wlTable('p1')
      s.superVillains = ['wlSvVolthoom#0', ...s.superVillains]
      s.svFaceUp = false
      P(s, 'p1').hand = ['punch#51']
      return s
    },
    steps: [end('p1', 700)],
  },
  // ── Trophy or weapon, and the leader pays more (#468) ──
  {
    id: 'wl-surcharge', title: '102 · War of Light: the leader pays more for the next Super-Villain', me: 'p0', view: 'rack',
    note: '#468. You have beaten two Super-Villains and the others none or one, so Nekron costs you 10, not 8: a gold +2 sits under the price, and the line under the name says what beating him gives (Trophy 4 VP or weapon 1 VP). Open the full card: it says why the price is higher. Then end your turn yourself and watch Sam’s turn: for Sam the same card is +1, as someone still has beaten none.',
    build: () => {
      const s = power(wlTable(), 9)
      P(s, 'p0').hand = [...WL_PLAIN_HAND]
      P(s, 'p0').wlBeat = 2
      P(s, 'p0').wlTrophies = ['wlSvAtrocitus#0', 'wlSvButcher#0']
      P(s, 'p1').wlBeat = 1
      P(s, 'p1').wlTrophies = ['wlSvAgentOrange#0']
      return s
    },
    steps: [],
  },
  {
    id: 'wl-spoils', title: '103 · War of Light: beat a Super-Villain, then choose trophy or weapon', me: 'p0', view: 'rack',
    note: '#468. Nekron is beaten (DEFEATED!, KA-BOOM) and the choice opens: TROPHY · 4 VP, stays in front of you, or WEAPON · 1 VP, into your discard pile. Look at the table and Undo both work while it is open; once you choose, there is no undo. A trophy shows in Your cards under Trophies; a weapon is in your discard pile, marked as worth 1 VP.',
    build: () => { const s = power(wlTable(), 12); P(s, 'p0').hand = [...WL_PLAIN_HAND]; return s },
    steps: [{ wait: 600, run: s => buyCard(s, 'p0', { from: 'superVillain' }) }],
  },
  {
    id: 'wl-trophies', title: '104 · War of Light: trophies and weapons, yours and a foe’s', me: 'p0',
    note: '#468. Open Your cards: the Trophies tab holds Atrocitus (full VP, never in your deck), and The Butcher is a weapon in your discard pile: read in full, it says it is worth 1 VP. Tap Sam’s token: ★ Super-Villains beaten: 2, with the trophy as a gold button that opens the card.',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hand = [...WL_PLAIN_HAND]
      s.wlWeapons = ['wlSvButcher#0', 'wlSvParallax#9']
      P(s, 'p0').wlBeat = 2
      P(s, 'p0').wlTrophies = ['wlSvAtrocitus#0']
      P(s, 'p0').discard = ['wlSvButcher#0', 'punch#70']
      P(s, 'p1').wlBeat = 2
      P(s, 'p1').wlTrophies = ['wlSvAgentOrange#0']
      P(s, 'p1').discard = ['wlSvParallax#9']
      return s
    },
    steps: [],
  },
  {
    id: 'wl-spoils-news', title: '105 · War of Light: Sam takes a Super-Villain as a weapon', me: 'p0',
    note: '#468. Sam beats Nekron: the log reads that he defeated it, then a WEAPON tag says he took it into his deck (+1 VP). The turn recap on your turn says the same. His token’s VP goes up by 1.',
    build: () => { const s = power(wlTable('p1'), 12); P(s, 'p0').hand = [...WL_PLAIN_HAND]; return s },
    // bought and chosen in one step: the lab answers for the other seats by itself, with the first option
    steps: [{ wait: 600, run: s => { const a = buyCard(s, 'p1', { from: 'superVillain' }); return a && answerDc(a, 'p1', { cards: [], option: 'weapon' }) } }, end('p1', 4800)],
  },
  {
    id: 'wl-last-villain', title: '106 · War of Light: the last Super-Villain is a trophy, no question', me: 'p0', view: 'rack',
    note: '#468. The last Super-Villain asks nothing: it goes in front of you as a trophy at full VP (a weapon could never be drawn), and ending your turn ends the game.',
    build: () => { const s = power(wlTable(), 18); P(s, 'p0').hand = [...WL_PLAIN_HAND]; s.superVillains = ['wlSvKrona#0']; return s },
    steps: [{ wait: 600, run: s => buyCard(s, 'p0', { from: 'superVillain' }) }, end('p0', 3000)],
  },
  {
    id: 'wl-spoils-end', title: '107 · War of Light: the end screen with trophies and weapons', me: 'p0',
    note: '#468. Each row says how its Super-Villains were taken (2 trophies · 1 weapon). Tap a player’s cards: a Trophies tab and a Weapons tab. The VP count lists Trophies at full VP and Weapons at 1. You and Sam tie on VP; the one who beat more Super-Villains wins.',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hand = [...WL_PLAIN_HAND]
      s.wlWeapons = ['wlSvButcher#0']
      P(s, 'p0').wlBeat = 3
      P(s, 'p0').wlTrophies = ['wlSvAtrocitus#0', 'wlSvAgentOrange#0']
      P(s, 'p0').discard = ['wlSvButcher#0', 'punch#70']
      P(s, 'p0').wlVp = ['wlVp#10']
      s.kicks = s.kicks.filter(c => c !== 'wlVp#10')
      P(s, 'p1').wlBeat = 2
      P(s, 'p1').wlTrophies = ['wlSvParallax#0', 'wlSvRelic#0']
      s.superVillains = []
      s.phase = 'ended'
      delete s.turn
      s.scores = scoresOf(s)
      const best = Math.max(...s.scores.map(x => x.vp))
      const top = s.scores.filter(x => x.vp === best)
      const most = Math.max(...top.map(x => x.superVillains))
      s.winners = top.filter(x => x.superVillains === most).map(x => x.pid)
      return s
    },
    steps: [],
  },
  // ── The news, 2026-11-14: your own turn's banner, an Attack that only shows a card, a blocked Joker ──
  {
    id: 'own-banner-retrieve', title: '91 · Your own turn’s news: a small banner (Robin takes a card back)', me: 'p0',
    note: 'Play Robin and pick the Utility Belt out of your discard pile: a small green banner drops in along the top, BACK IN YOUR HAND! · Utility Belt, with its tiny card. It blocks nothing, goes by itself after about 3 seconds as its gold line drains, or at a tap. Then Zatanna Zatara: pick two cards for the bottom of your deck, and one UNDER YOUR DECK! banner names both. Banners queue, one at a time. Scenarios 71, 81, 87 and 89 show YOU RESURRECTED!, MADNESS! and YOU DREDGED! the same way.',
    build: () => { const s = table(); P(s, 'p0').hand = ['robin#51', 'zatannaZatara#51', 'punch#50']; P(s, 'p0').discard = ['utilityBelt#51', 'batmobile#51', 'punch#70', 'kick#70']; return s },
    steps: [play('p0', 'robin#51', 500), answer('p0', ['utilityBelt#51'], 1600), play('p0', 'zatannaZatara#51', 4200), answer('p0', ['punch#70', 'kick#70'], 1600)],
  },
  {
    id: 'revealed-hand-only', title: '92 · An Attack that only showed your hand: YOU REVEALED!', me: 'p0',
    note: 'Sam ends his turn and Sinestro appears: you take it, every hand is shown (HANDS SHOWN!, OK), and you hold no Hero, so you discard nothing. Then, once, the news: YOU REVEALED! in blue, IT WAS MEANT TO with Sinestro’s words, one row tagged ■ SHOWN saying you showed your hand and nothing came of it. No NOT A SCRATCH! as well.',
    build: () => {
      const s = table('p1')
      s.superVillains = ['sinestro#0', 'darkseid#0']
      s.svFaceUp = false
      P(s, 'p1').hand = ['punch#51']
      P(s, 'p0').hand = ['punch#50', 'kick#50', 'vulnerability#50']
      return s
    },
    steps: [end('p1', 700)],
  },
  {
    id: 'joker-blocked', title: '93 · The Joker appears and you block: skipped, no card passed to you', me: 'p0',
    note: 'Sam ends his turn and The Joker appears. Block with Super Speed: NOT A SCRATCH!, and that is all. You pass nothing, and Jo (on your right) passes her card on round you to Sam, never to you: no CARD PASSED! news, nothing new in your discard pile. Take it instead, and you pass a card to Sam and get Jo’s.',
    build: () => {
      const s = table('p1')
      s.superVillains = ['joker#0', 'darkseid#0']
      s.svFaceUp = false
      P(s, 'p1').hand = ['punch#51']
      P(s, 'p0').hand = ['superSpeed#50', 'punch#50', 'kick#50']
      return s
    },
    steps: [end('p1', 700)],
  },
  {
    id: 'news-borrowed', title: '94 · Sam plays the top card of your deck (X-Ray Vision): YOUR CARD PLAYED!', me: 'p0',
    note: 'Sam plays X-Ray Vision: every foe’s top card is shown (TOP CARD!, OK), and he plays your Kick. It never leaves your deck. Then the news, once: YOUR CARD PLAYED! in blue, Sam’s X-Ray Vision, ▶ PLAYED, "Sam played your Kick, the top card of your deck. It is back on top of your deck." No NOT A SCRATCH!, and nothing about "nothing came of it".',
    build: () => {
      const s = table('p1')
      P(s, 'p1').hand = ['xRayVision#51', 'punch#51']
      P(s, 'p0').deck.unshift('kick#58')
      return s
    },
    // (one step: the lab's other seats would answer Sam's choice for him, with no card)
    steps: [{ wait: 500, run: s => { const a = playCard(s, 'p1', 'xRayVision#51'); return a && answerDc(a, 'p1', { cards: ['kick#58'] }) } }],
  },
  // ── Super-Villain passives, slice 2 (decision 471) ──
  {
    id: 'wl-pv-nekron', title: '108 · War of Light: Nekron on top, the open graves', me: 'p0', view: 'rack',
    note: '#471. Nekron is on top: any Crypt card is for sale at its printed cost, into your own discard pile. Open the Crypt tab on a player (yours, Sam’s, Jo’s) and tap a card: the full card with BUY FOR, greyed when you cannot pay. Buy one of Sam’s: the news names the Crypt it came out of, he gets 1 VP, and your own Crypt gives no VP. Counters and weapon marks stay on the card.',
    build: () => {
      const s = power(wlTable(), 8)
      P(s, 'p0').hand = [...WL_PLAIN_HAND]
      P(s, 'p0').crypt = ['wlCarol#61']
      P(s, 'p1').crypt = ['wlSaintWalker#62', 'wlRedRing#62']
      P(s, 'p2').crypt = ['wlLazarusPit#63']
      return s
    },
    steps: [{ wait: 800, run: s => buyCard(s, 'p0', { from: 'crypt', owner: 'p1', inst: 'wlSaintWalker#62' }) }],
  },
  {
    id: 'wl-pv-parallax', title: '109 · War of Light: Parallax on top, the Fear Tithe', me: 'p0',
    note: '#530 (it was possession, #471, then a fifth at the end of the turn, #529). Parallax is on top; it is Sam’s turn and he has 12 Power. You made the least last turn (2), so his tile reads TITHE → you. He ends his turn: the 2 still owed of every 5th Power is taken and banked for you, paid at the start of your next turn; the news and the log say so.',
    build: () => {
      const s = power(wlTable('p1'), 12)
      s.superVillains = ['wlSvParallax#0', 'wlSvNekron#0', 'wlSvKrona#0', 'wlSvRelic#0']
      s.wlLastPower = { p0: 2, p1: 7, p2: 4, p3: 3 }
      return s
    },
    steps: [end('p1', 1200)],
  },
  {
    id: 'wl-pv-krona', title: '110 · War of Light: Krona on top, the shared clock', me: 'p0',
    note: '#471. Krona is on top and the clock reads CLOCK 23/24 in amber on his tile. You play the card that strikes 24: it resolves and the news says CLOCK STRUCK: you can play no more cards this turn, but you can still buy, use abilities, cycle and end the turn yourself (nothing ends it for you). The clock starts again at 0.',
    build: () => {
      const s = power(wlTable(), 6)
      s.superVillains = ['wlSvKrona#0', 'wlSvNekron#0', 'wlSvParallax#0', 'wlSvRelic#0']
      s.wlClock = 23
      P(s, 'p0').hand = [...WL_PLAIN_HAND]
      return s
    },
    steps: [play('p0', 'punch#50', 1500)],
  },
  {
    id: 'wl-pv-relic', title: '111 · War of Light: Relic on top, draining the spectrum', me: 'p0',
    note: '#472. Relic is on top. Play the yellow card and then the red one: his price drops 2 for each colour. End the turn: the news says "Colours go dark: YELLOW, RED" and his tile shows DARK · YELLOW RED for Sam, whose yellow and red cards give their Power but no colour keywords for his turn.',
    build: () => {
      const s = power(wlTable(), 4)
      s.superVillains = ['wlSvRelic#0', 'wlSvNekron#0', 'wlSvParallax#0', 'wlSvKrona#0']
      P(s, 'p0').hand = ['wlAmonSur#51', 'wlRedRing#51', ...WL_PLAIN_HAND.slice(0, 2)]
      P(s, 'p1').hand = [...WL_PLAIN_HAND]
      return s
    },
    steps: [play('p0', 'wlAmonSur#51', 1200), play('p0', 'wlRedRing#51', 1400), end('p0', 1200)],
  },
  {
    id: 'wl-pv-volthoom', title: '112 · War of Light: Volthoom on top, stolen rings', me: 'p0',
    note: '#472. Volthoom is on top: your commander place shows the commander of the player on your left (Black Hand), labelled FROM SAM, and calling it uses your own Power and tax. Sam in turn holds Mera. When Volthoom is beaten, your own Sinestro comes back.',
    build: () => {
      const s = power(wlTable(), 8)
      s.superVillains = ['wlSvVolthoom#0', 'wlSvNekron#0', 'wlSvParallax#0', 'wlSvKrona#0']
      P(s, 'p0').hand = [...WL_PLAIN_HAND]
      return s
    },
    steps: [],
  },
  {
    id: 'wl-hints', title: '113 · War of Light: Champion hints on your turn', me: 'p0',
    note: '#484. The host’s CHAMPION HINTS switch: above the bottom bar, the Champion bot’s guess at the Power you will make this turn, your VP, and its top three moves with the Power each leads to, and a blue ring on the first. Play a card or tap through to the Line-Up: the strip follows, and the ring moves with the page. ▾ folds it to one line. The first one waits while the Champion warms up.',
    build: () => {
      const s = wlTable()
      s.champHints = true
      P(s, 'p0').locations = ['wlBookOfParallax#50']
      P(s, 'p0').hand = ['wlCarol#51', 'wlBloodRage#50', 'wlBleez#50', 'punch#80', 'vulnerability#80']
      P(s, 'p0').discard = ['punch#81', 'wlKryb#50']
      return s
    },
    steps: [],
  },
  {
    id: 'wl-hints-rack', title: '114 · War of Light: Champion hints on the Line-Up', me: 'p0', view: 'rack',
    note: '#484. Seven Power to spend and no cards to play: the Champion says what to buy, whether to call your commander or to end the turn, with the first ringed.',
    build: () => {
      const s = power(wlTable(), 7)
      s.champHints = true
      P(s, 'p0').hand = []
      return s
    },
    steps: [],
  },
  {
    id: 'wl-hints-ask', title: '115 · War of Light: Champion hints on a question', me: 'p0',
    note: '#484. Blood Rage asks what to devour: the strip lists the Champion’s top three answers and rings the first. Pick a card and the advice is for what is left to pick.',
    build: () => {
      const s = wlTable()
      s.champHints = true
      P(s, 'p0').hand = ['wlBloodRage#50', 'wlBleez#50', 'wlCarol#51', 'vulnerability#80', 'punch#80']
      return now(s, x => playCard(x, 'p0', 'wlBloodRage#50'))
    },
    steps: [],
  },
  {
    id: 'wl-hints-defend', title: '116 · War of Light: Champion hints when you’re attacked', me: 'p0',
    note: '#484. Sam plays Terror Wave: the strip says whether the Champion would defend with the Red Lantern Oath or take it. Then, if taken, what it would discard.',
    build: () => {
      const s = wlTable('p1')
      s.champHints = true
      P(s, 'p1').hand = ['wlTerrorWave#51']
      P(s, 'p0').hand = ['wlRedOath#51', 'punch#50', 'punch#51', 'vulnerability#50', 'wlCarol#51']
      return s
    },
    steps: [play('p1', 'wlTerrorWave#51', 600)],
  },
  // ── The passive draft (the user, 2026-11-28: "the visuals of the passives were kind of mid"): a banner under the strip,
  //    a band when a passive hits someone, a card introducing a villain's passive ──
  {
    id: 'wl-pvd-nekron', title: '117 · Passive draft: Nekron, the open graves', me: 'p0', view: 'rack',
    note: 'Passive draft (2026-11-28, lab only; untick Passive draft for the old chips). The banner under the strip reads NEKRON · THE OPEN GRAVES with 4 IN CRYPTS. You buy Saint Walker out of Sam’s Crypt: OUT OF THE GRAVE drops in, and the count goes to 3. Tap the banner to read Nekron in full.',
    build: () => {
      const s = power(wlTable(), 8)
      P(s, 'p0').hand = [...WL_PLAIN_HAND]
      P(s, 'p0').crypt = ['wlCarol#61']
      P(s, 'p1').crypt = ['wlSaintWalker#62', 'wlRedRing#62']
      P(s, 'p2').crypt = ['wlLazarusPit#63']
      s.log.push({ n: ++s.logCount, kind: 'play', by: 'p0', card: 'punch#49' })
      return s
    },
    steps: [{ wait: 1400, run: s => buyCard(s, 'p0', { from: 'crypt', owner: 'p1', inst: 'wlSaintWalker#62' }) }],
  },
  {
    id: 'wl-pvd-butcher', title: '118 · Passive draft: The Butcher, feed the beast', me: 'p0',
    note: 'Passive draft (2026-11-28, lab only; untick Passive draft for the old chips). The Butcher has been fed once (FED +1). You feed him your Vulnerability: THE BUTCHER FEEDS, +3, and the banner reads Fed 2× · he costs +2.',
    build: () => {
      const s = power(wlTable(), 2)
      s.superVillains = ['wlSvButcher#0', 'wlSvNekron#0', 'wlSvParallax#0', 'wlSvKrona#0']
      s.wlFed = 1
      P(s, 'p0').hand = [...WL_PLAIN_HAND]
      return s
    },
    steps: [{ wait: 1400, run: s => activateDcAbility(s, 'p0', 'pv:feed') }, answer('p0', ['vulnerability#50'], 1600)],
  },
  {
    id: 'wl-pvd-atrocitus', title: '119 · Passive draft: Atrocitus, blood plague', me: 'p0',
    note: 'Passive draft (2026-11-28, lab only; untick Passive draft for the old chips). Two Weaknesses in your hand, each footed +2 → SAM: the banner says Play a Weakness: +2 Power, and Sam gets it, with 2 WEAKNESS. You play one: BLOOD PLAGUE, +2 Power, it goes to Sam’s discard pile and the count drops to 1.',
    build: () => {
      const s = power(wlTable(), 0)
      s.superVillains = ['wlSvAtrocitus#0', 'wlSvNekron#0', 'wlSvParallax#0', 'wlSvKrona#0']
      P(s, 'p0').hand = ['weakness#70', 'weakness#71', 'punch#50', 'punch#51', 'punch#52']
      return s
    },
    steps: [play('p0', 'weakness#70', 1400)],
  },
  {
    id: 'wl-pvd-superboy', title: '120 · Passive draft: Superboy-Prime, tantrum', me: 'p0', view: 'rack',
    note: 'Passive draft (2026-11-28, lab only; untick Passive draft for the old chips). 12 Power: the banner’s MADE box is red at 12/10. Buy Carol Ferris: it says Carol Ferris is destroyed at your turn’s end. End the turn: TANTRUM!',
    build: () => {
      const s = power(wlTable(), 12)
      s.superVillains = ['wlSvSuperboyPrime#0', 'wlSvNekron#0', 'wlSvParallax#0', 'wlSvKrona#0']
      P(s, 'p0').hand = [...WL_PLAIN_HAND]
      return s
    },
    steps: [buyLine('p0', 'wlCarol#50', 1600), end('p0', 2600)],
  },
  {
    id: 'wl-pvd-agent-orange', title: '121 · Passive draft: Agent Orange, the hoard', me: 'p0',
    note: '#529. Four cards stolen under him, one from each hand, and the Line-Up has 4: Line-Up of 4 · 4 stolen under him · beat him, take 2. Sam beats him and chooses two (Others answer): SAM TAKES THE HOARD names them, and the other two go back to their owners’ discard piles.',
    build: () => {
      const s = power(wlTable('p1'), 30)
      s.superVillains = ['wlSvAgentOrange#0', 'wlSvNekron#0', 'wlSvParallax#0', 'wlSvKrona#0']
      s.wlHoard = ['wlScarecrow#70', 'wlSaintWalker#70', 'wlRedRing#70', 'wlCarol#70']
      s.wlHoardFrom = ['p0', 'p1', 'p2', 'p3']
      s.lineUp[4] = ''
      P(s, 'p0').hand = [...WL_PLAIN_HAND]
      return s
    },
    steps: [{ wait: 1600, run: s => buyCard(s, 'p1', { from: 'superVillain' }) }],
  },
  {
    id: 'wl-pvd-antimonitor', title: '122 · Passive draft: The Anti-Monitor, raid boss', me: 'p0',
    note: 'Passive draft (2026-11-28, lab only; untick Passive draft for the old chips). 11 health a player, 44 at four; 32 of 44 left, you have struck 6. You play a Punch, then strike for 5: STRIKE! −5, and the banner reads Health 27 / 44 · you’ve struck 11.',
    build: () => {
      const s = power(wlTable(), 8)
      s.superVillains = ['wlSvAntiMonitor#0', 'wlSvNekron#0', 'wlSvParallax#0', 'wlSvKrona#0']
      s.wlDamage = { p0: 6, p1: 6 }
      P(s, 'p0').hand = [...WL_PLAIN_HAND]
      return s
    },
    steps: [play('p0', 'punch#50', 1200), { wait: 1400, run: s => activateDcAbility(s, 'p0', 'pv:strike') }, answer('p0', [], 1400, '5')],
  },
  {
    id: 'wl-pvd-parallax', title: '123 · Passive draft: Parallax, the Fear Tithe', me: 'p0',
    note: '#530. Sam has 12 Power and you made the least last turn: the banner reads Every 5th Power Sam makes goes to you (1 in 5 · TITHE). He ends his turn: +2 POWER TO YOU, and the banner then shows your bank.',
    build: () => {
      const s = power(wlTable('p1'), 12)
      s.superVillains = ['wlSvParallax#0', 'wlSvNekron#0', 'wlSvKrona#0', 'wlSvRelic#0']
      s.wlLastPower = { p0: 2, p1: 7, p2: 4, p3: 3 }
      return s
    },
    steps: [end('p1', 1200)],
  },
  {
    id: 'wl-pvd-krona', title: '124 · Passive draft: Krona, the shared clock', me: 'p0',
    note: 'Passive draft (2026-11-28, lab only; untick Passive draft for the old chips). The clock is at 22. You play a card: 23/24, red. You play another: THE CLOCK STRIKES 24! and the banner reads LOCKED.',
    build: () => {
      const s = power(wlTable(), 6)
      s.superVillains = ['wlSvKrona#0', 'wlSvNekron#0', 'wlSvParallax#0', 'wlSvRelic#0']
      s.wlClock = 22
      P(s, 'p0').hand = [...WL_PLAIN_HAND]
      return s
    },
    steps: [play('p0', 'punch#50', 1400), play('p0', 'punch#51', 1600)],
  },
  {
    id: 'wl-pvd-relic', title: '125 · Passive draft: Relic, draining the spectrum', me: 'p0',
    note: 'Passive draft (2026-11-28, lab only; untick Passive draft for the old chips). Play the yellow card, then the red one: −2 then −4 OFF NOW. End the turn: COLOURS GO DARK with a yellow and a red square; the banner then says Dark: Yellow, Red · keywords off for Sam.',
    build: () => {
      const s = power(wlTable(), 4)
      s.superVillains = ['wlSvRelic#0', 'wlSvNekron#0', 'wlSvParallax#0', 'wlSvKrona#0']
      P(s, 'p0').hand = ['wlAmonSur#51', 'wlRedRing#51', ...WL_PLAIN_HAND.slice(0, 2)]
      P(s, 'p1').hand = [...WL_PLAIN_HAND]
      return s
    },
    steps: [play('p0', 'wlAmonSur#51', 1400), play('p0', 'wlRedRing#51', 1400), end('p0', 1400)],
  },
  {
    id: 'wl-pvd-volthoom', title: '126 · Passive draft: Volthoom, stolen rings', me: 'p0',
    note: 'Passive draft (2026-11-28, lab only; untick Passive draft for the old chips). The banner says whose commander you use and who uses yours, with the commander mark. Switch seats to see each player’s ring.',
    build: () => {
      const s = power(wlTable(), 8)
      s.superVillains = ['wlSvVolthoom#0', 'wlSvNekron#0', 'wlSvParallax#0', 'wlSvKrona#0']
      P(s, 'p0').hand = [...WL_PLAIN_HAND]
      return s
    },
    steps: [],
  },
  {
    id: 'wl-pvd-intro', title: '127 · Passive draft: a new Super-Villain’s passive', me: 'p0',
    note: 'Passive draft (2026-11-28, lab only; untick Passive draft for the old chips). Sam ends his turn and Krona is turned over: after NEW SUPER-VILLAIN, a card explains his passive under the strip. It closes with a tap, or after 6 seconds.',
    build: () => {
      const s = wlTable('p1')
      s.superVillains = ['wlSvKrona#0', 'wlSvNekron#0', 'wlSvParallax#0', 'wlSvRelic#0']
      s.svFaceUp = false
      P(s, 'p0').hand = [...WL_PLAIN_HAND]
      P(s, 'p1').hand = [...WL_PLAIN_HAND]
      return s
    },
    steps: [end('p1', 900)],
  },
  {
    id: 'wl-pvd-intro-nekron', title: '128 · Passive draft: Nekron at the start of the game', me: 'p0',
    note: 'Passive draft (2026-11-28, lab only; untick Passive draft for the old chips). A game just begun: Nekron’s card explains the open graves at once, and closes itself after 6 seconds.',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hand = [...WL_PLAIN_HAND]
      return s
    },
    steps: [],
  },
  {
    id: 'wl-pvd-tight', title: '129 · Passive draft: the banner with Champion hints, at 11', me: 'p0',
    note: 'Passive draft (2026-11-28, lab only; untick Passive draft for the old chips). The 375 × 667 check: the banner, the hint strip and the bottom bar together, with five cards in hand. Play one: the clock strikes on the next.',
    build: () => {
      const s = power(wlTable(), 3)
      s.superVillains = ['wlSvKrona#0', 'wlSvNekron#0', 'wlSvParallax#0', 'wlSvRelic#0']
      s.wlClock = 22
      s.champHints = true
      P(s, 'p0').hand = ['wlRedOath#51', 'punch#50', 'punch#51', 'vulnerability#50', 'wlCarol#51']
      return s
    },
    steps: [play('p0', 'punch#50', 1600)],
  },
  // ── Draws (the user, 2026-11-28: "the draw a card animation is janky, it flips multiple times"): each new card turns
  // face up once, in its own place, whether drawn mid-turn or dealt as your next hand ──
  {
    id: 'wl-draw', title: '130 · War of Light: a draw mid-turn, then your next hand', me: 'p0',
    note: 'You play Kid Flash: one card back flies in from your deck, turns away, and the card turns in once. Then you end your turn; the others end theirs, and on your turn the new hand is in place (it was dealt at the end of your turn).',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hand = ['kidFlash#50', 'punch#50', 'punch#51']
      return s
    },
    steps: [play('p0', 'kidFlash#50', 600), end('p0', 2400), end('p1', 1600), end('p2', 1600), end('p3', 1600)],
  },
  // ── The passives you press (the user, 2026-11-28: "same with like how do i do the butcher, id want something like being
  // able to tap on the passive bar like its an ongoing card"; "i'm not able to attack the anti monitor") ──
  {
    id: 'wl-pv-tap-butcher', title: '131 · War of Light: press the Butcher’s passive', me: 'p0',
    note: '#490. The Butcher is on top: TAP starts with FEED HIM +3 Power. Tap it: his note, and FEED HIM · +3 in the tray; pick a card to destroy. The pill then reads USED ✓. His tile on the rack opens with the same button.',
    build: () => {
      const s = power(wlTable(), 2)
      s.superVillains = ['wlSvButcher#0', 'wlSvNekron#0', 'wlSvParallax#0', 'wlSvKrona#0']
      P(s, 'p0').hand = [...WL_PLAIN_HAND]
      return s
    },
    steps: [],
  },
  {
    id: 'wl-pv-tap-antimonitor', title: '132 · War of Light: strike the Anti-Monitor', me: 'p0',
    note: '#490. The Anti-Monitor is on top and you have 4 Power, far short of his price. TAP starts with STRIKE HIM 30 health: tap it, STRIKE HIM, pick how much. Or open him on the rack: STRIKE HIM WITH POWER. Since 2026-11-30 his rack tile is not greyed while he can be struck (STRIKE in place of NEEDED), and his card lists the damage each player has dealt him.',
    build: () => {
      const s = power(wlTable(), 4)
      s.superVillains = ['wlSvAntiMonitor#0', 'wlSvNekron#0', 'wlSvParallax#0', 'wlSvKrona#0']
      s.wlDamage = { p1: 7, p2: 3 }
      P(s, 'p0').hand = [...WL_PLAIN_HAND]
      return s
    },
    steps: [],
  },
  {
    id: 'wl-draft-hints', title: '133 · War of Light: Champion hints in the draft', me: 'p0',
    note: 'With CHAMPION HINTS on, your pick in the hero draft shows how often the Champion wins with each commander still free: on its card in the rack, and on the one you’re reading. The best is blue and ringed.',
    build: () => {
      const lobby = buildInitialDcState('LAB', 'p0', 'You')
      for (const [id, name] of SEATS.slice(1)) {
        lobby.players[id] = buildDcPlayer(id, name, false, lobby.seatOrder.length)
        lobby.seatOrder.push(id)
      }
      // the first of the draft's picks is yours
      for (let seed = 4242; ; seed++) {
        const s = startDc(setDcBaseOptions(lobby, { wol: true, hints: true }) as DcState, seed) as DcState
        if (s.pending?.prompts.p0) return s
      }
    },
    steps: [],
  },
  {
    id: 'base-draft-hints', title: '133b · Base set: Champion hints in the draft', me: 'p0',
    note: 'The base set with the draft and CHAMPION HINTS on: your pick shows how often the base Champion wins with each hero still free at this table size, measured with it in every seat. The best is blue and ringed.',
    build: () => {
      const lobby = buildInitialDcState('LAB', 'p0', 'You')
      for (const [id, name] of SEATS.slice(1)) {
        lobby.players[id] = buildDcPlayer(id, name, false, lobby.seatOrder.length)
        lobby.seatOrder.push(id)
      }
      // the first of the draft's picks is yours
      for (let seed = 4242; ; seed++) {
        const s = startDc(setDcBaseOptions(lobby, { draft: true, hints: true }) as DcState, seed) as DcState
        if (s.pending?.prompts.p0) return s
      }
    },
    steps: [],
  },
  {
    id: 'wl-last-round', title: '134 · War of Light: the last round (equal turns)', me: 'p1',
    note: 'Seen from Sam. You went first, so the round ends on Kit. Jo beats Krona, the last Super-Villain, and ends the turn: a LAST ROUND band says 1 more turn (Kit\'s), then the game ends.',
    build: () => {
      const s = power(wlTable('p2'), 16)
      s.superVillains = ['wlSvKrona#0']
      s.wlFirst = 'p0'
      P(s, 'p2').hand = [...WL_PLAIN_HAND]
      return s
    },
    steps: [{ wait: 1400, run: s => buyCard(s, 'p2', { from: 'superVillain' }) }, end('p2', 1400)],
  },
  {
    id: 'wl-grades', title: '135 · War of Light: move grades', me: 'p0',
    note: 'The host’s MOVE GRADES switch, here without the hints. Play a card, buy, or end the turn: about a second later a mark like a chess bot’s rises above the bottom bar (Best, Excellent, Good, Inaccuracy, Mistake, Miss, Blunder, and the rare Great, Brilliant and Book), then fades. Open the LOG: the mark sits on that move’s card. Undo takes it back. The first one waits while the Champion warms up.',
    build: () => {
      const s = power(wlTable(), 4)
      s.champGrades = true
      P(s, 'p0').hand = ['wlCarol#51', 'wlBloodRage#50', 'wlBleez#50', 'punch#80', 'vulnerability#80']
      P(s, 'p0').discard = ['punch#81', 'wlKryb#50']
      return s
    },
    steps: [],
  },
  {
    id: 'wl-grades-gallery', title: '136 · War of Light: every move grade', me: 'p0', grades: 'gallery',
    note: 'For the look only (no net behind it): all ten marks on the log’s last rows, Brilliant first, and the Brilliant pop kept above the strip. Open the LOG to see each badge on its card. Hints are on too, so the pop sits above the strip.',
    build: () => {
      const s = power(wlTable(), 20)
      s.champGrades = true
      s.champHints = true
      P(s, 'p0').hand = [...WL_PLAIN_HAND]
      const line = [...s.lineUp]
      return now(s, ...WL_PLAIN_HAND.map(c => (x: DcState) => playCard(x, 'p0', c)), ...line.map(c => (x: DcState) => buyCard(x, 'p0', { from: 'lineUp', inst: c })))
    },
    steps: [],
  },
  {
    id: 'base-hints', title: '137 · Base set: Champion hints on your turn', me: 'p0',
    note: 'The base set’s own Champion net (not War of Light’s): the host’s CHAMPION HINTS switch on a plain base table. Above the bottom bar, the Power it expects you to make this turn, your VP, and its top three moves with the Power each leads to, and a ring on the first. No ··· and no BEST tag: the base Champion plays the net’s own move, with no look-ahead. A Kick reads “Buy a Kick”. Play a card or tap through to the Line-Up: the strip follows. The first one waits while the Champion warms up.',
    build: () => {
      const s = table()
      s.champHints = true
      P(s, 'p0').discard = ['punch#81', 'robin#81']
      return s
    },
    steps: [],
  },
  {
    id: 'base-grades', title: '138 · Base set: move grades', me: 'p0',
    note: 'The base set’s own Champion grades your moves (the host’s MOVE GRADES switch, here without the hints). Play a card, buy, or end the turn: about a second later a mark like a chess bot’s rises above the bottom bar, then fades. Open the LOG: the mark sits on that move’s card. The first one waits while the Champion warms up.',
    build: () => {
      const s = power(table(), 4)
      s.champGrades = true
      P(s, 'p0').discard = ['punch#81', 'robin#81']
      return s
    },
    steps: [],
  },
  // ── The win-chance bar, "Why?" and the game review (2026-12-03): the Champion hints and move grades, grown ──
  {
    id: 'wl-odds', title: '139 · War of Light: the win-chance bar', me: 'p0',
    note: 'With CHAMPION HINTS on, each seat has a thin blue meter along its lower edge: the Champion’s guess at their chance to win, averaged over the last round, from only what everyone can see. Here fixed: you 34%, Sam 41%, Priya 22%, Jo 3% (a sliver). It moves once a turn. Never on the gold, never on a looked-at seat’s underline.',
    build: () => { const s = wlTable(); s.champHints = true; P(s, 'p0').hand = [...WL_PLAIN_HAND]; return s },
    seed: s => seedOdds(s, flatOdds(s, { p0: 0.34, p1: 0.41, p2: 0.22, p3: 0.03 })),
    steps: [],
  },
  {
    id: 'wl-odds-five', title: '140 · War of Light: the win-chance bar at five', me: 'p0',
    note: 'The same bar with five at the table, where every seat is smaller: you 28%, Sam 30%, Priya 18%, Jo 4%, Deepika 20%.',
    build: () => {
      const s = wlTable('p1')
      s.champHints = true
      s.players.p4 = { ...buildDcPlayer('p4', 'Deepika', false, 4), hero: 'wlhKyle', hand: ['punch#54', 'punch#55'], crypt: [], wlVp: [] }
      s.seatOrder.push('p4')
      return s
    },
    seed: s => seedOdds(s, flatOdds(s, { p0: 0.28, p1: 0.3, p2: 0.18, p3: 0.04, p4: 0.2 })),
    steps: [],
  },
  {
    id: 'odds', title: '141 · Base set: the win-chance bar, live', me: 'p0',
    note: 'The base Champion’s own net reads everyone’s chance to win once a turn (on this phone; nothing is sent to the room). Run: everyone ends a turn; once a whole round is read the meters fill in, then move, each an average over the last round. The first reading waits while the Champion warms up.',
    // the hand as dealt: the lab's usual one (Super Strength and Kid Flash on turn one) is a hand no real game opens with,
    // and the net reads it as a game already won
    build: () => { const s = table(); s.champHints = true; P(s, 'p0').hand = [...dealtHand()]; return s },
    steps: [end('p0', 2500), end('p1', 3000), end('p2', 3000), end('p3', 3000)],
  },
  {
    id: 'wl-why', title: '142 · War of Light: “Why?” on a hint', me: 'p0',
    note: 'For the look only (no net behind it). Tap a choice in the open hint strip: the rows give way to that choice against the first (or the second, for the first), with the Power each leads to and the difference, and in blue what the Champion would do next, as far as cards you’ve seen. Tap it to go back. Here the second choice is open.',
    build: () => {
      const s = wlTable()
      s.champHints = true
      P(s, 'p0').hand = ['wlCarol#51', 'wlBloodRage#50', 'wlBleez#50', 'punch#80', 'vulnerability#80']
      return s
    },
    hints: {
      kind: 'turn', status: 'ready',
      advice: { win: 0.3, even: 0.25, vp: 4, made: 0, power: 7.4, rows: [
        { move: { kind: 'move', move: { kind: 'play', pid: 'p0', inst: 'wlCarol#51' } }, label: 'Play Carol Ferris', p: 0.46, power: 7.4, spots: [{ at: 'hand', inst: 'wlCarol#51' }] },
        { move: { kind: 'move', move: { kind: 'play', pid: 'p0', inst: 'wlBloodRage#50' } }, label: 'Play Blood Rage', p: 0.31, power: 6.1, spots: [{ at: 'hand', inst: 'wlBloodRage#50' }] },
        { move: { kind: 'move', move: { kind: 'play', pid: 'p0', inst: 'punch#80' } }, label: 'Play Punch', p: 0.12, power: 5.8, spots: [{ at: 'hand', inst: 'punch#80' }] },
      ] },
    },
    hintWhy: { row: 1, lines: [['Play Blood Rage', 'Play Bleez'], ['Play Carol Ferris', 'Play Punch', 'Buy Saint Walker'], ['Play Carol Ferris']] },
    steps: [],
  },
  {
    id: 'wl-why-ask', title: '143 · War of Light: “Why?” on a question', me: 'p0',
    note: 'For the look only. Blood Rage asks what to devour; the first choice is open: its percent against the second’s, the difference in points, and what it would pick next.',
    build: () => {
      const s = wlTable()
      s.champHints = true
      P(s, 'p0').hand = ['wlBloodRage#50', 'wlBleez#50', 'wlCarol#51', 'vulnerability#80', 'punch#80']
      return now(s, x => playCard(x, 'p0', 'wlBloodRage#50'))
    },
    hints: {
      kind: 'answer', status: 'ready',
      advice: { win: 0.3, even: 0.25, vp: 4, made: 0, rows: [
        { move: { kind: 'pick', card: 'vulnerability#80' }, label: 'Devour Vulnerability', p: 0.62, spots: [{ at: 'pick', inst: 'vulnerability#80' }] },
        { move: { kind: 'pick', card: 'punch#80' }, label: 'Devour Punch', p: 0.27, spots: [{ at: 'pick', inst: 'punch#80' }] },
        { move: { kind: 'stop' }, label: 'Devour none', p: 0.11, spots: [{ at: 'stop', how: 'skip' }] },
      ] },
    },
    hintWhy: { row: 0, lines: [null, null, null] },
    steps: [],
  },
  {
    id: 'why', title: '144 · Base set: “Why?” on a hint, live', me: 'p0',
    note: 'The base Champion’s hints with “Why?”: once the Power figures are in, tap a choice. The rows give way to it against another, with the Power difference, and in blue what the Champion would play or buy next (“…” for a moment while it works it out). Tap it, or play a card, to go back to the choices.',
    build: () => { const s = power(table(), 3); s.champHints = true; P(s, 'p0').discard = ['punch#81', 'robin#81']; return s },
    steps: [],
  },
  {
    id: 'wl-review', title: '145 · War of Light: the game review', me: 'p0',
    note: 'For the look only (seeded). The end screen has YOUR GAME · 3 mistakes · REVIEW ›, a strip in the hints’ look with a sparkline of your win chance. Tap it: everyone’s win chance over the game (yours in ink; tap the chart to read a turn), THE TURN where your chance fell most, your three biggest mistakes as numbered dots and cards (what you did, what the Champion would have, what it cost), and a row of your grades.',
    build: () => reviewEnd(wlTable(), true, true),
    seed: s => { seedReview(s, reviewMarks(s, true)); seedOdds(s, reviewOdds(s)) },
    steps: [],
  },
  {
    id: 'review', title: '146 · Base set: the game review', me: 'p0',
    note: 'The same review on the base set’s end screen, seeded.',
    build: () => reviewEnd(table(), true, true),
    seed: s => { seedReview(s, reviewMarks(s, true)); seedOdds(s, reviewOdds(s)) },
    steps: [],
  },
  {
    id: 'wl-review-clean', title: '147 · War of Light: the game review, no mistakes', me: 'p0',
    note: 'Seeded with only good marks: the strip says No mistakes, the review says No mistakes found, with the grade counts and the chart.',
    build: () => reviewEnd(wlTable(), true, false),
    seed: s => { seedReview(s, reviewMarks(s, false)); seedOdds(s, reviewOdds(s)) },
    steps: [],
  },
  {
    id: 'wl-review-hints', title: '148 · War of Light: the game review with hints only', me: 'p0',
    note: 'The hints on, the grades off: the strip says Win chance, and the review is the chart alone.',
    build: () => reviewEnd(wlTable(), false, true),
    seed: s => seedOdds(s, reviewOdds(s)),
    steps: [],
  },
  // ── The full log, and reviews kept for the history (2026-12-03) ──
  {
    id: 'wl-fulllog', title: '149 · War of Light: the LOG holds the whole game', me: 'p0',
    note: 'Ten rounds have been played; the room keeps only its last 120 log entries, but this phone kept them all. Open the LOG: the newest 30 turns, then SHOW 11 EARLIER TURNS at the foot brings back the rest, down to round 1.',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hand = [...WL_PLAIN_HAND]
      const log = labLog(s.seatOrder, { rounds: 10, wol: true, current: 'p0' })
      s.log = log.slice(-120)
      s.logCount = log[log.length - 1].n
      s.turnCount = 10 * s.seatOrder.length + 1
      return s
    },
    seed: s => seedFullLog(s, labLog(s.seatOrder, { rounds: 10, wol: true, current: 'p0' })),
    steps: [],
  },
  {
    id: 'review-numbers', title: '150 · Base set: every game reviewed', me: 'p0',
    note: 'No hints, no grades: the end screen still has YOUR GAME · Full log · REVIEW ›, with your Power as the sparkline. The review is GAME IN NUMBERS: everyone’s Power by round (tap the chart to read a round), your best turn, the Super-Villains each player beat and the cards each bought. Full log › opens the whole game.',
    build: () => withLabLog(reviewEnd(table(), false, false)),
    seed: s => seedFullLog(s, labLog(s.seatOrder, { rounds: REVIEW_ROUNDS, ended: true })),
    steps: [],
  },
  {
    id: 'wl-review-log', title: '151 · War of Light: the review’s full log, with grades', me: 'p0',
    note: 'The review as before, with GAME IN NUMBERS under the mistakes. Tap Full log ›: the whole game newest first, your move grades on your cards and turn headings (a ? on a buy, ?? on a turn ended early).',
    build: () => withLabLog(reviewEnd(wlTable(), true, true), true),
    seed: s => {
      const log = labLog(s.seatOrder, { rounds: REVIEW_ROUNDS, wol: true, ended: true })
      seedReview(s, marksOnLog(reviewMarks(s, true), log, 'p0')); seedOdds(s, reviewOdds(s)); seedFullLog(s, log)
    },
    steps: [],
  },
  {
    id: 'review-steps', title: '152 · Base set: the log turn by turn', me: 'p0',
    note: 'Hints on (so there is a win-chance chart). Open the review, Full log ›, then TURN BY TURN: the first turn under the chart with its place marked; ‹ Prev and NEXT › step through, and tapping the chart jumps to the turn there.',
    build: () => withLabLog(reviewEnd(table(), false, true)),
    seed: s => { seedOdds(s, reviewOdds(s)); seedFullLog(s, labLog(s.seatOrder, { rounds: REVIEW_ROUNDS, ended: true })) },
    steps: [],
  },
  {
    id: 'wl-review-late', title: '153 · War of Light: a phone that joined late', me: 'p0',
    note: 'This phone saw the game from round 4 (a reload on another phone, or joining late). The numbers start at round 4, and the full log ends with “This phone saw the game from round 4.”',
    build: () => withLabLog(reviewEnd(wlTable(), false, false), true, 60),
    seed: s => {
      const log = labLog(s.seatOrder, { rounds: REVIEW_ROUNDS, wol: true, ended: true })
      const from = log.find(e => e.kind === 'turn' && e.count === 3 * s.seatOrder.length + 1)!.n
      seedFullLog(s, log.filter(e => e.n >= from))
    },
    steps: [],
  },

  // ── The card lookup: a card's keywords and rulings (2026-12-03) ──
  {
    id: 'lookup', title: '154 · Base set: a Line-Up card’s rulings', me: 'p0', view: 'rack',
    note: 'X-Ray Vision read in full from the Line-Up with its rulings sheet up: ON THIS CARD (Foe), then HOW IT PLAYS HERE (the borrowed X-Ray Vision ruling, Undo). ✕ or the dark above closes it; the RULINGS pill at the top, beside ← Back, opens it again. Back to the rack, then hold a Line-Up card (or the Kick, or the Super-Villain) for half a second: it opens with the sheet up. Open the LOG and hold a row with a card: the same.',
    build: () => playedLog(table()),
    zoom: { inst: 'xRayVision#50', from: 'lineUp', index: 1, rulings: true },
    steps: [],
  },
  {
    id: 'wl-lookup', title: '155 · War of Light: a Line-Up card’s rulings', me: 'p0', view: 'rack',
    note: 'Red Lantern Ring read in full with its rulings up: Dredge and Tithe explained as War of Light plays them, with their rulings (no Dredge on a short deck, a borrowed card counts only in its owner’s Crypt). Close it, then hold any Line-Up card, the 1 VP stack or Nekron: each opens with its sheet up (Nekron: Super-Villain, Resurrect, While on top, Trophy or Weapon, and his Open Graves rulings).',
    build: () => playedLog(wlTable(), true),
    zoom: { inst: 'wlRedRing#50', from: 'lineUp', index: 2, rulings: true },
    steps: [],
  },

  // ── Solo challenges: the ladders and the day's deal (docs/games/dc.md). The lab keeps its own pretend badges. ──
  {
    id: 'solo-lobby', title: '156 · Lobby: SOLO CHALLENGES', me: 'p0', listing: 'off',
    note: 'You alone at the table: SOLO CHALLENGES sits between the seats and THE GAME, with TODAY’S DEAL · NEW and ★ 0/12. Tap it: the sheet rises with today’s deal and a fresh ladder (rung 1 open, the rest locked). Tap a rung: PLAY RUNG 1 › in the tray. Add a bot to a seat: the card stays; nothing changes until a second person joins.',
    seed: () => seedLabChallenges(ladderOf([]), null),
    build: () => soloLobby(), steps: [],
  },
  {
    id: 'solo-ladder', title: '157 · Challenges: the base ladder part-cleared', me: 'p0', listing: 'off',
    note: 'The sheet open on the base set’s ladder: rungs 1 and 2 cleared (gold ✓, CLEARED stamps), rung 3 open with its number and 2 tries, 4–6 locked with a padlock. Today’s deal not played yet. Switch to WAR OF LIGHT: rung 1 open, the rest locked.',
    seed: () => { seedLabChallenges(ladderOf(['base-1', 'base-2'], { 'base-3': 2 }), null); openChallengesOnLobby() },
    build: () => soloLobby(), steps: [],
  },
  {
    id: 'solo-done', title: '158 · Challenges: War of Light cleared, today’s deal played', me: 'p0', listing: 'off',
    note: 'All six War of Light badges and the gold banner ★ WAR OF LIGHT LADDER CLEARED ★. Today’s deal reads “Won by 7 · 34–27 VP · Compare in You → Leaderboards” with a PLAYED stamp, and can’t be picked again. The lobby card behind says TODAY’S DEAL ✓ and ★ 6/12.',
    seed: () => {
      const key = dayKey(Date.now())
      seedLabChallenges(ladderOf(['wol-1', 'wol-2', 'wol-3', 'wol-4', 'wol-5', 'wol-6']), { v: 1, key, set: dailySet(key), room: 'KQZD42', ranked: true, res: 'w', vp: 34, opp: 27 })
      openChallengesOnLobby()
    },
    build: () => soloLobby(true), steps: [],
  },
  {
    id: 'solo-rung5', title: '159 · In game: rung 5 against the Champion', me: 'p0',
    note: 'The base set’s rung 5, a fixed deal: you (Superman) and The Champion (Wonder Woman), two seats. The game looks as it always does; the challenge is only a stamp on the room.',
    build: () => soloRung('base-5'), steps: [],
  },
  {
    id: 'solo-cleared', title: '160 · End: a rung cleared', me: 'p0',
    note: 'You beat Master on rung 3: RUNG 3 CLEARED ★ with the gold badge, “31–24 VP against Master · rung 4 is open”, above YOUR GAME. The tray: Close room and NEXT RUNG ›, which deals rung 4 (you play Green Lantern) at once.',
    seed: () => seedLabChallenges(ladderOf(['base-1', 'base-2']), null),
    build: () => soloEnd(soloRung('base-3'), true), steps: [],
  },
  {
    id: 'solo-lost', title: '161 · End: a rung not yet', me: 'p0',
    note: 'Master won rung 3: RUNG 3 · NOT YET with the open badge, “Lost by 7 · 24–31 VP · try again, the same deal”. The tray: Close room and TRY AGAIN, which deals the same cards again.',
    seed: () => seedLabChallenges(ladderOf(['base-1', 'base-2']), null),
    build: () => soloEnd(soloRung('base-3'), false), steps: [],
  },
  {
    id: 'solo-daily', title: '162 · End: today’s deal won', me: 'p0',
    note: 'Today’s deal against the Champion, won 34–27: TODAY’S DEAL · WON BY 7 and “Compare in You → Leaderboards → DC”. The tray: Close room and BACK TO LOBBY, which opens the challenges sheet there with the deal marked played.',
    seed: () => seedLabChallenges(ladderOf([]), null),
    build: () => {
      const key = dayKey(Date.now())
      const s = dealDaily(challengeLobby(soloLobby(dailySet(key) === 'wol'), 'p0', dailySet(key), 'champion') as DcState, key, true) as DcState
      return soloEnd(s, true, 34, 27)
    },
    steps: [],
  },
  {
    id: 'play-several', title: '163 · Play several: three cards picked', me: 'p0',
    pickPlay: { order: ['watchtower#51', 'kidFlash#51', 'penguin#51'] },
    note: 'PLAY SEVERAL pressed and three cards tapped: The Watchtower 1, Kid Flash 2, The Penguin 3, each with a gold number and frame. Tap Kid Flash: it comes out and The Penguin becomes 2. Cancel leaves the hand as it was; CONFIRM · 3 plays them in that order and stops for The Penguin\'s question.',
    build: () => { const s = table(); P(s, 'p0').hand = ['punch#50', 'kick#50', 'kidFlash#51', 'penguin#51', 'vulnerability#50', 'watchtower#51']; return s },
    steps: [],
  },
  {
    id: 'wl-play-several', title: '164 · War of Light: Play several, three cards picked', me: 'p0',
    pickPlay: { order: ['wlCarol#51', 'punch#80', 'wlSapphireRing#50'] },
    note: 'War of Light, PLAY SEVERAL pressed: Carol Ferris 1, the Punch 2, the Sapphire Ring 3. Tap a numbered card to take it out; CONFIRM · 3 plays them in that order.',
    build: () => {
      const s = wlTable()
      P(s, 'p0').hero = 'wlhStarSapphire'
      P(s, 'p0').hand = ['wlCarol#51', 'wlSapphireRing#50', 'punch#80', 'vulnerability#80', 'kick#80']
      return s
    },
    steps: [],
  },
  {
    id: 'play-several-ask', title: '165 · Play several: paused on a card that asks', me: 'p0',
    pickPlay: { order: ['kick#50', 'kidFlash#50'], run: true },
    note: 'You picked The Penguin 1, the Kick 2, Kid Flash 3 and pressed CONFIRM: The Penguin has been played and asks you to discard two. The rest wait for your answer, then the Kick and Kid Flash play in that order. Discard the Kick and it is passed over: only Kid Flash plays.',
    build: () => { const s = table(); P(s, 'p0').hand = ['penguin#51', 'punch#50', 'kick#50', 'vulnerability#50', 'kidFlash#50']; return playCard(s, 'p0', 'penguin#51') as DcState },
    steps: [],
  },
  // ── Saltroad (docs/games/dc-saltroad.md): our own world on the War of Light engine, a prototype ──
  {
    id: 'sr-lobby', title: '170 · Saltroad: the lobby', me: 'p0', listing: 'on',
    note: 'THE GAME card says SALTROAD · PROTOTYPE and MASTER DRAFT. CHANGE ›: the SALTROAD row (in Legion of Doom’s old Coming soon place) is ticked, War of Light is not, and Champion hints and Move grades are gone.',
    build: () => lobbyOf({ saltroad: true }), steps: [],
  },
  {
    id: 'sr-table', title: '171 · Saltroad: your turn, the Caravan and the Reserve', me: 'p0',
    note: 'Sand and bone, indigo ink, gold. The burst says WATER. Your Master’s place shows VOW n/N and your Omens (◉5); tap it for the Vow. Two Caravan cards in ON (one with 2 Water cached). TAP: INSCRIBE (3 and 5 Omens) and RESERVE for The Great Caravan. Tap Well-Mason in hand: PLAY IT and HITCH INTO YOUR CARAVAN; Caravanserai Gate is Caravan only (HITCH, no PLAY). Tap a Bazaar card: Back, RESERVE and BUY in the bottom bar. Tap the Calamity: its Omen toll and the next Calamity.',
    build: () => srTable(), steps: [],
  },
  {
    id: 'sr-hitch', title: '172 · Saltroad: hitch a card into your Caravan', me: 'p0',
    note: 'Well-Mason leaves your hand and joins your Caravan: a new pill in ON, a camel slot fills in your Master’s place (camels row under the Omen chip), HITCH in the log. If your Vow counts hitches or the Caravan, its meter moves too.',
    build: () => srTable(),
    steps: [{ wait: 1400, run: s => activateDcAbility(s, 'p0', 'sr:hitch:srWellMason#90') }],
  },
  {
    id: 'sr-caravan-full', title: '173 · Saltroad: the Caravan is full, send one away', me: 'p0',
    note: 'Every camel slot is full before the step. Hitching Well-Mason puts the Caravan over its camels: the sheet asks you to SEND AWAY one of its cards (to your discard pile). Check the camel row (all filled, gold) and that the choice sheet fits at 375.',
    build: () => {
      const s = srTable()
      const p = P(s, 'p0')
      for (let i = 91; caravanOf(s, 'p0').length < camelsOf(s, 'p0') && i < 99; i++) p.locations = [...p.locations, `srStrongbox#${i}`]
      return s
    },
    steps: [{ wait: 1400, run: s => activateDcAbility(s, 'p0', 'sr:hitch:srWellMason#90') }],
  },
  {
    id: 'sr-vow-progress', title: '174 · Saltroad: Vows locked and kept', me: 'p0',
    note: 'Your Master’s place: LOCKED, its pips part filled and n / N, the same count as the Master read in full (its head HOUSE · VOW n / N, its button VOW n OF N). Every seat shows its Master as a House-coloured disc with their initials. The seat chips: a dashed Vow badge with a lock in House colour for a locked Vow; Sam’s Vow is kept (a filled badge with the sun-disc, his Boon in play) and each seat shows its Legend chip in place of the crown.',
    build: () => {
      const s = srTable()
      const me = masterOf('p0', s)
      if (me) P(s, 'p0').srVow = Math.max(1, me.vow.n - 1)
      const sam = masterOf('p1', s)
      const p1 = P(s, 'p1')
      if (sam) { p1.srVow = sam.vow.n; p1.srVowKept = true; p1.locations = [...p1.locations, `${sam.cmd}#p1`] }
      p1.srInscribed = 3
      return s
    },
    steps: [],
  },
  {
    id: 'sr-inscribe', title: '175 · Saltroad: Inscribe Omens for Legend', me: 'p0',
    note: 'You have 5 Omens: TAP shows INSCRIBE for the tiers you can pay (3 Omens → 1 Legend, 5 → 2). The step Inscribes the first: Omens drop to 2 on the Master’s place chip, your Legend chip goes up by 1, and INSCRIBE is gone for the turn.',
    build: () => srTable(),
    steps: [{ wait: 1400, run: s => activateDcAbility(s, 'p0', 'sr:inscribe:1') }],
  },
  {
    id: 'sr-reserve', title: '176 · Saltroad: a Bazaar card into the Reserve', me: 'p0',
    note: 'The step sets the first Bazaar card aside in your Reserve, free (its slot refills from the Road). TAP now holds two Reserve pills (the card’s House glyph in its House colour, its name cut short as the bar fills, its price), first, then the INSCRIBE tiers (an Omen eye and 3→1, 5→2): at 375 wide every pill fits without scrolling the bar sideways. Tap one: BUY FOR n, or how much more Water it needs.',
    build: () => srTable(),
    steps: [{ wait: 1400, run: s => { const c = s.lineUp.find(Boolean); return c ? activateDcAbility(s, 'p0', 'sr:reserve:' + c) : null } }],
  },
  {
    id: 'sr-toll', title: '177 · Saltroad: a Calamity and its Omen toll', me: 'p0',
    note: 'The Calamity read in full: night throughout (bar, art pane with a gold eye, body in bone words, gold meta, the gold frame), CALAMITY · n LEGEND in its head, its Omen toll, and the RULINGS pill at the top (Calamity, While risen, Rising, Omen, with the trophy-or-weapon rule). The Sphinx banner under the seats is night and gold too. You are one Omen short of the toll: the Master’s place shows it. Close it: the Calamity stack on the table has the same night face.',
    zoom: { inst: 'srcGhulrath#0', from: 'superVillain' },
    build: () => {
      const s = srTable()
      s.superVillains = ['srcGhulrath#0', ...s.superVillains.filter(v => !v.startsWith('srcGhulrath')).slice(1)]
      s.svFaceUp = true
      P(s, 'p0').srOmen = Math.max(0, srToll(s, s.superVillains[0]) - 1)
      return s
    },
    steps: [],
  },
  {
    id: 'sr-lookup', title: '178 · Saltroad: a card’s keywords in its rulings', me: 'p0', view: 'rack',
    note: 'Mirage Pyre read in full with its rulings up: Mirage and Offer explained in Saltroad’s own words (no Attack, Crypt or Line-Up), with the Mirage and Offer rulings. The card face has no RULINGS line: the pill sits at the top beside ← Back. Close the sheet and tap the pill: it opens again. Hold any Bazaar card or the Calamity for half a second: each opens with its sheet up.',
    build: () => { const s = srTable(); s.lineUp[1] = 'srMiragePyre#90'; return s },
    zoom: { inst: 'srMiragePyre#90', from: 'lineUp', index: 1, rulings: true },
    steps: [],
  },
  // ── Lantern Forge (docs/games/dc-war-of-light-forge.md): War of Light as an engine builder, a prototype ──
  {
    id: 'wl-forge-lobby', title: '179 · Lantern Forge: the lobby', me: 'p0', listing: 'on',
    note: 'THE GAME card says LANTERN FORGE · PROTOTYPE. CHANGE ›: under WAR OF LIGHT the LANTERN FORGE row is ticked (Blackest Night, Saltroad and Lantern Ages are not), the hero draft is on, and Champion hints and Move grades are gone.',
    build: () => lobbyOf({ forge: true }), steps: [],
  },
  {
    id: 'wl-balanced-table', title: '184 · War of Light Balanced: your Battery, Will and the commanders', me: 'p0',
    note: 'Balanced rework: the Battery above the bars is your three Construct slots (two filled, one empty), your Locations as chips under it, your Will (green chip, 0-10) and the crown that opens the COMMANDERS sheet: all twelve, each with its unlock ("MADNESS 2/4"), CALL live only when unlocked and paid for. Every seat shows its Will on its token. Tap Arisia: PLAIN · +2 POWER vs SPEND 3 WILL · +4 POWER, DRAW A CARD.',
    build: () => wlbTable(), steps: [],
  },
  {
    id: 'wl-balanced-full', title: '185 · War of Light Balanced: the Battery is full, a 4th Construct', me: 'p0',
    note: 'Three Constructs in the Battery. Playing a 4th asks which of the three to DESTROY (they show as cards); it goes to your Crypt and you gain Will.',
    build: () => { const s = wlbTable(); const p = P(s, 'p0'); p.locations = [...p.locations.filter(l => !/^wlOdym|^wlHopeLantern/.test(l)), 'wlOdym#60', 'wlHopeLantern#60', 'wlFatalDevotion#60']; p.hand = ['wlBookOfLife#60', ...p.hand]; return s },
    steps: [{ wait: 800, run: s => playCard(s, 'p0', 'wlBookOfLife#60') ?? s }],
  },
  {
    id: 'wl-balanced-modes', title: '186 · War of Light Balanced: PLAIN or SPEND WILL', me: 'p0',
    note: 'Arisia asks how to play: the two options each say what they give.',
    build: () => wlbTable(),
    steps: [{ wait: 800, run: s => playCard(s, 'p0', 'wlCarol#60') ?? s }],
  },
  {
    id: 'wlb-watch', title: '207 · Emerald Dawn: watching someone else’s turn', me: 'p0',
    note: 'Sam’s turn, your phone: no NAME’S TURN header and no rack label; the gold capsule on the top strip pulses and the other seats dim. Check the rack fills the room at 430, 390 and 375.',
    build: () => { const s = wlbTable(); s.turn = { ...s.turn!, pid: 'p1', power: 4 }; return s }, steps: [],
  },
  {
    id: 'wlb-rings', title: '209 · Emerald Dawn: the seat rings before a commander', me: 'p0',
    note: 'No commander is called yet, so no letters: each disc is a ring of the colours that player is collecting (Priya mostly red with some blue, Sam all blue, Jo nothing yet: an empty ring), a lantern in the middle in their leading colour. Check them on the strip at 430, 390 and 375, and that the active seat still pulses.',
    build: () => { const s = wlbTable(); P(s, 'p0').hero = ''; P(s, 'p1').discard = [...P(s, 'p1').discard, 'wlRedRing#81', 'wlBloodRage#82', 'wlBlueRing#83']; P(s, 'p2').discard = [...P(s, 'p2').discard, 'wlBlueRing#84', 'wlDove#85']; return s }, steps: [],
  },
  {
    id: 'wl-balanced-lobby', title: '206 · Emerald Dawn: the lobby', me: 'p0', listing: 'on',
    note: 'EMERALD DAWN is its own row beside WAR OF LIGHT in the DC lobby (ticked here); the game card says EMERALD DAWN, there is no commander draft and no Ages or Forge sub-row. Open CHANGE ›.',
    build: () => lobbyOf({ balanced: true }), steps: [],
  },
  {
    id: 'wlb-intro', title: '210 · Emerald Dawn: the opening', me: 'p0',
    note: 'Plays by itself when this situation loads (press Run or pick it again to replay): about 3.8 s: nine lights ring up, EMERALD DAWN rises, the seat rings fly in with names, FIRST UP names the first player. Tap to skip. Reduced motion shows it still for a moment. In a real game it plays once, for a phone that stood in the lobby.',
    build: () => wlbTable(), steps: [], intro: true,
  },
  {
    id: 'wlb-hints', title: '226 · Emerald Dawn: Champion hints from its own Champion', me: 'p0',
    note: 'Decision 656. CHAMPION HINTS on in an Emerald Dawn room: the strip above the bottom bar comes from Emerald Dawn’s own Champion (G12 and on, whichever is shipped), not War of Light’s: its guess at your Power this turn, your VP, its top three moves with how strongly it favours each and the Power each leads to, and the win-chance bar on each seat. The first one waits while it warms up.',
    build: () => { const s = wlbTable(); s.champHints = true; return s }, steps: [],
  },
  {
    id: 'wlb-cine-defeat', title: '211 · Emerald Dawn: a villain is beaten', me: 'p0',
    note: 'You pay for Lobo: the original defeat screen plays.',
    build: () => { const s = wlbVillainTable('wlbSvLobo#0'); s.wlbReign = 0; s.turn!.power = 14; return s },
    steps: [{ wait: 700, run: s => buyCard(s, 'p0', { from: 'superVillain' }) }],
  },
  {
    id: 'wlb-cine-chain', title: '212 · Emerald Dawn: beaten, then the next rises', me: 'p0',
    note: 'The defeat plays, then you end the turn and the next villain turns over on the original reveal screen.',
    build: () => { const s = wlbVillainTable('wlbSvLobo#0'); s.wlbReign = 0; s.turn!.power = 14; const p = P(s, 'p0'); p.locations = p.locations.filter(l => !/^wlHopeLantern/.test(l)); p.hand = ['punch#61', 'punch#62', 'punch#63']; p.discard = ['punch#64', 'punch#65']; return s },
    steps: [{ wait: 700, run: s => buyCard(s, 'p0', { from: 'superVillain' }) }, end('p0', 3200)],
  },
  {
    id: 'wlb-cine-call', title: '213 · Emerald Dawn: a commander answers', me: 'p0',
    note: 'Karu-Sil is called: the original call screen plays.',
    build: () => { const s = wlbVillainTable('wlbSvLobo#0'); s.turn!.power = 9; const p = P(s, 'p0'); p.discard = [...p.discard, 'punch#71', 'punch#72', 'vulnerability#73', 'wlcSinestro#9', 'wlbSvLobo#7', 'wlbSvLobo#8', 'wlbSvLobo#9']; p.deck = [...p.deck, 'punch#74', 'punch#75']; p.wlbDid = { madness: 1 }; return s },
    steps: [{ wait: 900, run: s => activateDcAbility(s, 'p0', 'call:wlcPsychoPirate#p0') ?? s }],
  },
  {
    id: 'wlb-recall', title: '215 · Emerald Dawn: Recall, pick a card from your pile', me: 'p0',
    note: 'You end the turn and Recall asks which cards in your pile come back to your hand: a green ground with a ★ RECALL ribbon, bigger cards, "from your pile" on the empty place and a pill to look at your deck.',
    build: () => { const s = wlbTable(); const p = P(s, 'p0'); p.hand = []; p.discard = ['wlBlueRing#61', 'wlHopeFlare#61', 'wlRisingHope#61', 'punch#60', 'wlArkillo#60']; p.locations = [...p.locations, 'wlOdym#61']; return s },
    steps: [end('p0', 800)],
  },
  {
    id: 'wlb-surveil', title: '216 · Emerald Dawn: Surveil 2', me: 'p0',
    note: 'Blue Ring: Surveil 2 shows the top two cards of your deck: keep or send each away.',
    build: () => wlbTable(),
    steps: [{ wait: 800, run: s => playCard(s, 'p0', 'wlBlueRing#60') ?? s }],
  },
  {
    id: 'wlb-resurrect', title: '217 · Emerald Dawn: Resurrect from any Crypt', me: 'p0',
    note: 'Swamp Thing: Resurrect 3. Every Crypt shows on its own stone; pick one card costing 3 or less to put on top of your deck. Green newsroom ground with a ★ RESURRECT ribbon.',
    build: () => { const s = wlbTable(); const p = P(s, 'p0'); p.hand = ['wlSwampThing#61', ...p.hand]; p.crypt = ['wlArkillo#62', 'punch#62', 'wlKryb#62']; P(s, 'p1').crypt = ['wlCocoon#63', 'wlDove#63', 'wlBloodRage#63']; return s },
    steps: [{ wait: 800, run: s => playCard(s, 'p0', 'wlSwampThing#61') ?? s }],
  },
  {
    id: 'wlb-incoming', title: '218 · Emerald Dawn: INCOMING! (cinematic)', me: 'p0',
    note: 'Sam plays Bane on the Emerald Dawn table: the red takeover keeps its layout, now with the vignette, dot screen, black ribbons (INCOMING / EMERALD DAWN) and a glowing headline. Tap BLOCK on the Lasso, or TAKE IT.',
    build: () => { const s = wlbTable(); s.turn = { ...s.turn!, pid: 'p1' }; P(s, 'p1').hand = ['bane#51']; P(s, 'p0').hand = ['punch#50', 'kick#50', 'lassoOfTruth#51', 'superSpeed#51']; return s },
    steps: [play('p1', 'bane#51', 500)],
  },
  {
    id: 'wlb-avoided', title: '219 · Emerald Dawn: NOT A SCRATCH! (avoided)', me: 'p0',
    note: 'Sam plays Bane and your deck, discard and hand are empty: TAKE IT, then the avoided screen in steel blue: a starburst behind NOT A SCRATCH!, the Attack stamped AVOIDED, bigger covers, black ribbons AVOIDED / NO EFFECT.',
    build: () => { const s = wlbTable(); s.turn = { ...s.turn!, pid: 'p1' }; P(s, 'p1').hand = ['poisonIvy#51']; P(s, 'p0').hand = ['punch#50', 'kick#50']; P(s, 'p0').deck = []; P(s, 'p0').discard = []; return s },
    steps: [play('p1', 'poisonIvy#51', 500)],
  },
  {
    id: 'wlb-hit', title: '220 · Emerald Dawn: what happened to you (hit)', me: 'p0',
    note: 'Sam plays Poison Ivy and your top card is a Punch: TAKE IT, then the news sheet: a taller header with the attacking card bigger, the ribbons WHAT HAPPENED TO YOU, the dot screen and vignette, then the rows.',
    build: () => { const s = wlbTable(); s.turn = { ...s.turn!, pid: 'p1' }; P(s, 'p1').hand = ['poisonIvy#51']; P(s, 'p0').hand = ['kick#50', 'vulnerability#50']; P(s, 'p0').deck = ['punch#61', ...P(s, 'p0').deck]; return s },
    steps: [play('p1', 'poisonIvy#51', 500)],
  },
  {
    id: 'wlb-shown', title: '221 · Emerald Dawn: hands shown, then the news', me: 'p0',
    note: 'Sam ends his turn and Sinestro appears: take it, HANDS SHOWN! on the green ground with its ribbon, then YOU REVEALED! as news.',
    build: () => { const s = wlbTable(); s.turn = { ...s.turn!, pid: 'p1' }; s.superVillains = ['sinestro#0', 'darkseid#0']; s.svFaceUp = false; P(s, 'p1').hand = ['punch#51']; P(s, 'p0').hand = ['punch#50', 'kick#50', 'vulnerability#50']; return s },
    steps: [end('p1', 700)],
  },
  {
    id: 'wlb-topcard', title: '222 · Emerald Dawn: TOP CARD! then your card played', me: 'p0',
    note: 'Sam plays X-Ray Vision: TOP CARD! on the green ground, OK, then YOUR CARD PLAYED! as news.',
    build: () => { const s = wlbTable(); s.turn = { ...s.turn!, pid: 'p1' }; P(s, 'p1').hand = ['xRayVision#51', 'punch#51']; P(s, 'p0').deck.unshift('kick#58'); return s },
    steps: [{ wait: 500, run: s => { const a = playCard(s, 'p1', 'xRayVision#51'); return a && answerDc(a, 'p1', { cards: ['kick#58'] }) } }],
  },
  {
    id: 'wlb-reveal-confirmed', title: '223 · Emerald Dawn: a Super-Villain appears, then CONFIRMED', me: 'p0',
    note: 'Jo ends her turn with Darkseid waiting: the reveal, then pick (discard two or show a Villain). Answer it: CONFIRMED on the green ground with its ribbon, waiting for the others.',
    build: () => { const s = wlbTable(); s.turn = { ...s.turn!, pid: 'p3' }; s.svFaceUp = false; s.superVillains = ['darkseid#0', 'joker#0']; return s },
    steps: [end('p3', 500)],
  },
  {
    id: 'wlb-twoface', title: '224 · Emerald Dawn: Two-Face, even or odd', me: 'p0',
    note: 'Two-Face asks: the split coins now carry the vignette, dot screen, ribbon and a CALL IT! headline.',
    build: () => { const s = wlbTable(); P(s, 'p0').hand = ['twoFace#51', 'punch#50', 'kick#50']; return s },
    steps: [play('p0', 'twoFace#51', 400)],
  },
  {
    id: 'wlb-knock', title: '225 · Emerald Dawn: Relic, pick a card in play', me: 'p0',
    note: 'Relic asks which Ongoing or Location to discard: a charcoal DISCARD! band with a slot, ribbons, then the cards in play to pick from.',
    build: () => { const s = wlbTable(); P(s, 'p0').hand = ['wlSvRelic#50', 'punch#80']; P(s, 'p1').locations = [...P(s, 'p1').locations, 'wlQward#51']; P(s, 'p2').locations = [...P(s, 'p2').locations, 'wlLazarusPit#52']; return s },
    steps: [play('p0', 'wlSvRelic#50', 500)],
  },
  {
    id: 'wlb-crypts', title: '214 · Emerald Dawn: Crypt and Will under every seat', me: 'p0',
    note: 'Under each disc a plinth: the headstone and the Crypt number on the left, the Will as a ten-notch fill on the right (gold at 10). Here Crypts are 2, 0, 7 and 12 and Will 4, 0, 10 and 6. Check it reads at 375 and that LOG stays on screen.',
    build: () => { const s = wlbTable(); const cr = (n: number) => Array.from({ length: n }, (_, i) => 'wlDove#' + (100 + i)); s.seatOrder.forEach((id, i) => { P(s, id).crypt = cr([2, 0, 7, 12][i]); P(s, id).wlbWill = [4, 0, 10, 6][i] }); return s }, steps: [],
  },
  {
    id: 'wlb-ready', title: '208 · Emerald Dawn: what is ready to use', me: 'p0',
    note: 'Scarecrow in your Battery has its once-a-turn use ready: the slot breathes a gold ring and reads ● READY. Your Madness and Surveil meet a commander’s unlock, so the commanders button breathes too and says READY. Under reduced motion both keep a steady gold outline.',
    build: () => { const s = wlbTable(); const p = P(s, 'p0'); p.locations = ['wlScarecrow#61', ...p.locations.filter(l => !/^wlScarecrow/.test(l))]; p.wlbDid = { madness: 1, surveil: 1 }; return s }, steps: [],
  },
  {
    id: 'wlb-delve-card', title: '192 · War of Light Balanced: the Delve ladder', me: 'p0',
    note: 'Delve lines show as a ladder: the total cost to destroy in a red block, what it gives beside it. Tap a card to read it full size.',
    build: () => { const s = wlbTable(); P(s, 'p0').hand = ['wlBloodRage#60', 'wlAtrocitusFury#60', 'wlWrath#60', 'wlRazer#60', 'wlCarol#60']; s.lineUp = ['wlBleez#50', 'wlBloodPact#50', 'wlGuyRed#50', 'wlDexStarr#50', 'wlRageEternal#50']; return s }, steps: [],
  },
  // ── War of Light Balanced: the Super-Villains rework (2026-12-09): Menace, owned villains, the twelve new commanders ──
  {
    id: 'wlb-menace', title: '187 · War of Light Balanced: Menace on the Super-Villain', me: 'p0', view: 'rack',
    note: 'Lobo is on top and face up. His tile shows 15: 11 printed, +1 surcharge (gold: you have beaten one more than the fewest) and +3 Menace (red: the players still in, minus a turn at a time since he turned over). A gold MENACE +3 chip sits over the tile, and the banner under the player strip says "Your turn starts: Entomb 3", with the Menace box on its right. Tap the tile: the card says While on top, Owned and Beaten, with no First Appearance.',
    build: () => { const s = wlbVillainTable('wlbSvLobo#0'); s.wlbReign = 3; s.wlbSvPrice = 12; P(s, 'p0').wlBeat = 1; P(s, 'p0').wlTrophies = ['wlbSvKanjarRo#0']; s.turn!.power = 12; return s }, steps: [],
  },
  {
    id: 'wlb-owned', title: '188 · War of Light Balanced: your owned villains', me: 'p0',
    note: 'Four Super-Villains beaten, all in your Battery strip under the three slots: pills in the one row with your Locations, after a divider (corps colour, name, ★VP; Darkseid breathes a gold ring: his button is live). Owned Ranx makes the Battery hold 4 (two filled, two EMPTY). Darkseid is also in the TAP bar. Tap a pill to read the card: SUPER-VILLAIN · OWNED, OUTSIDE THE SLOTS, with its button under it. Open YOUR CARDS (menu): the Owned villains tab says "work every turn, outside the Battery’s slots; nothing can touch them", no weapon wording.',
    build: () => {
      const s = wlbVillainTable('wlbSvEclipso#0'); const p = P(s, 'p0')
      p.wlTrophies = ['wlbSvLobo#0', 'wlbSvDarkseid#0', 'wlbSvRanx#0', 'wlbSvCyborgSuperman#0']; p.wlBeat = 4
      p.locations = ['wlRageLantern#60', 'wlOdym#60', 'wlLazarusPit#60']
      s.wlbReign = 0; s.wlbSvPrice = 11; s.turn!.power = 6; return s
    }, steps: [],
  },
  {
    id: 'wlb-ranx', title: '189 · War of Light Balanced: Ranx on top, two slots', me: 'p0',
    note: 'Ranx the Sentient City is on top: the Battery shows 2 slots (BATT 2/2, gold: full), and a third Construct would ask which to destroy. The banner reads RANX · THE SENTIENT CITY, "Every Battery holds 2 Constructs, not 3", with MENACE +2. Check the two wide slots hold their names at 375.',
    build: () => { const s = wlbVillainTable('wlbSvRanx#0'); const p = P(s, 'p0'); p.locations = ['wlOdym#60', 'wlRageLantern#60', 'wlLazarusPit#60']; s.wlbReign = 2; s.wlbSvPrice = 12; return s }, steps: [],
  },
  {
    id: 'wlb-brainiac', title: '190 · War of Light Balanced: Brainiac’s bottle', me: 'p0', view: 'rack',
    note: 'Brainiac is on top with three cards bottled under him. The banner counts 3/4 BOTTLED (in place of Menace) and says "3 of 4 bottled under him · beat him to take them". The tile shows his price with the Menace badge and chip. Tap the banner to read him: the passive panel says the swept cards are his until he is beaten.',
    build: () => { const s = wlbVillainTable('wlbSvBrainiac#0'); s.wlbBottle = ['wlRedRing#71', 'wlSaintWalker#72', 'wlDexStarr#73']; s.wlbReign = 1; s.wlbSvPrice = 12; s.turn!.power = 9; return s }, steps: [],
  },
  {
    id: 'wlb-motion-call', title: '194 · War of Light Balanced: calling a commander clears your starters', me: 'p0',
    note: 'Karu-Sil is called: your Punches and Vulnerabilities fly out of the deck and discard pile into the commander and burn, under "N STARTERS CLEARED!", with its own sound.',
    build: () => { const s = wlbVillainTable('wlbSvLobo#0'); s.turn!.power = 9; const p = P(s, 'p0'); p.discard = [...p.discard, 'punch#71', 'punch#72', 'vulnerability#73', 'wlcSinestro#9', 'wlbSvLobo#7', 'wlbSvLobo#8', 'wlbSvLobo#9']; p.deck = [...p.deck, 'punch#74', 'punch#75']; p.wlbDid = { madness: 1 }; return s },
    steps: [{ wait: 900, run: s => activateDcAbility(s, 'p0', 'call:wlcPsychoPirate#p0') ?? s }],
  },
  {
    id: 'wlb-motion-construct', title: '195 · War of Light Balanced: a Construct built, then one knocked out', me: 'p0',
    note: 'Book of Life goes into the empty slot (the slot rings). The Battery is then full, so a 4th Construct asks which to destroy: that slot cracks.',
    build: () => { const s = wlbTable(); const p = P(s, 'p0'); p.locations = [...p.locations.filter(x => !/^wlOdym|^wlHopeLantern/.test(x)), 'wlOdym#60', 'wlHopeLantern#60']; p.hand = ['wlBookOfLife#60', 'wlFatalDevotion#60', ...p.hand]; return s },
    steps: [
      { wait: 900, run: s => playCard(s, 'p0', 'wlBookOfLife#60') ?? s }, answer('p0', [], 1400, 'build'),
      { wait: 1600, run: s => playCard(s, 'p0', 'wlFatalDevotion#60') ?? s }, answer('p0', [], 1400, 'build'), answer('p0', ['wlHopeLantern#60']),
    ],
  },
  {
    id: 'wlb-commanders', title: '191 · War of Light Balanced: the twelve new commanders', me: 'p0',
    note: 'The commanders sheet, open: two cards to a row, each colour’s 4 beside its 6. A card is its art, name and cost, then a checklist of what it asks (each line with its own pips, a tick when met) and one button: n TO GO, n MORE POWER or CALL. Scroll for all twelve; no name or line is cut. Tap the art to read the card.',
    build: () => { const s = wlbVillainTable('wlbSvLobo#0'); s.wlbReign = 2; s.wlbSvPrice = 12; s.turn!.power = 5; return s }, cmds: true, steps: [],
  },
  {
    id: 'wlb-commanders-ready', title: '193 · War of Light Balanced: a commander ready to call', me: 'p0',
    note: 'The same sheet with Karu-Sil’s unlock met (3 Villains, Madness set off once): it sorts to the top with a gold ring and a live CALL 4.',
    build: () => { const s = wlbVillainTable('wlbSvLobo#0'); s.turn!.power = 5; const p = s.players.p0; p.discard = [...(p.discard ?? []), 'wlcSinestro#9', 'wlbSvLobo#7', 'wlbSvLobo#8', 'wlbSvLobo#9']; p.wlbDid = { madness: 1, surveil: 1 }; return s }, cmds: true, steps: [],
  },
  {
    id: 'wl-forge-table', title: '180 · Lantern Forge: your turn, two cards charged', me: 'p0',
    note: 'Two Battery pills in ON (green, a battery mark): Veon and Yellow Central Battery. Tap Lyssa Drak in hand: her face ends with a green BATTERY line, and under it “Charged, it goes into your Battery (2 of 5)” and a dashed green CHARGE INTO YOUR BATTERY button; the bottom bar keeps PLAY IT. The RULINGS pill has Battery. (The ON bar scrolls sideways for the second pill at 375.)',
    build: () => fgTable(), steps: [],
  },
  {
    id: 'wl-forge-charge', title: '181 · Lantern Forge: charge a card', me: 'p0',
    note: 'Lyssa Drak leaves your hand for the Battery: a third green pill in ON (scroll the bar), no Power for her effect, and Veon’s line goes off (+2 Power, its pill lit “✓ went off”). The log says CHARGE.',
    build: () => fgTable(),
    steps: [{ wait: 1400, run: s => activateDcAbility(s, 'p0', 'fg:charge:wlLyssa#90') }],
  },
  {
    id: 'wl-forge-discharge', title: '182 · Lantern Forge: a full Battery, discharge one', me: 'p0',
    note: 'The Battery holds 5 (4, and one for Yellow Central Battery) and is full before the step. Charging Lyssa Drak asks you to DISCHARGE one of the six: check the sheet fits at 375, and the button in the zoom read CHARGE · DISCHARGE ONE before the step.',
    build: () => { const s = fgTable(); P(s, 'p0').wlBattery = [...(P(s, 'p0').wlBattery ?? []), 'wlFearGas#91', 'wlKryb#91', 'wlDespotellis#91']; return s },
    steps: [{ wait: 1400, run: s => activateDcAbility(s, 'p0', 'fg:charge:wlLyssa#90') }],
  },
  {
    id: 'wl-forge-zoom', title: '183 · Lantern Forge: a card’s Battery line read in full', me: 'p0', view: 'rack',
    note: 'Lyssa Drak in the Line-Up read in full with its rulings up: the green BATTERY line at the foot of the face, and the Battery ruling (charge, 4 slots, discharge, once a turn).',
    build: () => { const s = fgTable(); s.lineUp[1] = 'wlLyssa#91'; return s },
    zoom: { inst: 'wlLyssa#91', from: 'lineUp', index: 1, rulings: true },
    steps: [],
  },
  // ── Lantern Ages (docs/games/wol-ages.md): War of Light drafted from three Ages' structures ──
  {
    id: 'ages-start', title: '166 · Lantern Ages: Age I, your first turn', me: 'p0', view: 'rack',
    note: 'The structure in place of the Line-Up: the bottom row face up and open (gold ring when you can afford it), the row above face down, the row above that face up but covered (dimmed). The header says AGE I, how many cards are left and your takes (0/2). The dashed NEXT OUT tab marks the card that erodes if nothing leaves the structure this turn. Tap a covered card: it says how many cards are on it.',
    build: () => power(agesTable(4), 7), steps: [],
  },
  {
    id: 'ages-flip', title: '167 · Lantern Ages: two takes, a card flips', me: 'p0', view: 'rack',
    note: 'You buy the two leftmost cards of the bottom row: the face-down card they covered turns face up and opens (a FLIP in the log). Your takes read 2/2 and every open card dims: no third take. Salvage (on an open card, +2 Power) is a take too.',
    build: () => power(agesTable(3), 20),
    steps: [
      { wait: 1200, run: s => buyCard(s, 'p0', { from: 'lineUp', inst: agesBottom(s)[0] }) },
      { wait: 1400, run: s => buyCard(s, 'p0', { from: 'lineUp', inst: agesBottom(s)[0] }) },
    ],
  },
  {
    id: 'ages-5p-age3', title: '168 · Lantern Ages: five players, Age III begins', me: 'p0', view: 'rack',
    note: 'Five at the table, played on to Age III (its shape 5-4-5-4-5-6, the widest structure): the header\'s AGE III and its BEGINS pill. The cards are the big ones now. Check the six-wide bottom row fits at 375 wide.',
    build: () => agesAt(5, 3), steps: [],
  },
  {
    id: 'ages-watch', title: '169 · Lantern Ages: watch Sam salvage and buy', me: 'p0', view: 'rack',
    note: 'Seen from You. Sam salvages an open card (destroyed, +2 Power to Sam), then buys another: both leave the structure, the cards above open, and the log says so.',
    build: () => { const s = agesTable(4); s.turn = { ...s.turn!, pid: 'p1', power: 8 }; s.log = [...s.log, { n: s.logCount + 1, kind: 'turn', by: 'p1' }]; s.logCount += 1; return s },
    steps: [
      { wait: 1200, run: s => activateDcAbility(s, 'p1', `salvage:${agesBottom(s)[2]}`) },
      { wait: 1400, run: s => buyCard(s, 'p1', { from: 'lineUp', inst: agesBottom(s)[0] }) },
    ],
  },
  // ── Watching (decision 637): a spectator sees the real screens of the seat whose turn it is, and writes nothing ──
  {
    id: 'watcher-turn', title: '85 · Watching: Sam plays and buys, then Priya is up', me: 'p1', watching: true,
    note: 'A watcher beside the table, on Sam (the first person at the table): the screen is Sam’s own, with a bar over the bottom bar (who is watched, Stop). The view stays on Sam. Sam plays Utility Belt and buys, then ends the turn: the screen shows Priya’s turn from Sam’s seat. Try PLAY, BUY and END TURN: nothing happens. "Writes by the watcher" in the panel stays 0.',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['utilityBelt#51', 'punch#51', 'punch#52', 'kick#51', 'kick#52']; s.lineUp[0] = 'kidFlash#51'; return s },
    steps: [play('p1', 'punch#51', 700), play('p1', 'utilityBelt#51', 1100), buyLine('p1', 'kidFlash#51', 1200), end('p1', 1400)],
  },
  {
    id: 'watcher-attack', title: '86 · Watching: an attack, with the answers coming in', me: 'p1', watching: true,
    note: 'Watching Sam. Sam plays Bane: the others answer (the lab answers for them). The watcher sees Sam’s screen; switch to Priya to see her own attack takeover. Pressing BLOCK or TAKE IT on a takeover does nothing for a watcher, and the takeover stays until the others answer. "Writes by the watcher" stays 0.',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['bane#51', 'punch#51']; P(s, 'p2').hand = ['lassoOfTruth#52', 'punch#54']; return s },
    steps: [play('p1', 'bane#51', 700)],
  },
  {
    id: 'watcher-bot', title: '87 · Watching: a bot’s turn (nobody drives it here)', me: 'p1', watching: true,
    note: 'Sam is a bot, and the host’s phone is who plays for a bot, not a watcher: the watcher’s screen never moves it, so the table stays on Sam’s turn with nothing written. (Run plays the moves for it.)',
    build: () => { const s = table('p1'); P(s, 'p1').bot = 'master'; P(s, 'p1').hand = ['punch#51', 'kick#51', 'superStrength#51', 'kidFlash#52', 'vulnerability#51']; return s },
    steps: [play('p1', 'punch#51', 800), play('p1', 'kick#51', 800)],
  },
]

/** A Saltroad game of four at the lab's table, the Master draft answered, You to play: two cards in your Caravan (Water
 *  Cached on one), a card in your Reserve, 5 Omens, and in hand a card to hitch, a Caravan-only card and a Mirage. */
function srTable(): DcState {
  const lobby = buildInitialDcState('LAB', 'p0', 'You')
  for (const [id, name] of SEATS.slice(1)) {
    lobby.players[id] = buildDcPlayer(id, name, false, lobby.seatOrder.length)
    lobby.seatOrder.push(id)
  }
  let s = startDc(setDcBaseOptions(lobby, { saltroad: true }) as DcState, 4242) as DcState
  for (let g = 0; g < 12 && s.pending?.cont.card === '_draft'; g++) s = answerNext(s, pr => ({ cards: [], option: pr.options![0].id })) ?? s
  s.turn = { ...s.turn!, pid: 'p0', power: 4 }
  // one Master of each House round the table (the draft gave two Embers and two Wardens), so the seats show all four
  P(s, 'p2').hero = 'srmSefa'
  P(s, 'p3').hero = 'srmMerit'
  const p = P(s, 'p0')
  p.hand = ['srWellMason#90', 'srCaravanserai#90', 'srMirage#90', 'srRation#90', 'srRation#91']
  p.locations = [...p.locations, 'srWellDigger#90', 'srStrongbox#90']
  p.srReserve = ['srGreatCaravan#90']
  p.srOmen = 5
  s.srCache = { ...(s.srCache ?? {}), srStrongbox_90: 2 }
  return s
}

/** A Lantern Forge game of four at the lab's table, the hero draft answered, You to play with 3 Power: Veon and Yellow
 *  Central Battery charged, and in hand Lyssa Drak, Fear Gas and three plain cards. */
function fgTable(): DcState {
  const lobby = buildInitialDcState('LAB', 'p0', 'You')
  for (const [id, name] of SEATS.slice(1)) {
    lobby.players[id] = buildDcPlayer(id, name, false, lobby.seatOrder.length)
    lobby.seatOrder.push(id)
  }
  let s = startDc(setDcBaseOptions(lobby, { forge: true }) as DcState, 4242) as DcState
  for (let g = 0; g < 12 && s.pending?.cont.card === '_draft'; g++) s = answerNext(s, pr => ({ cards: [], option: pr.options![0].id })) ?? s
  s.turn = { ...s.turn!, pid: 'p0', power: 3 }
  const p = P(s, 'p0')
  p.hand = ['wlLyssa#90', 'wlFearGas#90', 'punch#90', 'punch#91', 'vulnerability#90']
  p.wlBattery = ['wlVeon#90', 'wlYellowBattery#90']
  return s
}

/** A Lantern Ages game of n at the lab's table (and Deepika for a fifth), the commander draft answered, You to play. */
function agesTable(n: number, seed = 4242): DcState {
  const lobby = buildInitialDcState('LAB', 'p0', 'You')
  for (const [id, name] of [...SEATS.slice(1).map(([id, name]) => [id, name]), ['p4', 'Deepika']].slice(0, n - 1)) {
    lobby.players[id] = buildDcPlayer(id, name, false, lobby.seatOrder.length)
    lobby.seatOrder.push(id)
  }
  let s = startDc(setDcBaseOptions(lobby, { wol: true, ages: true }) as DcState, seed) as DcState
  for (let g = 0; g < 12 && s.pending?.cont.card === '_draft'; g++) s = answerNext(s, pr => ({ cards: [], option: pr.options![0].id })) ?? s
  s.turn = { ...s.turn!, pid: 'p0' }
  return s
}
/** The structure's open cards, left to right (they are the Line-Up's). */
const agesBottom = (s: DcState) => (s.wlPyr ?? []).map((x, i) => ({ ...x, i })).filter(x => s.lineUp[x.i]).sort((a, b) => a.row - b.row || a.x - b.x).map(x => x.card)
/** A Lantern Ages game of n played on (two takes a turn) until Age `age` is dealt, You to play. */
function agesAt(n: number, age: 2 | 3): DcState {
  let s = agesTable(n)
  for (let g = 0; g < 400 && (s.wlAge ?? 1) < age && s.phase === 'playing'; g++) {
    if (s.pending) { s = answerNext(s, pr => defaultAnswer(pr)) ?? s; continue }
    const pid = s.turn!.pid
    s.turn!.power = 40
    for (let k = 0; k < 2; k++) { const c = s.lineUp.find(Boolean); if (c) s = buyCard(s, pid, { from: 'lineUp', inst: c }) ?? s }
    s = endTurn(s, pid) ?? s
  }
  s.turn = { ...s.turn!, pid: 'p0', power: 9 }
  return s
}

/** The lab's pretend ladder: these rungs cleared, these tried. */
function ladderOf(cleared: string[], tries: Record<string, number> = {}): LadderV1 {
  const rungs: LadderV1['rungs'] = {}
  for (const id of cleared) rungs[id] = { tries: 1, won: 1_764_000_000_000, vp: 30, opp: 24 }
  for (const [id, n] of Object.entries(tries)) rungs[id] = { tries: n }
  return { v: 1, rungs, seen: [] }
}
/** A lobby with you alone at the table (the host). */
function soloLobby(wol = false): DcState {
  const s = buildInitialDcState('KQZD42', 'p0', 'You')
  return wol ? setDcBaseOptions(s, { wol: true, draft: false }) as DcState : s
}
/** A rung dealt in the lab's lobby. */
function soloRung(id: string): DcState {
  const r = RUNGS.find(x => x.id === id)!
  return dealRung(challengeLobby(soloLobby(r.set === 'wol'), 'p0', r.set, r.level) as DcState, 'p0', r, 1) as DcState
}
/** A challenge ended: you won (or lost) by these VP. */
function soloEnd(s: DcState, won: boolean, mine = 31, theirs = 24): DcState {
  s.phase = 'ended'
  delete s.turn
  s.turnCount = 30
  const sc = scoresOf(s)
  s.scores = sc.map(x => ({ ...x, vp: x.pid === 'p0' ? (won ? mine : theirs) : (won ? theirs : mine) }))
  s.winners = [won ? 'p0' : CHALLENGE_BOT]
  return s
}

/** A table three rounds in, your turn, with the lab's made-up log (rows with cards to hold, for the card lookup). */
function playedLog(s: DcState, wol = false): DcState {
  const log = labLog(s.seatOrder, { rounds: 3, wol, current: 'p0' })
  s.log = log
  s.logCount = log[log.length - 1].n
  s.turnCount = 3 * s.seatOrder.length + 1
  return s
}

/** An ended review table with the lab's made-up log: the room keeps its last `keep` entries. */
function withLabLog(s: DcState, wol = false, keep = 120): DcState {
  const log = labLog(s.seatOrder, { rounds: REVIEW_ROUNDS, wol, ended: true })
  s.log = log.slice(-keep)
  s.logCount = log[log.length - 1].n
  return s
}

/** Frames 5a, 5b: Crypts round the table (one empty), and the card that plays from them in your hand. */
function cryptTable(card: string): DcState {
  const s = bnTable()
  P(s, 'p0').hand = [card, 'punch#50']
  P(s, 'p0').crypt = ['bnGentlemanGhost#60', 'bnBlFirestorm#60', 'bnCoastCity#60']
  P(s, 'p1').crypt = ['bnLazarusPit#61', 'bnSuperboy#61', 'bnBlHawk#61']
  P(s, 'p2').crypt = ['bnBlackMask#62', 'bnJade#62']
  P(s, 'p3').crypt = []
  return s
}

/** A lobby of four, Kit joined from Open rooms, with these options (frames 1a–1c). */
function lobbyOf(o: { bn?: boolean; wol?: boolean; draft?: boolean; jld?: boolean; saltroad?: boolean; forge?: boolean; balanced?: boolean }): DcState {
  let s = buildInitialDcState('KQZD42', 'p0', 'You')
  for (const [id, name] of [['p1', 'Sam'], ['p2', 'Jo'], ['p3', 'Kit']] as const) {
    s.players[id] = buildDcPlayer(id, name, false, s.seatOrder.length)
    s.seatOrder.push(id)
  }
  s.players.p3.viaList = true
  if (o.jld) s = setDcOptions(s, 'jld') as DcState
  else if (o.saltroad) s = setDcBaseOptions(s, { saltroad: true }) as DcState
  else if (o.forge) s = setDcBaseOptions(s, { forge: true }) as DcState
  else if (o.balanced) s = setDcBaseOptions(s, { balanced: true }) as DcState
  else s = setDcBaseOptions(s, { bn: o.bn, wol: o.wol, draft: o.draft }) as DcState
  return s
}

/** A hand worth no VP, so a War of Light table's scores are only what the situation gives. */
const WL_PLAIN_HAND = ['punch#50', 'punch#51', 'punch#52', 'punch#53', 'vulnerability#50']

/** The lab's table playing War of Light: its cards in the Line-Up and the Super-Villain stack, a Crypt each, its
 *  heroes (Sinestro, Black Hand, Mera, Star Sapphire). */
function wlTable(turn = 'p0'): DcState {
  const s: DcState = { ...table(turn), wol: true }
  const heroes = ['wlhSinestro', 'wlhBlackHand', 'wlhMera', 'wlhStarSapphire']
  s.seatOrder.forEach((id, i) => { P(s, id).crypt = []; P(s, id).wlVp = []; P(s, id).hero = heroes[i] })
  s.kicks = Array.from({ length: WL_VP.copies }, (_, i) => `wlVp#${i}`)
  s.lineUp = ['wlScarecrow#50', 'wlSaintWalker#50', 'wlRedRing#50', 'wlLazarusPit#50', 'wlCarol#50']
  s.superVillains = ['wlSvNekron#0', 'wlSvParallax#0', 'wlSvKrona#0', 'wlSvRelic#0']
  s.mainDeck = WL_MAIN_DECK.flatMap(c => Array.from({ length: c.copies }, (_, i) => `${c.id}#${i}`))
  return s
}

/** Balanced's table: three Constructs (two in the Battery, a Location chip), Will, cards that carry its keywords and the commanders' unlocks. */
function wlbTable(): DcState {
  const s: DcState = { ...wlTable(), wlPool: 'balanced' }
  syncWlPool(s)
  s.seatOrder.forEach((id, i) => { P(s, id).hero = ''; if (i) P(s, id).wlbWill = [0, 3, 7, 10][i] })
  const p = P(s, 'p0')
  p.wlbWill = 4
  s.lineUp = ['wlScarecrow#50', 'wlSaintWalker#50', 'wlRedRing#50', 'wlDexStarr#50', 'wlCarol#50']
  p.hand = ['wlCarol#60', 'wlSapphireRing#60', 'wlBloodRage#60', 'wlDove#60', 'wlBlueRing#60']
  p.discard = ['punch#60', 'wlArkillo#60', 'wlKryb#60', 'wlCocoon#60']
  p.locations = ['wlRageLantern#60', 'wlHopeLantern#60', 'wlOdym#60', 'wlLazarusPit#60']
  s.turn!.power = 5
  return s
}

/** Balanced's table with the new Super-Villains: `top` face up with the next ones behind it (Menace is the game's own, 4 at the start). */
function wlbVillainTable(top: string): DcState {
  const s = wlbTable()
  s.superVillains = [top, 'wlbSvDoomsday#0', 'wlbSvVandalSavage#0', 'wlbSvBlackRacer#0'].filter((c, i) => !i || c !== top)
  s.svFaceUp = true
  s.wlbReign = 4; s.wlbSvPrice = 12
  return s
}

/** pid's War of Light commander (its instance is named for its owner, wol.ts commanderOf). */
function cmdOf(s: DcState, pid: string): string { return WL_HEROES.find(h => h.id === P(s, pid).hero)!.cmd + '#' + pid }

/** The lab's table with Blackest Night shuffled in: everyone has a Crypt. */
function bnTable(turn = 'p0'): DcState {
  const s: DcState = { ...table(turn), bn: true }
  for (const id of s.seatOrder) P(s, id).crypt = []
  return s
}

// ── The win-chance bar's and the game review's seeded records (situations 139–148) ──

/** The last round's readings, every one the same shares, up to the room's turn now (so nothing is asked for). */
function flatOdds(s: DcState, shares: Record<string, number>): OddsPoint[] {
  const n = s.seatOrder.length
  const t = s.turnCount ?? 1
  return Array.from({ length: n }, (_, k) => ({ turn: t - n + 1 + k, pid: s.seatOrder[(t - n + k + 10 * n) % n], shares }))
}

const REVIEW_ROUNDS = 8

/** An ended game of eight rounds that Sam won, with the hints or the grades on as asked. */
function reviewEnd(s: DcState, grades: boolean, hints: boolean): DcState {
  if (grades) s.champGrades = true
  if (hints) s.champHints = true
  P(s, 'p0').hand = [...WL_PLAIN_HAND]
  s.turnCount = REVIEW_ROUNDS * s.seatOrder.length
  s.phase = 'ended'
  delete s.turn
  const vp: Record<string, number> = { p0: 27, p1: 31, p2: 22, p3: 15 }
  s.scores = scoresOf(s).map(x => ({ ...x, vp: vp[x.pid] ?? x.vp }))
  s.winners = ['p1']
  return s
}

/** Everyone's chance over the game: you lead by round 4, then Sam's turn in round 5 swings it his way. */
function reviewOdds(s: DcState): OddsPoint[] {
  const n = s.seatOrder.length
  const out: OddsPoint[] = []
  for (let t = 1; t <= REVIEW_ROUNDS * n; t++) {
    const r = (t - 1) / n
    const pid = s.seatOrder[(t - 1) % n]
    const swing = t >= 4 * n + 2 ? 1 : 0
    const you = swing ? 0.22 - 0.015 * (r - 4) : 0.25 + 0.035 * r + 0.01 * Math.sin(t)
    const sam = swing ? 0.42 + 0.03 * (r - 4) : 0.25 + 0.01 * r
    const jo = Math.max(0.03, 0.22 - 0.025 * r)
    const priya = Math.max(0.02, 1 - you - sam - jo)
    const raw: Record<string, number> = { p0: you, p1: sam, p2: priya, p3: jo }
    const sum = Object.values(raw).reduce((a, b) => a + b, 0)
    out.push({ turn: t, pid, shares: Object.fromEntries(Object.entries(raw).map(([id, v]) => [id, v / sum])) })
  }
  return out
}

/** Your marks over the game, one a move: three that cost something (a Mistake, a Blunder, an Inaccuracy), or none. */
function reviewMarks(s: DcState, bad: boolean): Mark[] {
  const n = s.seatOrder.length
  const wol = !!s.wol
  const plain = (own: number, kind: Mark['kind'], label: string): Mark =>
    ({ kind, label, after: own, movedAt: 0, at: 0, loss: 0.1, se: 0.2, turn: (own - 1) * n + 1, ownTurn: own, players: n })
  const list: Mark[] = [
    plain(1, 'book', 'Play Punch'), plain(2, 'best', wol ? 'Buy Saint Walker' : 'Buy Robin'), plain(4, 'excellent', 'Play Punch'),
    plain(6, 'good', wol ? 'Buy a Victory Point' : 'Buy a Kick'), plain(8, 'best', 'End turn'),
  ]
  if (bad) list.push(
    { ...plain(3, 'mistake', wol ? 'Buy a Victory Point' : 'Buy a Kick'), best: wol ? 'Buy Red Lantern Ring' : 'Buy X-Ray Vision', loss: 6.2, se: 0.8, power: 5, bestPower: 5 },
    { ...plain(5, 'blunder', 'End turn'), best: wol ? 'Play Carol Ferris' : 'Play Super Strength', loss: 11.4, se: 1.1, power: 3, bestPower: 7.5 },
    { ...plain(7, 'inaccuracy', 'Play Punch'), best: wol ? 'Cycle the Line-Up' : 'Buy a Kick', loss: 2.6, se: 0.4, power: 6.2, bestPower: 6.5 },
  )
  else list.push(plain(3, 'great', wol ? 'Buy Red Lantern Ring' : 'Buy X-Ray Vision'), plain(5, 'best', 'Play Punch'), plain(7, 'good', 'Play Punch'))
  return list.sort((a, b) => a.after - b.after)
}
