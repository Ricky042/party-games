// The motion lab's Justice League Dark situations (/#/dc-lab/jld): a night table set up for each of the set's new
// moments (final_A/dc-jld/README.md §5 and screens 05, 06; round 3's motion, final_A/dc-jld-2/), then timed steps
// through the real engine. Local only.
//
// The table: You (Madame Xanadu), Sam (Ragman), Priya (Zatanna), Jo (Swamp Thing). The Line-Up: Papa Midnite, Black
// Alice, Eight-Dimensional Map, Word of Power, House of Secrets. The Super-Villain on top: Hecate, Level 1.
import type { DcPlayer, DcState } from '../types/dc'
import type { LabScenario, LabStep } from './dcLabScenarios'
import { say } from './dcLabScenarios'
import { activateDcAbility, answerDc, buildDcPlayer, buildInitialDcState, buyCard, dcAbilities, endTurn, playCard, setDcOptions, startDc } from '../utils/dcLogic'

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
const buyLine = (pid: string, inst: string, wait = 900): LabStep => ({ wait, run: s => buyCard(s, pid, { from: 'lineUp', inst }) })
/** Hands with no Defense for the other three, so an attack lands without asking them */
const quiet = (s: DcState) => { for (const id of ['p1', 'p2', 'p3']) P(s, id).hand = ['punchJld#7' + id[1], 'vulnerabilityJld#7' + id[1]]; return s }

