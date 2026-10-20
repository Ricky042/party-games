// The motion lab's Justice League Dark situations (/#/dc-lab/jld): a night table set up for each of the set's new
// moments (final_A/dc-jld/README.md §5 and screens 05, 06), then timed steps through the real engine. Local only.
//
// The table: You (Madame Xanadu), Sam (Ragman), Priya (Zatanna), Jo (Swamp Thing). The Line-Up: Papa Midnite, Black
// Alice, Eight-Dimensional Map, Word of Power, House of Secrets. The Super-Villain on top: Hecate, Level 1.
import type { DcPlayer, DcState } from '../types/dc'
import type { LabScenario, LabStep } from './dcLabScenarios'
import { answerDc, buildDcPlayer, buildInitialDcState, buyCard, endTurn, playCard, setDcOptions, startDc } from '../utils/dcLogic'

const SEATS: [string, string, string][] = [['p0', 'You', 'madameXanaduCharacter'], ['p1', 'Sam', 'ragman'], ['p2', 'Priya', 'zatanna'], ['p3', 'Jo', 'swampThingJld']]
export const JLD_LAB_SEATS = SEATS.map(([id, name]) => ({ id, name }))

/** A started Justice League Dark game with the lab's table; `turn` is whose turn it is. Instance ids from #60 up are
 *  the lab's own. */
function table(turn = 'p0'): DcState {
  let lobby = buildInitialDcState('LAB', 'p0', 'You')
  for (const [id, name] of SEATS.slice(1)) {
    lobby.players[id] = buildDcPlayer(id, name, false, lobby.seatOrder.length)
    lobby.seatOrder.push(id)
  }
  lobby = setDcOptions(lobby, 'jld', 'standard') as DcState
  let st = startDc(lobby, 4242) as DcState
  // everyone keeps a character (the deal asks first), then the lab's
  for (const id of st.seatOrder) st = answerDc(st, id, { cards: [], option: st.pending!.prompts[id].options![0].id }) ?? st
  SEATS.forEach(([id, , hero]) => { st.players[id].hero = hero })
  st.turn = { ...(st.turn as NonNullable<DcState['turn']>), pid: turn }
  st.lineUp = ['papaMidnite#60', 'blackAlice#60', 'eightDimensionalMap#60', 'wordOfPower#60', 'houseOfSecrets#60']
  st.superVillains = ['hecate#0', 'brotherNight#0', 'merlin#0', 'upsideDownMan#0']
  st.svFaceUp = true
  st.players.p0.hand = ['punchJld#60', 'channelTheGreen#60', 'ankhPortal#60', 'mysticRitual#60', 'vulnerabilityJld#60']
  st.players.p0.scorePile = ['ember#61', 'nickNecro#61']
  // the log says it's `turn`'s turn, and the characters have been seen (the screen shows them while logCount is 1)
  st.log = [{ n: 2, kind: 'turn', by: turn }]
  st.logCount = 2
  return st
}
const P = (st: DcState, id: string): DcPlayer => st.players[id]
const play = (pid: string, inst: string, wait = 900): LabStep => ({ wait, run: s => playCard(s, pid, inst) })
const answer = (pid: string, cards: string[], wait = 1400, option?: string): LabStep => ({ wait, run: s => answerDc(s, pid, { cards, ...(option ? { option } : {}) }) })
const choose = (pid: string, option: string, wait = 1400): LabStep => answer(pid, [], wait, option)
const end = (pid: string, wait = 900): LabStep => ({ wait, run: s => endTurn(s, pid) })

