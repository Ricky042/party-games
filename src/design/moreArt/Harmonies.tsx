// Harmonies: a calm morning over soft terraced hills in Harmonies' moss lamp, and in front a corner of a player's
// board: hex tokens stacked into a landscape (water, a field, a building, trees of trunk and leaves, a mountain) with
// animal cubes settled on it. The clouds drift, the water shimmers, a bird bobs over the hills.
import type { ReactNode } from 'react'
import { ArtSvg, Cloud, tm } from './ArtSvg'

const R = 13         // token radius
const SQ = 0.55      // the board is seen from above at a slant
const TH = 4.5       // a token's thickness

/** The token colours (top, side): the game's six landscape tokens. */
const TOK = {
  water: ['#5FA8D6', '#3A7AA6'], field: ['#E6C552', '#B8962E'], building: ['#C9573F', '#8E3A2A'],
  trunk: ['#9A6A3E', '#6C4626'], leaves: ['#6FAE48', '#4A7E2E'], mountain: ['#9AA0A6', '#6C7278'],
} as const
type Tok = keyof typeof TOK

const pt = (cx: number, cy: number, k: number) => {
  const a = (Math.PI / 3) * k
  return [cx + R * Math.cos(a), cy + R * SQ * Math.sin(a)] as const
}
const poly = (cx: number, cy: number) => Array.from({ length: 6 }, (_, k) => pt(cx, cy, k).join(',')).join(' ')
/** The visible side band: the lower half of the hexagon, dropped by TH. */
const side = (cx: number, cy: number) => {
  const lower = [0, 1, 2, 3].map(k => pt(cx, cy, k))
  return [...lower.map(([x, y]) => `${x},${y + TH}`), ...lower.reverse().map(([x, y]) => `${x},${y}`)].join(' ')
}

/** A stack of tokens on one space, bottom first; `top` draws on the top token (an animal cube). */
function Stack({ cx, cy, toks, top }: { cx: number; cy: number; toks: Tok[]; top?: ReactNode }) {
  return (
    <g>
      <ellipse cx={cx} cy={cy + TH + 1} rx={R + 1} ry={R * SQ * 0.95} fill="#2C3116" opacity=".35" />
      {toks.map((t, i) => {
        const y = cy - i * TH
        return (
          <g key={i}>
            <polygon points={side(cx, y)} fill={TOK[t][1]} />
            <polygon points={poly(cx, y)} fill={TOK[t][0]} />
          </g>
        )
      })}
      {top && <g transform={`translate(${cx} ${cy - (toks.length - 1) * TH})`}>{top}</g>}
    </g>
  )
}

function Cube({ c }: { c: string }) {
  return (
    <g>
      <path d="M-4 -2l4-2 4 2v5l-4 2-4-2z" fill={c} />
      <path d="M-4 -2l4 2 4-2-4-2z" fill="#FFFFFF" opacity=".35" />
      <path d="M0 0v5l4-2v-5z" fill="#000" opacity=".2" />
    </g>
  )
}