export const JLD_SCENARIOS: LabScenario[] = [
  {
    id: 'jld-circle', title: '1 · Play onto the ritual circle', me: 'p0',
    note: 'Punch, Channel the Green, Ankh Portal: each lands on the ring at its own place and tilt; the Power in the middle rolls 1 → 3 → 5 and stays centred. Or tap a card yourself.',
    build: () => table(), steps: [play('p0', 'punchJld#60', 400), play('p0', 'channelTheGreen#60', 1100), play('p0', 'ankhPortal#60', 1100)],
  },
  {
    id: 'jld-seal-lineup', title: '2 · Surge, then Seal from the Line-Up', me: 'p0',
    note: 'Soul Siphon: the top of the main deck Surges in as a sixth row; then you Seal Word of Power from the Line-Up: it flies to your seal medal on the circle, the medal pops, and Word of Power\'s banner draws you a card.',
    build: () => { const s = table(); P(s, 'p0').hand = ['soulSiphon#60', 'punchJld#60', 'punchJld#61']; return s },
    steps: [play('p0', 'soulSiphon#60', 400), answer('p0', ['wordOfPower#60'], 3000)],
  },
  {
    id: 'jld-seal-hand', title: '3 · Seal from your hand', me: 'p0',
    note: 'Papa Midnite: Seal the Ankh Portal in your hand: it flies from its card to the medal, and (cost 4) you draw a card.',
    build: () => { const s = table(); P(s, 'p0').hand = ['papaMidnite#61', 'ankhPortal#60', 'punchJld#60']; return s },
    steps: [play('p0', 'papaMidnite#61', 400), answer('p0', ['ankhPortal#60'], 2600)],
  },
  {
    id: 'jld-ritual', title: '4 · Mystic Ritual: Surge', me: 'p0',
    note: 'Mystic Ritual: +2 Power on the circle, then choose Surge: the main deck\'s top card joins the Line-Up (it flips in as a row; see it on the rack).',
    build: () => table(), steps: [play('p0', 'mysticRitual#60', 400), choose('p0', 'surge', 2600)],
  },
  {
    id: 'jld-transform', title: '5 · Transform', me: 'p0',
    note: 'Billy Batson with a Super Power in hand: choose Transform. The takeover: TRANSFORM! slams, Billy dims and drops away, Shazam! rises with his glow, two captions; INTO YOUR HAND. Tap it to see Shazam! in your hand.',
    build: () => { const s = table(); P(s, 'p0').hand = ['billyBatsonChosen#60', 'ankhPortal#60', 'punchJld#60']; return s },
    steps: [play('p0', 'billyBatsonChosen#60', 400), choose('p0', 'transform', 2600)],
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
    steps: [play('p0', 'weaknessJld#60', 600), answer('p0', ['punchJld#60', 'vulnerabilityJld#60'], 2600)],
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
    steps: [play('p0', 'houdiniKey#60', 400), answer('p0', ['myrra#60'], 2600)],
  },

  // ── Round 3 (final_A/dc-jld-2/README.md §5, design/JLD Motion v4.html) ──
  {
    id: 'jld-your-turn', title: '11 · The hand-over and YOUR TURN', me: 'p0',
    note: 'Jo ends their turn: a gold comet runs the seat strip from Jo\'s pill to yours, which slams; YOUR TURN, the circle\'s eight nodes pop one after another, your new hand deals in from the tiny deck pile. Then tap your seat pill: Your cards opens out of it as a circle, the stacks rise, the card turns up, the thumbnails deal in.',
    build: () => table('p3'), steps: [end('p3', 500)],
  },
  {
    id: 'jld-play-ring', title: '12 · A card lands on the circle', me: 'p0',
    note: 'Punch, Channel the Green, Ankh Portal: each lands with a mystic ring, the next node lights and pops, ZAP! / ZRAKK! by type; +2 travels to the middle. The glow breathes faster as the Power climbs a tier (5, then 10), and from 10 the dashed ring starts turning.',
    build: () => { const s = table(); s.turn!.power = 4; return s },
    steps: [play('p0', 'punchJld#60', 400), play('p0', 'channelTheGreen#60', 1500), play('p0', 'ankhPortal#60', 1500)],
  },
  {
    id: 'jld-buy-grid', title: '13 · Buy on the rack', view: 'rack', me: 'p0',
    note: 'The Line-Up as the grid. Gold coins drain from the Power star into Papa Midnite, KA-CHING!, it goes to your discard and its place turns dashed ("Bought · refills at the end of the turn"); then a Mystic Ritual from its stack. Tap a tile yourself to read it with BUY.',
    build: () => { const s = table(); s.turn!.power = 12; return s },
    steps: [buyLine('p0', 'papaMidnite#60', 500), { wait: 1500, run: s => buyCard(s, 'p0', { from: 'kick' }) }],
  },
  {
    id: 'jld-surge-grid', title: '14 · Surge past five, on the rack', view: 'rack', me: 'p0',
    note: 'Four Mystic Rituals, each choosing Surge: the main deck pile on the LINE-UP line jolts, SURGE!, the grid re-flows round the new place (FLIP) and the card flips in with SURGED; the LINE-UP count slams. Nine places in five rows by the end.',
    build: () => { const s = table(); P(s, 'p0').hand = ['mysticRitual#60', 'mysticRitual#61', 'mysticRitual#62', 'mysticRitual#63']; return s },
    steps: [0, 1, 2, 3].flatMap(i => [play('p0', 'mysticRitual#6' + i, i ? 1500 : 400), choose('p0', 'surge', 1500)]),
  },
  {
    id: 'jld-surge-beam', title: '15 · Surge from your table', me: 'p0',
    note: 'Mystic Ritual on your table, choose Surge: a mystic beam leaves the circle\'s foot for TO THE RACK, which slams, SURGE!, and takes its "+1 LINE-UP" badge (it clears when you open the rack).',
    build: () => table(), steps: [play('p0', 'mysticRitual#60', 400), choose('p0', 'surge', 2600)],
  },
  {
    id: 'jld-seal-played', title: '16 · Seal from your play area', me: 'p0',
    note: 'Ember, then Seal Ember: it lifts off the circle with the mystic edge, a sigil draws round it, it folds into a glyph that spins up into your medal; motes, SEALED!, the medal swells with two rings and its fill grows, +1. A dashed outline keeps its place on the ring.',
    build: () => { const s = table(); P(s, 'p0').hand = ['ember#60', 'punchJld#60']; return s },
    steps: [play('p0', 'ember#60', 400), choose('p0', 'yes', 2600), answer('p0', [], 1800)],
  },
  {
    id: 'jld-seal-deck', title: '17 · Seal the top of your deck', me: 'p0',
    note: 'Sealing Spell: your deck\'s top card shows; choose Seal: it jolts off the tiny deck pile, rises to mid-screen and turns face up, then the sigil and the glyph\'s flight into the medal.',
    build: () => { const s = table(); P(s, 'p0').hand = ['sealingSpell#60', 'punchJld#60']; return s },
    steps: [play('p0', 'sealingSpell#60', 400), choose('p0', 'seal', 2600)],
  },
  {
    id: 'jld-seal-several', title: '18 · Defeat a Super-Villain; Seal two at once', view: 'rack', me: 'p0',
    note: 'You defeat The Lords of Order (DEFEATED!), whose Reward Seals up to two from the Line-Up: in Seal mode the lab picks Papa Midnite and Black Alice; both lift with their sigils and two glyphs fly into your pill, one impact: 2 SEALED!, +2. Hecate\'s Reward (situation 9) Seals off the main deck: those rise mid-screen first.',
    build: () => { const s = table(); s.superVillains = ['theLordsOfOrder#0', 'hecate#0', 'merlin#0']; s.turn!.power = 12; return s },
    steps: [{ wait: 400, run: s => buyCard(s, 'p0', { from: 'superVillain' }) }, answer('p0', ['papaMidnite#60', 'blackAlice#60'], 4600)],
  },
  {
    id: 'jld-weakness-gained', title: '19 · A Weakness gained', me: 'p0',
    note: 'Sam plays Dreamstone: each foe gains a Weakness. On your phone it falls in from above, squashes mid-screen, BLEGH!, −1 VP, and slinks to your discard pile.',
    build: () => { const s = quiet(table('p1')); P(s, 'p0').hand = ['punchJld#64', 'vulnerabilityJld#64']; P(s, 'p1').hand = ['dreamstone#60', 'punchJld#65']; return s },
    steps: [play('p1', 'dreamstone#60', 500)],
  },
  {
    id: 'jld-watch-ribbon', title: '20 · Watching: the ribbon, a buy, a Surge, a Seal', me: 'p0',
    note: 'Sam\'s turn on the new watching screen: his plays land on the ribbon (the latest framed in gold, what it did beside it), a Mystic Ritual Surges onto your read-only grid (the main deck icon jolts, the grid re-flows), he buys from the Line-Up (coins, KA-CHING!, to his seat), and Soul Siphon Seals from the Line-Up into his seat. Tap the ribbon for the sheet of everything he played; swipe down (or tap above it) to close.',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['punchJld#66', 'mysticRitual#66', 'soulSiphon#66', 'punchJld#67']; s.turn!.power = 3; return s },
    steps: [play('p1', 'punchJld#66', 400), play('p1', 'mysticRitual#66', 1200), buyLine('p1', 'wordOfPower#60', 2000),
      // played and answered in one step (the lab answers others' choices with their plainest, which Seals nothing)
      { wait: 1600, run: st => { const x = playCard(st, 'p1', 'soulSiphon#66'); const pr = x?.pending?.prompts.p1; return x && pr?.kind === 'choose' && pr.cards.length ? answerDc(x, 'p1', { cards: [pr.cards[0]] }) ?? x : x } }],
  },
  {
    id: 'jld-refill', title: '21 · End your turn: the refill and the hand-over', view: 'rack', me: 'p0',
    note: 'A Surge and a buy, then END TURN: the watching screen slides in over the rack, the dashed place and the Surged one fold away as the grid re-flows back to five, new cards deal into the empty places, and the comet hands the turn to Sam.',
    build: () => { const s = table(); s.turn!.power = 6; return s },
    steps: [play('p0', 'mysticRitual#60', 400), choose('p0', 'surge', 1500), buyLine('p0', 'blackAlice#60', 1800), end('p0', 1800)],
  },
  {
    id: 'jld-final-count', title: '22 · The final count', me: 'p0',
    note: 'You defeat the last Super-Villain and end your turn. The final count: the screen goes dark, each kind of card is counted into each row, the score pile and the Super-Villains last, the rows changing places as the lead changes; AND THE WINNER IS…, the trembling, then the winner. A tap skips it.',
    build: () => { const s = table(); s.superVillains = ['hecate#0']; s.turn!.power = 8; return s },
    steps: [{ wait: 400, run: s => buyCard(s, 'p0', { from: 'superVillain' }) }, end('p0', 1800)],
  },
  {
    id: 'jld-paid-ability', title: '23 · A paid ability', me: 'p0',
    note: 'You are Swamp Thing (Discard a non-Weakness card: Surge). Tap USE on the chip yourself: it presses, a ring of light runs round it, PAID ×1 stamps on, then the discard and the beam of the Surge to TO THE RACK with its badge. The run does the same through the engine, without the press of the chip (that is your tap).',
    build: () => { const s = table(); P(s, 'p0').hero = 'swampThingJld'; return s },
    steps: [{ wait: 500, run: s => { const a = dcAbilities(s, 'p0')[0]; return a ? activateDcAbility(s, 'p0', a.key) : null } }, { wait: 1200, run: s => { const pr = s.pending?.prompts.p0; return pr ? answerDc(s, 'p0', { cards: pr.cards.slice(0, Math.max(1, pr.min)) }) : s } }],
  },
  {
    id: 'jld-end-turn', title: '24 · END TURN (tap it)', view: 'rack', me: 'p0',
    note: 'Run plays three cards and buys one; then tap END TURN yourself. The watching screen slides straight in over the rack, and the turn hands over to Sam.',
    build: () => { const s = table(); P(s, 'p0').hand = ['punchJld#60', 'channelTheGreen#60', 'ankhPortal#60', 'vulnerabilityJld#60', 'punchJld#61']; return s },
    steps: [play('p0', 'punchJld#60', 400), play('p0', 'channelTheGreen#60', 700), play('p0', 'ankhPortal#60', 700), buyLine('p0', 'papaMidnite#60', 900)],
  },
  {
    id: 'jld-discard-top', title: '25 · Discard the top of your deck', me: 'p0',
    note: 'You are Madame Xanadu. Run uses her ability: the top card of your deck turns in, full size, with Discard it and Leave it. Tap Discard it: the page slides away and that card flies down to the tiny discard pile, which slams.',
    build: () => { const s = table(); P(s, 'p0').deck = ['ankhPortal#61', 'punchJld#61', 'punchJld#62']; return s },
    steps: [{ wait: 500, run: s => { const a = dcAbilities(s, 'p0')[0]; return a ? activateDcAbility(s, 'p0', a.key) : null } }],
  },
  {
    id: 'jld-watch-surge', title: '26 · Watching someone Surge', me: 'p0',
    note: 'Sam plays Mystic Ritual and Surges, seen from your phone: his card swells to the middle and lands on the ribbon, the main deck icon jolts, SURGE!, the grid re-flows and the new card flips in with SURGED.',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['mysticRitual#66', 'punchJld#67']; return s },
    steps: [{ wait: 500, run: st => { const x = playCard(st, 'p1', 'mysticRitual#66'); return x ? answerDc(x, 'p1', { cards: [], option: 'surge' }) ?? x : x } }],
  },
  {
    id: 'jld-watch-seal', title: '27 · Watching someone Seal', me: 'p0',
    note: 'Sam plays Papa Midnite and Seals a card from his hand, seen from your phone: his play lands on the ribbon, then the card he Sealed swells to the middle of your screen with its magic circle and SEALED!, and folds up into his seat pill, which pops, with +1 under it.',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['papaMidnite#66', 'ankhPortal#66', 'punchJld#67']; return s },
    steps: [{ wait: 500, run: st => { const x = playCard(st, 'p1', 'papaMidnite#66'); return x ? answerDc(x, 'p1', { cards: ['ankhPortal#66'] }) ?? x : x } }],
  },
  {
    id: 'jld-watch-seal-lineup', title: '28 · Watching someone Seal from the Line-Up', me: 'p0',
    note: 'Sam plays Soul Siphon, Surges, and Seals Word of Power from the Line-Up, seen from your phone: after his Surge, Word of Power swells from its place to the middle of your screen with its magic circle and SEALED!, then folds up into his seat pill. Its place is dashed.',
    build: () => { const s = table('p1'); P(s, 'p1').hand = ['soulSiphon#66', 'punchJld#67']; return s },
    steps: [{ wait: 500, run: st => { const x = playCard(st, 'p1', 'soulSiphon#66'); return x ? answerDc(x, 'p1', { cards: ['wordOfPower#60'] }) ?? x : x } }],
  },
  {
    id: 'jld-seal-draw', title: '30 · A Seal that draws', me: 'p0',
    note: 'Soul Siphon, then you Seal Word of Power from the Line-Up. When it lands, its banner draws you a card: WORD OF POWER · DRAW 1, and a card flies into ← Hand, which slams with +1 CARD.',
    build: () => { const s = table(); P(s, 'p0').hand = ['soulSiphon#60', 'punchJld#60', 'punchJld#61']; return s },
    steps: [play('p0', 'soulSiphon#60', 400), answer('p0', ['wordOfPower#60'], 2200)],
  },
  {
    id: 'jld-bought-six', title: '29 · A buy after a Surge', view: 'rack', me: 'p0',
    note: 'A Surge makes six cards, then you buy one: five are left, so the refill has nothing to add, and the dashed place says only Bought.',
    build: () => { const s = table(); s.turn!.power = 6; return s },
    steps: [play('p0', 'mysticRitual#60', 400), choose('p0', 'surge', 1500), buyLine('p0', 'blackAlice#60', 1800)],
  },
  {
    id: 'jld-play-all', title: '31 · Play several', me: 'p0',
    note: 'Tap PLAY SEVERAL (beside RACK), then tap your cards in the order you want: each takes the next gold number (swipe the row for the rest). The Weakness says CAN\'T PLAY and takes none. CONFIRM · N plays them one after another, each landing as a tap would; it stops for a card that asks something (Mystic Ritual\'s Surge) and goes on after your answer. The button says STOP while it runs.',
    build: () => { const s = table(); P(s, 'p0').hand.push('weaknessJld#60'); return s },
    steps: [],
  },
  {
    id: 'jld-attack-play-on', title: '32 · Attacking, and playing on', me: 'p0',
    note: 'You play Dreamstone and carry on: the Punch lands while Sam, Priya and Jo are still answering. On the rack END TURN says who it waits for, and comes back once they\'ve answered. Untick Others answer to keep them deciding. Watch as Sam to see their side.',
    build: () => { const s = table(); P(s, 'p0').hand = ['dreamstone#60', 'punchJld#60']; for (const id of ['p1', 'p2', 'p3']) P(s, id).hand = ['defend#8' + id[1], 'punchJld#8' + id[1]]; return s },
    steps: [play('p0', 'dreamstone#60', 400), play('p0', 'punchJld#60', 500)],
  },
  {
    id: 'jld-attack-no-defense', title: '33 · No Defense: you hear it at once', me: 'p0',
    note: 'Sam plays Dreamstone. You have no Defense and Priya does, and she\'s still deciding: INCOMING! comes to you straight away anyway, with her in the line under it.',
    build: () => { const s = quiet(table('p1')); P(s, 'p1').hand = ['dreamstone#61']; P(s, 'p0').hand = ['punchJld#60', 'vulnerabilityJld#60']; P(s, 'p2').hand = ['defend#82', 'punchJld#82']; return s },
    steps: [play('p1', 'dreamstone#61', 500)],
  },
  {
    id: 'jld-happened', title: '34 · What it did to you', me: 'p0',
    note: 'Sam plays Nergal: your top card turns over and you gain Weaknesses for its VP. A panel says what happened to your cards and whose card did it. It stays until you tap OK; tap a row to read the card.',
    build: () => { const s = quiet(table('p1')); P(s, 'p1').hand = ['nergal#61']; P(s, 'p0').hand = ['punchJld#60']; P(s, 'p0').deck = ['houseOfSecrets#61', ...P(s, 'p0').deck]; return s },
    steps: [play('p1', 'nergal#61', 500)],
  },
  {
    id: 'jld-klarion', title: '34b · Klarion reveals your top 3', me: 'p0',
    note: 'You play Klarion: KLARION REVEALS shows your top 3 cards on every phone (Sam’s too), then you pick one costing 3 or less to draw.',
    build: () => { const s = quiet(table()); P(s, 'p0').hand = ['klarion#60', 'punchJld#60']; return s },
    steps: [play('p0', 'klarion#60', 500)],
  },
  {
    id: 'jld-recap', title: '35 · What they bought', me: 'p0',
    note: 'Sam buys two cards and ends the turn. It\'s your turn and everything of theirs has gone from the table, so their last turn shows over the top of the screen for a while. Tap it to close it; LOG beside the seats has it after.',
    build: () => { const s = quiet(table('p1')); s.turn!.power = 10; return s },
    steps: [buyLine('p1', 'blackAlice#60', 500), buyLine('p1', 'wordOfPower#60', 700), end('p1', 900)],
  },
  {
    id: 'jld-five-seats', title: '36 · Five at the table', me: 'p0',
    note: 'The seats\' row with five players: every pill sharing the width, and LOG still on the screen.',
    build: () => { const s = table(); s.players.p4 = { ...buildDcPlayer('p4', 'Deepika', false, 4), hero: 'ragman', hand: ['punchJld#84', 'vulnerabilityJld#84'] }; s.seatOrder.push('p4'); return s },
    steps: [end('p0', 600)],
  },
  {
    id: 'jld-talk', title: '37 · Table talk at night', me: 'p0',
    note: 'Watching Sam (Ragman): he sends Shocked, then Priya “Nice!” and Sam “Too easy”, which hangs under his emote. The seats’ rings and the bubbles read on the night ground; LOG’s badge counts.',
    build: () => table('p1'),
    steps: [say('p1', 'wow'), say('p2', { text: 'Nice!' }, 500), say('p1', { text: 'Too easy' }, 400)],
  },
  // ── The news, 2026-11-14: an Attack that only shows a card, and moves that were said nowhere ──
  {
    id: 'jld-shown-only', title: '38 · An Attack that only showed your card: CARD SHOWN!', me: 'p0',
    note: 'Sam plays Nergal and your top card is a Punch (no VP, so no Weakness). The top card is shown to everyone first (TOP CARD!, OK); then, once, the news: CARD SHOWN! in blue, IT WAS MEANT TO with Nergal’s words, and one row tagged ■ SHOWN: Nergal turned over Punch, nothing else happened to your cards. No NOT A SCRATCH! as well. (34 is the same Attack landing.)',
    build: () => { const s = quiet(table('p1')); P(s, 'p1').hand = ['nergal#61']; P(s, 'p0').hand = ['punchJld#60']; P(s, 'p0').deck = ['punchJld#65', ...P(s, 'p0').deck]; return s },
    steps: [play('p1', 'nergal#61', 500)],
  },
  {
    id: 'jld-under-deck', title: '39 · Doctor Mist: your card under your deck has news', me: 'p0',
    note: 'Sam plays Doctor Mist: pick a cost-0 card from your discard or score pile for the bottom of your deck. Then the news: UNDER YOUR DECK!, the card, tagged ■ UNDER DECK, saying where it came from.',
    build: () => { const s = quiet(table('p1')); P(s, 'p1').hand = ['doctorMist#61']; P(s, 'p0').hand = ['punchJld#60']; P(s, 'p0').discard = ['punchJld#66', 'vulnerabilityJld#66']; return s },
    steps: [play('p1', 'doctorMist#61', 500)],
  },
  {
    id: 'jld-sealed-lost', title: '40 · Lord Satanus: Sealed Villains lost to the main deck', me: 'p0',
    note: 'Sam ends his turn and Lord Satanus appears: pick two Sealed Villains (Ember, Nick Necro) for the bottom of the main deck. Then the news: SEALED CARD LOST!, a row each tagged ✕ LOST.',
    build: () => {
      const s = quiet(table('p1'))
      s.superVillains = ['lordSatanus#0', 'merlin#0']
      s.svFaceUp = false
      return s
    },
    steps: [end('p1', 700)],
  },
  {
    id: 'jld-shuffled-in', title: '41 · Doctor Destiny: cards shuffled into your deck', me: 'p0',
    note: 'Sam ends his turn and Doctor Destiny appears: pick three different cost-0 cards from your discard pile to shuffle into your deck. Then the news: SHUFFLED IN!, a row each tagged ↻ SHUFFLED IN.',
    build: () => {
      const s = quiet(table('p1'))
      s.superVillains = ['doctorDestiny#0', 'merlin#0']
      s.svFaceUp = false
      P(s, 'p0').discard = ['punchJld#66', 'vulnerabilityJld#66', 'incantation#66']
      return s
    },
    steps: [end('p1', 700)],
  },
  {
    id: 'jld-polymorph', title: '42 · Polymorph: the card you take back has news', me: 'p0',
    note: 'Sam plays Polymorph: discard a card costing 4 or more (Klarion or Jinx), then pick a cost-0 card from your discard pile for your hand. Then the news: BACK IN YOUR HAND!, one row tagged ▲ TO HAND saying the card came back into your hand from your discard pile. The discard you chose yourself is not in it (you saw it go).',
    build: () => { const s = quiet(table('p1')); P(s, 'p1').hand = ['polymorph#61']; P(s, 'p0').hand = ['klarion#62', 'jinx#62', 'punchJld#60']; P(s, 'p0').discard = ['punchJld#66', 'vulnerabilityJld#66']; return s },
    steps: [play('p1', 'polymorph#61', 500)],
  },
]
