// Heat: the upgrade cards 1 to 66 (docs/data/heat-upgrades.md, from the wiki list the user pasted). 1-17 Regular, 18-48
// Advanced, 49-66 the three expansions (not owned: 0 copies, so no deck holds them). 2 copies of every owned card
// (17 x 2 = 34 Regular, 31 x 2 = 62 Advanced: the box's counts). Cards 17 and 48 are plain Heat cards.
import type { HeatCardDef } from '../../types/heatData'

type Sym = Partial<Pick<HeatCardDef, 'plus' | 'heat' | 'scrap' | 'limit' | 'cool' | 'slip' | 'destress' | 'salvage' | 'refresh' | 'direct' | 'accel' | 'once' | 'superCool' | 'draft' | 'extraSlip'>>
type SetId = HeatCardDef['set']

const SET_OF = (no: number): SetId => (no <= 17 ? 'regular' : no <= 48 ? 'advanced' : no <= 54 ? 'heavy-rain' : no <= 60 ? 'tunnel-vision' : 'rocky-roads')

function card(no: number, type: string, speed: number[], s: Sym = {}): HeatCardDef {
  const set = SET_OF(no)
  return {
    id: `g${no}`, no, set, type, speed, plus: 0, heat: 0, scrap: 0, limit: 0, cool: 0, slip: 0, destress: 0, salvage: 0,
    refresh: false, direct: false, accel: false, once: false, asHeat: no === 17 || no === 48, superCool: 0, draft: 0, extraSlip: false,
    copies: set === 'regular' || set === 'advanced' ? 2 : 0, ...s,
  }
}

const WD = '4 Wheel Drive', BODY = 'Bodywork', BRAKES = 'Brakes', COOL = 'Cooling system', RPM = 'R.P.M.', FUEL = 'Fuel', GAS = 'Gas pedal'
const SUSP = 'Suspension', TYRES = 'Tyres', TURBO = 'Turbocharger', WING = 'Wing', AIR = 'Air Intake', FRONT = 'Front Wing', SKIRTS = 'Sliding Skirts'

export const HEAT_UPGRADES: HeatCardDef[] = [
  card(1, WD, [4], { plus: 1 }),
  card(2, WD, [0], { plus: 3 }),
  card(3, WD, [0], { plus: 1, cool: 3 }),
  card(4, BODY, [3], { destress: 2 }),
  card(5, BODY, [5], { destress: 1 }),
  card(6, BODY, [1], { destress: 3 }),
  card(7, BRAKES, [1, 2, 3, 4], { heat: 1 }),
  card(8, BRAKES, [1, 3]),
  card(9, BRAKES, [2, 4]),
  card(10, BRAKES, [1, 5]),
  card(11, COOL, [6], { cool: 1, heat: 1 }),
  card(12, COOL, [1], { cool: 2 }),
  card(13, COOL, [3], { cool: 1 }),
  card(14, RPM, [1], { slip: 1 }),
  card(15, RPM, [2], { slip: 2 }),
  card(16, RPM, [3], { slip: 2 }),
  card(17, 'Heat', [0]),
  card(18, BODY, [6], { destress: 3, heat: 1 }),
  card(19, BODY, [2], { destress: 1, scrap: 2 }),
  card(20, BODY, [2], { destress: 1, slip: 1 }),
  card(21, COOL, [4], { scrap: 2, cool: 1 }),
  card(22, FUEL, [2], { salvage: 2 }),
  card(23, FUEL, [0], { plus: 1, salvage: 2, cool: 1 }),
  card(24, GAS, [1], { direct: true, scrap: 1 }),
  card(25, GAS, [2], { direct: true, scrap: 2 }),
  card(26, GAS, [3], { direct: true, scrap: 3 }),
  card(27, GAS, [4], { direct: true, heat: 1, cool: 1 }),
  card(28, GAS, [1], { direct: true, scrap: 5, accel: true }),
  card(29, RPM, [0], { plus: 1, slip: 3 }),
  card(30, RPM, [1], { heat: 1, slip: 3 }),
  card(31, RPM, [1, 2], { slip: 1 }),
  card(32, SUSP, [2], { destress: 1, refresh: true }),
  card(33, SUSP, [2], { cool: 1, refresh: true }),
  card(34, SUSP, [4], { refresh: true }),
  card(35, SUSP, [1], { slip: 1, refresh: true }),
  card(36, TYRES, [2], { cool: 3, limit: -1 }),
  card(37, TYRES, [1], { scrap: 2, limit: 1 }),
  card(38, TYRES, [2], { scrap: 2, limit: 1 }),
  card(39, TYRES, [3], { cool: 2, limit: -1 }),
  card(40, TYRES, [0], { plus: 1, cool: 1, slip: 1, limit: 1 }),
  card(41, TYRES, [0], { plus: 2, limit: 2 }),
  card(42, TURBO, [7], { heat: 2, cool: 3 }),
  card(43, TURBO, [8], { heat: 1, scrap: 6 }),
  card(44, WING, [4], { heat: 1, scrap: 2, limit: 2 }),
  card(45, WING, [3], { heat: 1, scrap: 2, limit: 2 }),
  card(46, WING, [6], { heat: 2, limit: 3 }),
  card(47, WD, [0], { plus: 1, accel: true }),
  card(48, 'Heat', [0]),
  // expansions: data only (0 copies)
  card(49, AIR, [1], { superCool: 1, salvage: 4, limit: -1 }),
  card(50, AIR, [0], { destress: 1, superCool: 1, slip: 1 }),
  card(51, AIR, [1], { scrap: 1, cool: 1, superCool: 1 }),
  card(52, AIR, [3], { scrap: 3, superCool: 1 }),
  card(53, AIR, [4], { scrap: 4, superCool: 1 }),
  card(54, AIR, [0], { plus: 1, superCool: 1, limit: -1, refresh: true }),
  card(55, FRONT, [0], { plus: 1, draft: 3 }),
  card(56, FRONT, [0], { direct: true, draft: 1, refresh: true }),
  card(57, FRONT, [2], { draft: 2, salvage: 2, scrap: 5 }),
  card(58, FRONT, [3], { draft: 1, scrap: 3, limit: 1 }),
  card(59, FRONT, [4], { draft: 1, refresh: true, scrap: 4 }),
  card(60, FRONT, [6], { draft: 2, heat: 1 }),
  card(61, SKIRTS, [0], { plus: 1, extraSlip: true, limit: 1, destress: 1 }),
  card(62, SKIRTS, [1], { extraSlip: true, slip: 1 }),
  card(63, SKIRTS, [1], { extraSlip: true, refresh: true }),
  card(64, SKIRTS, [2], { direct: true, extraSlip: true }),
  card(65, SKIRTS, [2, 3], { extraSlip: true }),
  card(66, SKIRTS, [4, 6], { extraSlip: true, heat: 1 }),
]
