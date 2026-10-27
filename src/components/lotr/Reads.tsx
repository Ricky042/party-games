// Duel for Middle-earth: the parts of round 1 still in use beside round 2: an Alliance token as an icon formula (C4, R3),
// the Landmarks sheet (G) and How to play.
import type { ReactNode } from 'react'
import type { LotrState, TokenPower } from '../../types/lotr'
import { LANDMARKS, REGION_NAMES } from '../../data/lotrCards'
import { landmarkPrice, opponentOf } from '../../utils/lotrLogic'
import { Coin, EMBER, Mark, REGION_MARK, Ui } from './Parts'
import { SheetHead } from './SheetHead'
import type { MarkName } from './marks'

// ── an Alliance token as an icon formula (C4, R3) ───────────────────────────────────────────────────
const MiniColour = ({ t, children }: { t: string; children?: ReactNode }) => <span className={`mini t-${t}`}>{children}</span>
const Arrow = () => <Ui name="arrow" size={14} />
export function TokenFormula({ t }: { t: TokenPower }) {
  const m = (n: MarkName, s = 16) => <Mark name={n} size={s} />
  switch (t) {
    case 'elvesYellowAgain': return <><MiniColour t="yellow"><Coin size={10} /></MiniColour><Arrow /><Ui name="turn" size={20} /></>
    case 'elvesRedAnyRegion': return <><MiniColour t="red">{m('parts/banner', 12)}</MiniColour><Arrow /><Ui name="map" size={20} /></>
    case 'elvesAnySkill': return <>{m('skills/ruse', 14)}{m('skills/strength', 14)}{m('skills/courage', 14)}<span style={{ font: '800 13px var(--ui)' }}>…</span></>
    case 'dwarvesLandmarkNoExtra': return <><Ui name="tower" size={18} /><Arrow /><Coin size={18} n={0} /></>
    case 'dwarvesLandmarkAgain': return <><Ui name="tower" size={18} /><Arrow /><Ui name="turn" size={20} /></>
    case 'dwarvesGreenMoves': return <><MiniColour t="green">{m('races/dwarves', 12)}</MiniColour><Arrow />{m('parts/maneuverMove', 16)}{m('parts/maneuverMove', 16)}</>
    case 'hobbitsEagle': return <>{m('races/eagle', 26)}<span style={{ font: '800 16px var(--ui)' }}>=</span><Ui name="people" size={18} /></>
    case 'hobbitsBlueUnit': return <><MiniColour t="blue">{m('parts/ring', 12)}</MiniColour><Arrow /><Ui name="plus" size={14} /><span className="uf" /></>
    case 'hobbitsChainCoins': return <>{m('chains/horse', 18)}<Arrow /><Coin size={18} n={3} /></>
    case 'humansYellowQuest': return <><MiniColour t="yellow"><Coin size={10} /></MiniColour><Arrow /><Ui name="plus" size={14} />{m('parts/ring', 16)}</>
    case 'humansRedExtra': return <><MiniColour t="red">{m('parts/banner', 12)}</MiniColour><Arrow /><Ui name="plus" size={14} /><span className="uf" /></>
    case 'humansDiscardDouble': return <><i className="bk" style={{ width: 12, height: 16 }} /><Arrow /><Coin size={18} />×2</>
    case 'entsAgain': return <Ui name="turn" size={22} />
    case 'entsRemoveFortress': return <>{m('parts/fortress', 20)}<Ui name="close" size={14} color={EMBER} /></>
    case 'entsThreeActions': return <>{m('parts/maneuverRemoveUnit', 14)}<Coin size={14} n="−" />{m('parts/maneuverMove', 14)}<span style={{ font: '800 12px var(--ui)' }}>×3</span></>
    case 'wizardsQuest': return <>{m('parts/ring', 18)}{m('parts/ring', 18)}</>
    case 'wizardsUnits': return <><span className="uf" /><span className="uf" /></>
    case 'wizardsFromDiscard': return <><Ui name="cards" size={18} /><Arrow /><span className="chip" style={{ height: 22, padding: '0 6px', fontSize: 11 }}>free</span></>
  }
}

