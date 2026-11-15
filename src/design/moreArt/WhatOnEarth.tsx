// What On Earth Are You Talking About?: the Earth from space in What On Earth's pink lamp, a flying saucer (the
// game's motif) beaming down at it, and the clues going up: speech bubbles of letter tiles and little shapes (a star,
// a heart, a question mark), green team on one side, blue on the other. Stars twinkle, the saucer bobs, its beam and
// the bubbles pulse.
import { ArtSvg, tm } from './ArtSvg'

const STARS: [number, number][] = [[150, 14], [214, 34], [236, 10], [262, 22], [342, 64], [118, 30], [182, 52], [96, 56], [348, 12], [30, 92]]
const SERIF = "'Bodoni Moda', Georgia, serif"

function Tile({ x, y, ch, r = 0 }: { x: number; y: number; ch: string; r?: number }) {
  return (
    <g transform={`rotate(${r} ${x + 7} ${y + 8})`}>
      <rect x={x} y={y + 1.5} width="14" height="16" rx="2.5" fill="#6D3562" />
      <rect x={x} y={y} width="14" height="16" rx="2.5" fill="#FFF6EC" />
      <text x={x + 7} y={y + 12.2} textAnchor="middle" fontFamily={SERIF} fontWeight="700" fontSize="11" fill="#3C2537">{ch}</text>
    </g>
  )
}

export function WhatOnEarthArt() {
  return (
    <ArtSvg>
      <defs>
        <radialGradient id="ma-woe-space" cx=".7" cy=".7" r=".9">
          <stop offset="0" stopColor="#4B3045" />
          <stop offset=".6" stopColor="#2A1926" />
          <stop offset="1" stopColor="#1C0E19" />
        </radialGradient>
        <radialGradient id="ma-woe-sea" cx=".36" cy=".32" r=".75">
          <stop offset="0" stopColor="#7FC4F0" />
          <stop offset=".6" stopColor="#2F78B8" />
          <stop offset="1" stopColor="#173E72" />
        </radialGradient>
        <linearGradient id="ma-woe-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F6DC2E" stopOpacity=".55" />
          <stop offset="1" stopColor="#F6DC2E" stopOpacity="0" />
        </linearGradient>
        <clipPath id="ma-woe-globe"><circle cx="232" cy="104" r="40" /></clipPath>
      </defs>
      <rect width="358" height="150" fill="url(#ma-woe-space)" />
      {STARS.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 3 ? 0.8 : 1.3} fill="#FDCDF0" className="ma-twinkle" style={tm(2.4 + (i % 4) * 0.8, -i * 0.6)} />
      ))}
      {/* the Earth */}
      <circle cx="232" cy="104" r="52" fill="#EEA0DC" opacity=".08" />
      <circle cx="232" cy="104" r="45" fill="#EEA0DC" opacity=".12" />
      <circle cx="232" cy="104" r="40" fill="url(#ma-woe-sea)" />
      <g clipPath="url(#ma-woe-globe)">
        <path d="M206 78q10-8 22-2t8 14q-6 8-16 4t-12 6q-8-4-6-12t4-10z" fill="#5FAE6E" />
        <path d="M240 96q12-4 18 6t-2 20q-8 8-14 2t-4-14q-4-10 2-14z" fill="#5FAE6E" />
        <path d="M212 118q8-2 10 6t-6 8q-8-2-6-8z" fill="#7CC27A" />
        <path d="M246 70q8-2 14 4t-4 6q-8 0-10-4z" fill="#7CC27A" />
        <path d="M204 92q30-6 58 4" fill="none" stroke="#FFFFFF" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" className="ma-drift" style={tm(8)} />
        <path d="M214 132q20 4 40-2" fill="none" stroke="#FFFFFF" strokeOpacity=".4" strokeWidth="2.4" strokeLinecap="round" className="ma-drift" style={tm(10, -3)} />
        <path d="M232 64a40 40 0 0 1 0 80a28 40 0 0 0 0-80z" fill="#1C0E19" opacity=".35" />
      </g>
      <circle cx="232" cy="104" r="40.5" fill="none" stroke="#FDCDF0" strokeOpacity=".55" strokeWidth="1.2" />
      {/* the saucer and its beam */}
      <g className="ma-bob" style={tm(3.6)}>
        <path d="M292 40l-30 34h22z" fill="url(#ma-woe-beam)" className="ma-pulse" style={tm(2.4)} />
        <ellipse cx="294" cy="30" rx="10" ry="8" fill="#BCE2FF" opacity=".85" />
        <ellipse cx="294" cy="36" rx="26" ry="7" fill="#C7BFD0" />
        <ellipse cx="294" cy="34.5" rx="26" ry="5" fill="#E9E3EF" />
        <ellipse cx="294" cy="40" rx="12" ry="3" fill="#6D3562" />
        {[276, 287, 301, 312].map((x, i) => (
          <circle key={x} cx={x} cy="37" r="1.6" fill="#F6DC2E" className="ma-twinkle" style={tm(1.4, -i * 0.35)} />
        ))}
      </g>
      {/* the green team's bubble: letters */}
      <g className="ma-pulse" style={tm(4.2)}>
        <path d="M24 78h112a10 10 0 0 1 10 10v20a10 10 0 0 1-10 10H90l-6 10-4-10H24a10 10 0 0 1-10-10V88a10 10 0 0 1 10-10z" fill="#83D494" opacity=".22" />
      </g>
      <path d="M24 78h112a10 10 0 0 1 10 10v20a10 10 0 0 1-10 10H90l-6 10-4-10H24a10 10 0 0 1-10-10V88a10 10 0 0 1 10-10z" fill="none" stroke="#83D494" strokeWidth="1.6" />
      <Tile x={26} y={89} ch="S" r={-6} />
      <Tile x={45} y={88} ch="E" r={3} />
      <Tile x={64} y={89} ch="A" r={-2} />
      <path d="M92 97l2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.5-4.5 2.5 1-5-3.7-3.4 5-.6z" fill="#F6DC2E" />
      <path d="M118 100q-6-6-1-9t6 3q1-6 6-3t-1 9l-5 5z" fill="#FF7062" />
      {/* the blue team's bubble: a question */}
      <g className="ma-bob" style={tm(4.8, -2)}>
        <path d="M300 80h40a8 8 0 0 1 8 8v12a8 8 0 0 1-8 8h-24l-8 7 1-7h-9a8 8 0 0 1-8-8V88a8 8 0 0 1 8-8z" fill="#2A1926" stroke="#88C1FF" strokeWidth="1.6" />
        <text x="313" y="101" textAnchor="middle" fontFamily={SERIF} fontWeight="700" fontSize="16" fill="#88C1FF">?</text>
        <rect x="324" y="88" width="13" height="14" rx="2.5" fill="#FFF6EC" transform="rotate(8 330 95)" />
        <text x="330.5" y="99" textAnchor="middle" fontFamily={SERIF} fontWeight="700" fontSize="10" fill="#3C2537" transform="rotate(8 330 95)">W</text>
      </g>
      <Tile x={160} y={52} ch="R" r={-12} />
      <circle cx="178" cy="132" r="3" fill="#EEA0DC" opacity=".6" />
      <circle cx="170" cy="140" r="1.6" fill="#EEA0DC" opacity=".5" />
    </ArtSvg>
  )
}