export function HarmoniesArt() {
  const dx = R * 1.5
  const dy = R * SQ * Math.sin(Math.PI / 3)
  // flat-topped hexes: columns step dx across, alternate columns sit dy lower
  const at = (col: number, row: number) => [40 + col * dx, 112 + row * 2 * dy + (col % 2) * dy] as const
  return (
    <ArtSvg>
      <defs>
        <linearGradient id="ma-hm-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9DB4A8" />
          <stop offset=".55" stopColor="#D2DCB6" />
          <stop offset="1" stopColor="#EEE8C6" />
        </linearGradient>
      </defs>
      <rect width="358" height="150" fill="url(#ma-hm-sky)" />
      <circle cx="292" cy="40" r="22" fill="#FFF6D6" opacity=".35" />
      <circle cx="292" cy="40" r="14" fill="#FFF6D6" />
      <g className="ma-cloud" style={tm(64, -22)}><Cloud x={0} y={30} w={56} fill="#F6F3E4" opacity={0.85} /></g>
      <g className="ma-cloud" style={tm(80, -58)}><Cloud x={0} y={52} w={38} fill="#F6F3E4" opacity={0.7} /></g>
      {/* the terraced hills, far to near */}
      <path d="M0 78Q60 56 120 70T240 62T358 70V150H0z" fill="#B7C89A" />
      {[66, 72, 78].map(y => <path key={y} d={`M150 ${y}Q210 ${y - 10} 270 ${y - 2}T358 ${y + 2}`} fill="none" stroke="#D9E5B1" strokeWidth="1.2" opacity=".7" />)}
      <path d="M0 92Q70 72 150 86T300 80T358 84V150H0z" fill="#9AB27A" />
      {[90, 96].map(y => <path key={y} d={`M0 ${y + 4}Q70 ${y - 14} 150 ${y}T300 ${y - 4}`} fill="none" stroke="#C3D49A" strokeWidth="1.2" opacity=".6" />)}
      <path d="M0 104Q90 88 180 100T358 96V150H0z" fill="#7F9A5E" />
      {[252, 270, 330].map((x, i) => (
        <g key={x}>
          <rect x={x - 1} y={88 - i} width="2" height="8" fill="#5A4630" />
          <circle cx={x} cy={86 - i} r={5 + (i % 2)} fill="#5F8A44" />
        </g>
      ))}
      <g className="ma-bob" style={tm(3.2)}>
        <path d="M200 50q4-4 8 0q4-4 8 0" fill="none" stroke="#3E4A2A" strokeWidth="1.4" strokeLinecap="round" />
      </g>
      <g className="ma-bob" style={tm(2.7, -1)}>
        <path d="M228 60q3-3 6 0q3-3 6 0" fill="none" stroke="#3E4A2A" strokeWidth="1.2" strokeLinecap="round" />
      </g>
      {/* the board's corner */}
      <path d="M0 112Q120 104 358 110V150H0z" fill="#5E6B3A" />
      <path d="M0 112Q120 104 358 110" fill="none" stroke="#B7C86B" strokeWidth="1.4" opacity=".6" />
      {(() => {
        const S = (col: number, row: number, toks: Tok[], top?: ReactNode) => {
          const [x, y] = at(col, row)
          return <Stack key={`${col}-${row}`} cx={x} cy={y} toks={toks} top={top} />
        }
        return (
          <>
            {S(0, 0, ['field'])}
            {S(2, 0, ['trunk', 'leaves'])}
            {S(4, 0, ['mountain', 'mountain', 'mountain'], <Cube c="#E9E3D6" />)}
            {S(6, 0, ['mountain', 'mountain'])}
            {S(8, 0, ['water'])}
            {S(10, 0, ['water'])}
            {S(12, 0, ['water'])}
            {S(1, 0, ['building', 'building'], <path d="M-7 -3l7-6 7 6z" fill="#8E3A2A" />)}
            {S(3, 0, ['trunk', 'trunk', 'leaves'], <Cube c="#E07A3C" />)}
            {S(5, 0, ['field'], <Cube c="#C9A7E0" />)}
            {S(7, 0, ['water'])}
            {S(9, 0, ['water'])}
            {S(11, 0, ['field'])}
            {S(0, 1, ['trunk', 'leaves'])}
            {S(2, 1, ['field'])}
            {S(4, 1, ['leaves'])}
            {S(6, 1, ['water'])}
            {S(8, 1, ['water'])}
          </>
        )
      })()}
      <g className="ma-pulse" style={tm(3.4)} fill="#FFFFFF" opacity=".55">
        {[7, 8, 9].map(c => { const [x, y] = at(c, 0); return <path key={c} d={`M${x - 6} ${y - 0.5}q3-2 6 0t6 0`} stroke="#FFFFFF" strokeWidth="1" fill="none" /> })}
      </g>
    </ArtSvg>
  )
}