export const JLD_SCENARIOS: LabScenario[] = [
  {
    id: 'jld-circle', title: '1 · Play onto the ritual circle', me: 'p0',
    note: 'Punch, Channel the Green, Ankh Portal: each lands on the ring at its own place and tilt; the Power in the middle rolls 1 → 3 → 5 and stays centred. Or tap a card yourself.',
    build: () => table(), steps: [play('p0', 'punchJld#60', 400), play('p0', 'channelTheGreen#60', 1100), play('p0', 'ankhPortal#60', 1100)],
  },
  {
    id: 'jld-seal-lineup', title: '2 · Surge, then Seal from the Line-Up', me: 'p0',
    note: 'Soul Siphon: the top of the main deck Surges in as a sixth row; then you Seal Word of Power from the Line-Up: it flies to your seal medal on the circle, the medal pops, SEALED · WORD OF POWER drops in, and Word of Power\'s banner draws you a card.',
    build: () => { const s = table(); P(s, 'p0').hand = ['soulSiphon#60', 'punchJld#60', 'punchJld#61']; return s },
    steps: [play('p0', 'soulSiphon#60', 400), answer('p0', ['wordOfPower#60'], 1600)],
  },
  {
    id: 'jld-seal-hand', title: '3 · Seal from your hand', me: 'p0',
    note: 'Papa Midnite: Seal the Ankh Portal in your hand: it flies from its card to the medal, the toast says "From your hand", and (cost 4) you draw a card.',
    build: () => { const s = table(); P(s, 'p0').hand = ['papaMidnite#61', 'ankhPortal#60', 'punchJld#60']; return s },
    steps: [play('p0', 'papaMidnite#61', 400), answer('p0', ['ankhPortal#60'], 1500)],
  },
  {
    id: 'jld-ritual', title: '4 · Mystic Ritual: Surge', me: 'p0',
    note: 'Mystic Ritual: +2 Power on the circle, then choose Surge: the main deck\'s top card joins the Line-Up (it flips in as a row; see it on the rack).',
    build: () => table(), steps: [play('p0', 'mysticRitual#60', 400), choose('p0', 'surge', 1400)],
  },
  {
    id: 'jld-transform', title: '5 · Transform', me: 'p0',
    note: 'Billy Batson with a Super Power in hand: choose Transform. The takeover: TRANSFORM! slams, Billy dims and drops away, Shazam! rises with his glow, two captions; INTO YOUR HAND. Tap it to see Shazam! in your hand.',
    build: () => { const s = table(); P(s, 'p0').hand = ['billyBatsonChosen#60', 'ankhPortal#60', 'punchJld#60']; return s },
    steps: [play('p0', 'billyBatsonChosen#60', 400), choose('p0', 'transform', 1400)],
  },
  {
    id: 'jld-revert', title: '6 · Revert', me: 'p0',
    note: 'Shazam! with no Super Power in your discard pile: he makes his +3, then Reverts: the takeover in ink, no glow; Billy Batson comes out of your score pile into your discard pile.',
    build: () => {
      const s = table()
      s.transformZone = (s.transformZone ?? []).filter(c => c !== 'shazamChampionOfMagic#0')
      P(s, 'p0').hand = ['shazamChampionOfMagic#0', 'punchJld#60']
      P(s, 'p0').discard = []
      P(s, 'p0').scorePile = ['billyBatsonChosen#61', 'ember#61']
      return s
    },
    steps: [play('p0', 'shazamChampionOfMagic#0', 400)],
  },
  {
    id: 'jld-weakness', title: '7 · Return a Weakness', me: 'p0',
    note: 'A Weakness in your hand shows ↩ DISCARD 2 TO RETURN. Playing it asks for two other cards: they fly to your discard and the Weakness goes back to its stack. Or tap the Weakness yourself, then RETURN IT.',
    build: () => { const s = table(); P(s, 'p0').hand = ['weaknessJld#60', 'punchJld#60', 'vulnerabilityJld#60', 'ankhPortal#60']; return s },
    steps: [play('p0', 'weaknessJld#60', 600), answer('p0', ['punchJld#60', 'vulnerabilityJld#60'], 1500)],
  },
  {
    id: 'jld-watch-transform', title: '8 · Watch someone Transform and Seal', me: 'p0',
    note: 'Sam plays Billy Batson and Transforms (the lab answers for him: Transform, the first choice): on your phone a toast, SAM TRANSFORMED, and his seat\'s Sealed count goes up; his circle is the small one.',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['billyBatsonChosen#61', 'wordOfPower#61', 'punchJld#62']; return s },
    steps: [play('p1', 'billyBatsonChosen#61', 400)],
  },
  {
    id: 'jld-reveal', title: '9 · An unavoidable Super-Villain', me: 'p0',
    note: 'You defeat Hecate (her Reward Seals the top two of the main deck), then end your turn: Upside-Down Man is revealed on mystic rays, Level 4, the UNAVOIDABLE band slams, no Defense is offered.',
    build: () => {
      const s = table()
      s.superVillains = ['hecate#0', 'upsideDownMan#0']
      s.turn!.power = 8
      P(s, 'p1').hand = ['defend#60', 'punchJld#63']
      return s
    },
    steps: [{ wait: 400, run: s => buyCard(s, 'p0', { from: 'superVillain' }) }, end('p0', 1800)],
  },
  {
    id: 'jld-borrow', title: '10 · Borrow a Location', me: 'p0',
    note: 'Sam has Myrra in front of him. You play Houdini Key and take control of it until the end of your turn: it shows dashed in your row, "Sam\'s · till end of turn", and Sam\'s seat is dashed.',
    build: () => { const s = table(); P(s, 'p1').locations = ['myrra#60']; P(s, 'p0').hand = ['houdiniKey#60', 'punchJld#60']; return s },
    steps: [play('p0', 'houdiniKey#60', 400), answer('p0', ['myrra#60'], 1400)],
  },
]