// ── the Landmarks sheet (G): the three face up, with their cost for you ─────────────────────────────
export function LandmarksSheet({ st, me, top, onRead, onClose }: { st: LotrState; me: string; top: (y: number) => string; onRead: (id: string) => void; onClose: () => void }) {
  const them = opponentOf(st, me)
  const built = (pid: string) => st.players[pid].landmarks.map(id => LANDMARKS[id].name).join(', ') || 'none yet'
  return (
    <>
      <div className="dimmer" onClick={onClose} />
      <div className="sheet plain" style={{ top: top(250) }}>
        <SheetHead lead={<span className="chip" style={{ height: 40 }}><Ui name="tower" size={18} /></span>} title="Landmarks" sub={st.landmarksOpen.length ? 'Face up now. A new one comes only with a new chapter.' : 'None face up until the next chapter.'} onClose={onClose} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
          {st.landmarksOpen.map(id => {
            const lm = LANDMARKS[id]
            const p = landmarkPrice(st, me, id)
            return (
              <button key={id} className="opt" onClick={() => onRead(id)} style={{ background: 'linear-gradient(#4A4A5C,#34344A)', boxShadow: '0 4px 0 #08090F' }}>
                <span style={{ width: 40, height: 40, borderRadius: '50%', background: '#E9E3D6', color: '#1E1C1A', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}><Ui name="tower" size={20} /></span>
                <div style={{ flex: 1 }}><div style={{ font: '400 18px/22px var(--disp)' }}>{lm.name}</div>
                  <span className="sht row" style={{ gap: 4 }}><Mark name={REGION_MARK[lm.region]} size={14} />{REGION_NAMES[lm.region]}{lm.units ? ` · ${lm.units} unit${lm.units === 1 ? '' : 's'}` : ''}</span></div>
                <span className="chip" style={{ background: '#1E1C1A' }}>{p.total === 0 ? 'Free' : <><Coin size={16} n={p.total} /></>}</span>
              </button>
            )
          })}
        </div>
        <div className="sht" style={{ marginTop: 14 }}>Built · you: {built(me)} · {st.players[them].name}: {built(them)}</div>
      </div>
    </>
  )
}

export function RulesSheet({ top, onClose }: { top: (y: number) => string; onClose: () => void }) {
  const p = { margin: '0 0 10px', font: '500 14px/20px var(--ui)' } as const
  return (
    <>
      <div className="dimmer" onClick={onClose} />
      <div className="sheet plain" style={{ top: top(90), display: 'flex', flexDirection: 'column' }}>
        <SheetHead title="How to play" onClose={onClose} />
        <div style={{ overflowY: 'auto', marginTop: 10, flex: 1 }}>
          <p style={p}>Three chapters of 20 cards. On your turn take a card nothing covers and play it (pay its coins, plus 1 coin for each skill you lack; free with its chaining symbol) or discard it for coins (1, 2, 3 by chapter). Or build a face-up Landmark.</p>
          <p style={p}><b>Win at once</b> three ways: the Quest (Frodo and Sam reach Mount Doom; the Nazgûl catch them), six different Race symbols on your green cards, or being present in all seven Regions. Otherwise, after chapter III, most Regions held wins.</p>
          <p style={p}>Grey cards give skills each turn. Yellow: coins. Blue: Quest steps. Green: a Race; two of one Race, or three different (once a game), bring an Alliance token. Red: units in one of two Regions. Purple (chapter III): move units, cost your opponent coins, remove enemy units.</p>
          <p style={p}>Units arriving where the enemy has units remove one of each until one side is gone. Fortresses don't fight and can't be removed by units. Every third Quest step has a bonus: a coin, a unit, another turn, an enemy fortress removed.</p>
        </div>
      </div>
    </>
  )
}

