// The DC motion lab's Rework situations (/#/dc-lab/rework): the real game screen on a local table, set up to show each
// of the Rework's mechanics (docs/games/dc-rework.md): the Backstory draft, pips, Transform, the keywords, the Pack and
// its stall valve, Super-Villains and the end. Local only: nothing is written to Firebase. There's no design round for
// the Rework yet, so these show the stand-ins (docs/briefs/dc-rework.md) as much as the motion.
//
// The table: You, Sam, Priya, Jo. Instance ids from #50 up are the lab's own.
import type { DcState } from '../types/dc'
import type { LabScenario, LabStep } from './dcLabScenarios'
import { activateDcAbility, answerDc, answerNext, buildDcPlayer, buildInitialReworkState, buyCard, endTurn, playCard, startDc } from '../utils/dcLogic'

const SEATS: [string, string][] = [['p0', 'You'], ['p1', 'Sam'], ['p2', 'Priya'], ['p3', 'Jo']]
export const RW_LAB_SEATS = SEATS.map(([id, name]) => ({ id, name }))

/** A started Rework game on the lab's table, before the draft (`draft`) or after it with `turn`'s turn begun. */
function table(turn = 'p0', draft = false): DcState {
  const lobby = buildInitialReworkState('LAB', 'p0', 'You')
  for (const [id, name] of SEATS.slice(1)) {
    lobby.players[id] = buildDcPlayer(id, name, false, lobby.seatOrder.length)
    lobby.seatOrder.push(id)
  }
  let st = startDc(lobby, 5150) as DcState
  if (draft) return st
  for (let i = 0; i < 8 && st.pending; i++) st = answerNext(st, pr => ({ cards: pr.cards.slice(0, 1) })) ?? st
  st.turn = { ...(st.turn as NonNullable<DcState['turn']>), pid: turn }
  st.queue = []
  st.pending = undefined
  delete st.pending
  st.lineUp = ['rwBruceWayne#50', 'rwBatarang#50', 'rwGrapplingGun#50', 'rwLatentPower#50', 'rwSinestro#50', 'rwZatanna#50', 'rwSteel#50', 'rwRobin#50']
  st.superVillains = ['rwRasAlGhul#0', 'rwMetallo#0', 'rwDeathstroke#0', 'rwClayface#0', 'rwNeron#0', 'rwParallax#0', 'rwZoom#0', 'rwHush#0']
  st.svFaceUp = true
  st.players[turn].hand = ['punch#50', 'kick#50', 'rwNightwing#50', 'rwBlackCanary#50', 'vulnerability#50']
  st.log = [{ n: 2, kind: 'turn', by: turn }]
  st.logCount = 2
  return st
}
const play = (pid: string, inst: string, wait = 900): LabStep => ({ wait, run: s => playCard(s, pid, inst) })
const answer = (pid: string, cards: string[], wait = 1400, option?: string): LabStep => ({ wait, run: s => answerDc(s, pid, { cards, ...(option ? { option } : {}) }) })
const ability = (pid: string, key: string, wait = 1100): LabStep => ({ wait, run: s => activateDcAbility(s, pid, key) })
const end = (pid: string, wait = 900): LabStep => ({ wait, run: s => endTurn(s, pid) })
const hand = (st: DcState, pid: string, cards: string[]) => { st.players[pid].hand = cards; return st }

