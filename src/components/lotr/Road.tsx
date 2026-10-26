// Duel for Middle-earth: the Quest of the Ring as a road across the sky (spec E "Road"): 29 spaces, the lead
// between the Nazgûl and Frodo and Sam, the bonus spaces still to come, the steps left to Mount Doom.
import type { LotrState, Side } from '../../types/lotr'
import { QUEST_BONUSES, QUEST_END } from '../../data/lotrCards'
import { AMBER, EMBER, Mark, SideToken } from './Parts'

/** Road geometry: 29 spaces from x 20 to 342 on a gentle curve, baseline y0 (E). */
export const roadX = (i: number) => 20 + i * (322 / 28)
export const roadY = (i: number, y0: number) => y0 - Math.sin(i / 28 * Math.PI * 1.6) * 8 - i * 0.2

/** Where the two characters stand on the drawn road: Frodo and Sam start at 14, the Nazgûl ride along with them. */
export function roadPositions(st: LotrState, fellowship?: string, sauron?: string) {
  const f = fellowship ? st.players[fellowship]?.quest ?? 0 : 0
  const s = sauron ? st.players[sauron]?.quest ?? 0 : 0
  return { hob: QUEST_END + f, naz: f + s, f, s }
}

export function Road({ st, hob, naz, ghost, y0, fellowship, sauron, sideMe, gap }: {
  st: LotrState; hob: number; naz: number; ghost?: number | null; y0: number; fellowship: string; sauron: string; sideMe: Side; gap: number
}) {
  const X = roadX, Y = (i: number) => roadY(i, y0)
  const pts = (a: number, b: number) => Array.from({ length: Math.max(0, b - a) + 1 }, (_, k) => `${X(a + k)},${Y(a + k)}`).join(' ')
  const f = st.players[fellowship]?.quest ?? 0
  const s = st.players[sauron]?.quest ?? 0
  // the bonus spaces still to come for each character (the Nazgûl's ride along with Frodo and Sam)
  const rings = [
    ...QUEST_BONUSES.filter(b => b.at > s).map(b => f + b.at),
    ...QUEST_BONUSES.filter(b => b.at > f).map(b => QUEST_END + b.at),
  ]
  const close = gap <= 3
  const leadColour = close ? EMBER : AMBER
  return (
    <>
      <svg width={375} height={y0 + 20} className="abs" style={{ left: 0, top: 0 }} aria-hidden>
        <polyline points={pts(0, 28)} fill="none" stroke="#F3EEE4" strokeWidth={1.5} strokeDasharray="1 5" strokeLinecap="round" opacity={0.6} />
        {naz < hob && <polyline points={pts(naz, hob)} fill="none" stroke={leadColour} strokeWidth={3} strokeLinecap="round" style={{ transition: 'all 180ms linear' }} />}
        {ghost != null && ghost < naz && <polyline points={pts(ghost, naz)} fill="none" stroke={EMBER} strokeWidth={5} strokeLinecap="round" />}
      </svg>
      {rings.map(i => <span key={`r${i}`} className="abs" style={{ left: X(i) - 3, top: Y(i) - 3, width: 6, height: 6, borderRadius: '50%', border: '1.5px solid #F3EEE4', background: '#1A1A1E' }} />)}
      {ghost != null && <span className="abs ghost" style={{ left: X(ghost) - 12, top: Y(ghost) - 26 }}><SideToken side="sauron" size={24} /></span>}
      <span className="abs" style={{ left: X(naz) - 12, top: Y(naz) - 26, transition: 'left 180ms cubic-bezier(.2,.8,.2,1), top 180ms cubic-bezier(.2,.8,.2,1)', zIndex: naz >= hob ? 3 : 2 }}><SideToken side="sauron" size={24} /></span>
      <span className="abs" style={{ left: X(hob) - 12, top: Y(hob) - 26, transition: 'left 180ms cubic-bezier(.2,.8,.2,1), top 180ms cubic-bezier(.2,.8,.2,1)', zIndex: 2 }}><SideToken side="fellowship" size={24} /></span>
      {hob < 28 && <span className="abs" style={{ left: X(28) - 10, top: Y(28) - 24, color: EMBER }}><Mark name="parts/mountDoom" size={20} /></span>}
      {naz < hob && <span className="abs" style={{ left: X((naz + hob) / 2) - 13, top: y0 + 10, width: 26, textAlign: 'center', font: '800 13px var(--ui)', color: leadColour }}>{gap}</span>}
      {hob < 28 && <span className="abs" style={{ left: X(28) - 14, top: y0 + 8, width: 28, textAlign: 'center', font: '800 13px var(--ui)', color: '#F3EEE4' }}>{28 - hob}</span>}
      <span className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
        {sideMe === 'fellowship' ? `Frodo and Sam are ${28 - hob} steps from Mount Doom; the Nazgûl ${gap} behind.` : `The Nazgûl are ${gap} steps behind Frodo and Sam, who are ${28 - hob} from Mount Doom.`}
      </span>
    </>
  )
}