export const RW_SCENARIOS: LabScenario[] = [
  {
    id: 'draft', title: '1 · The Backstory draft', me: 'p0',
    note: 'Three Backstories each: keep one (tap it, KEEP), the other two go to the player on your left; then keep one of the two passed to you. The other seats choose for themselves.',
    build: () => table('p0', true), steps: [],
  },
  {
    id: 'pips', title: '2 · Pips: a Street card makes Street cards cheaper', me: 'p0', view: 'rack',
    note: 'On the rack Bruce Wayne costs 6 and Batarang 2. Play Nightwing (Street): Bruce Wayne drops to 5 (one pip); Batarang (no pip) stays 2. The type line says each card\'s source and pips (a stand-in until design draws them).',
    build: () => table(), steps: [play('p0', 'rwNightwing#50', 600)],
  },
  {
    id: 'transform', title: '3 · Transform: Bruce Wayne becomes Batman', me: 'p0',
    note: 'Bruce Wayne, two Kicks: 5 Power. The chip row offers "Transform into Batman · 4 Power"; USE it: he flips on the table (Batman from the next time he\'s played) and the Power drops to 1.',
    build: () => hand(table(), 'p0', ['rwBruceWayne#51', 'kick#50', 'kick#51', 'punch#50', 'vulnerability#50']),
    steps: [play('p0', 'rwBruceWayne#51', 400), play('p0', 'kick#50', 900), play('p0', 'kick#51', 900), ability('p0', 'tf:rwBruceWayne#51', 1300)],
  },
  {
    id: 'accelerate', title: '4 · Accelerate: The Speed Force plays the deck', me: 'p0',
    note: 'The Speed Force: Accelerate twice plays Kid Flash and Reverse-Flash off the top of your deck; Kid Flash\'s own Accelerate is the third and last this turn.',
    build: () => { const s = hand(table(), 'p0', ['rwSpeedForce#50', 'punch#50', 'vulnerability#50']); s.players.p0.deck = ['rwKidFlash#50', 'rwReverseFlash#50', 'kick#52', 'kick#53', ...s.players.p0.deck]; return s },
    steps: [play('p0', 'rwSpeedForce#50', 400)],
  },
  {
    id: 'mimic', title: '5 · Mimic: The Question copies a Pack card', me: 'p0',
    note: 'The Question (Mimic 4): pick a card in the Pack costing 4 or less (COPY); its text resolves for you and it stays in the Pack.',
    build: () => hand(table(), 'p0', ['rwTheQuestion#50', 'punch#50', 'kick#50']),
    steps: [play('p0', 'rwTheQuestion#50', 400), answer('p0', ['rwGrapplingGun#50'], 1600)],
  },
  {
    id: 'mod', title: '6 · Mod: a Plasma Coil on the Grappling Gun', me: 'p0',
    note: 'Grappling Gun, then Plasma Coil: the Coil attaches to the Gun (its +2 now, and every time the Gun is played); the Gun\'s type line says "Mod: Plasma Coil".',
    build: () => hand(table(), 'p0', ['rwGrapplingGun#51', 'rwPlasmaCoil#50', 'punch#50']),
    steps: [play('p0', 'rwGrapplingGun#51', 400), play('p0', 'rwPlasmaCoil#50', 1100)],
  },
  {
    id: 'ritual', title: '7 · Ritual: Zatanna, then next turn', me: 'p0',
    note: 'Zatanna is set aside (IN FRONT OF YOU · Ritual). END TURN; the others pass; at the start of your next turn she resolves (draw 2: a 7-card hand) and goes to your discard pile.',
    build: () => hand(table(), 'p0', ['rwZatanna#51', 'punch#50']),
    steps: [play('p0', 'rwZatanna#51', 400), end('p0', 1400), end('p1', 1600), end('p2', 1600), end('p3', 1600)],
  },
  {
    id: 'deploy', title: '8 · Deploy: LexCorp Warsuit and its upkeep', me: 'p0',
    note: 'The Warsuit stays in play after your turn. At the start of your next turn: keep it (pick it, then a card to discard) and it works again (+3), or let it go to your discard pile.',
    build: () => hand(table(), 'p0', ['rwLexcorpWarsuit#50', 'punch#50']),
    steps: [play('p0', 'rwLexcorpWarsuit#50', 400), end('p0', 1400), end('p1', 1600), end('p2', 1600), end('p3', 1600)],
  },
  {
    id: 'attack', title: '9 · Attack and Defend: Sinestro', me: 'p0',
    note: 'Sinestro attacks: Sam discards Hex Ward to ignore it and draws 2; Priya and Jo each discard a card.',
    build: () => { const s = hand(table(), 'p0', ['rwSinestro#51', 'punch#50']); s.players.p1.hand = ['rwHexWard#50', 'punch#60', 'punch#61']; return s },
    steps: [play('p0', 'rwSinestro#51', 400)],
  },
  {
    id: 'pack', title: '10 · The Pack: bought out, then a new one', me: 'p0', view: 'rack',
    note: 'The Pack doesn\'t refill: each card bought leaves a gap. Buy the last ones and END TURN: a new Pack of 8 is dealt in the clean-up.',
    build: () => { const s = table(); s.turn!.power = 40; s.lineUp = ['rwBatarang#50', '', '', 'rwRobin#50', '', '', '', '']; return s },
    steps: [{ wait: 700, run: s => buyCard(s, 'p0', { from: 'lineUp', inst: 'rwBatarang#50' }) }, { wait: 900, run: s => buyCard(s, 'p0', { from: 'lineUp', inst: 'rwRobin#50' }) }, end('p0', 1200)],
  },
  {
    id: 'pack12', title: '10b · The Pack at 12 (a six-player Pack)', me: 'p0', view: 'rack',
    note: 'Twelve cells in two columns, three of them bought (each gap names the buyer). Nothing scrolls, even at 375 × 667: the cells share the height and drop their text when short.',
    build: () => {
      const s = table()
      s.turn!.power = 6
      s.lineUp = ['rwBatmobile#50', 'rwHalJordan#50', '', 'rwJohnConstantine#50', 'rwStarfire#50', 'rwTheQuestion#50', 'rwMobiusChair#50', '', 'rwSinestro#50', 'rwLadyShiva#50', 'rwHelmetOfFate#50', '']
      return s
    },
    steps: [play('p0', 'rwNightwing#50', 600)],
  },
  {
    id: 'stall', title: '11 · The stall valve: clear the Pack', me: 'p0',
    note: 'At the start of your turn, with half the Pack or less left, the chip row offers "Clear the Pack": the leftovers go under the main deck and a new Pack is dealt.',
    build: () => { const s = table(); s.lineUp = ['rwSteel#50', '', '', '', 'rwSinestro#50', '', '', 'rwBruceWayne#50']; return s },
    steps: [ability('p0', 'clearPack', 900)],
  },
  {
    id: 'villain', title: '12 · Defeat a Super-Villain; Conquer; the next one appears', me: 'p0', view: 'rack',
    note: 'Kilowog (Conquer: draw 2), then defeat Ra\'s al Ghul for 8: Conquer draws 2. END TURN: Metallo appears and every player gains a Weakness (Defend could stop it).',
    build: () => { const s = hand(table(), 'p0', ['rwKilowog#50', 'punch#50']); s.turn!.power = 8; return s },
    steps: [play('p0', 'rwKilowog#50', 500), { wait: 1200, run: s => buyCard(s, 'p0', { from: 'superVillain' }) }, end('p0', 1800)],
  },
  {
    id: 'corrupt', title: '14 · Corrupt: John Constantine’s deal', me: 'p0',
    note: 'John Constantine: the card call in Magic’s colours. CORRUPT (a Weakness to your discard pile, then draw 2) or STAY CLEAN (just the +2 Power).',
    build: () => hand(table(), 'p0', ['rwJohnConstantine#50', 'punch#50', 'kick#50']),
    steps: [play('p0', 'rwJohnConstantine#50', 400)],
  },
  {
    id: 'mutate', title: '15 · Mutate: Starfire forks, then both', me: 'p0',
    note: 'Starfire alone: MUTATE! with A (+3) and B (+1 · draw 1); BOTH is dashed. Tap A to take it. Then Kid Flash and a second Starfire: another Metahuman played, so both, with BOTH!.',
    build: () => hand(table(), 'p0', ['rwStarfire#50', 'rwKidFlash#51', 'rwStarfire#51', 'punch#50']),
    steps: [play('p0', 'rwStarfire#50', 400), answer('p0', [], 1800, 'a'), play('p0', 'rwKidFlash#51', 900), play('p0', 'rwStarfire#51', 1200)],
  },
  {
    id: 'hush', title: '16 · Hush: locked, then unlocked by a flip', me: 'p0', view: 'rack',
    note: 'Hush on top with nothing flipped in play: the tile says NEEDS A FLIPPED CARD IN PLAY (tap it for the reason, naming Bruce Wayne). Back on the hand, play Bruce Wayne and the Kicks, flip him: the lock opens (UNLOCKED!).',
    build: () => {
      const s = hand(table(), 'p0', ['rwBruceWayne#51', 'kick#50', 'kick#51', 'kick#52', 'punch#50'])
      s.superVillains = ['rwHush#0', ...s.superVillains.filter(x => x !== 'rwHush#0')]
      return s
    },
    steps: [],
  },
  {
    id: 'end', title: '13 · The last Super-Villain: the end and the VP breakdown', me: 'p0', view: 'rack',
    note: 'Defeat Zoom, the last Super-Villain: the game ends at once. The final count goes through each kind of card (Double Life shows what it earned), then the end screen; tap a row for that player\'s cards.',
    build: () => {
      const s = table()
      s.turn!.power = 10
      s.superVillains = ['rwZoom#0']
      s.players.p0.discard.push('rwDoubleLife#50', 'rwBatman#50', 'rwShazam#50', 'rwManBat#50', 'weakness#50')
      s.players.p1.discard.push('rwJoker#50', 'rwRasAlGhul#0')
      return s
    },
    steps: [{ wait: 800, run: s => buyCard(s, 'p0', { from: 'superVillain' }) }],
  },
]
