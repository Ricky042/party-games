// Skull: coasters on a felt table by candlelight, seen from above. A face-down stack, one flipped to a rose and one
// to a skull (it wobbles now and then), the rest face down in Skull's rings card back. Skull's rose lamp.
import type { ReactNode } from 'react'
import { ArtSvg, tm } from './ArtSvg'

function Back({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g>
      <circle cx={x} cy={y + 2.5} r={r} fill="#1A0A0B" opacity=".5" />
      <circle cx={x} cy={y} r={r} fill="#CBBEA3" />
      <circle cx={x} cy={y} r={r - 3} fill="#7A323B" />
      {[0.72, 0.48, 0.24].map(k => <circle key={k} cx={x} cy={y} r={(r - 3) * k} fill="none" stroke="#FFCCCF" strokeOpacity=".45" strokeWidth="1.2" />)}
    </g>
  )
}

function Face({ x, y, r, children, cls }: { x: number; y: number; r: number; children: ReactNode; cls?: string }) {
  return (
    <g className={cls} style={cls ? tm(6.5, -2) : undefined}>
      <circle cx={x} cy={y + 2.5} r={r} fill="#1A0A0B" opacity=".5" />
      <circle cx={x} cy={y} r={r} fill="#CBBEA3" />
      <circle cx={x} cy={y} r={r - 3} fill="#EAE0CB" />
      {children}
    </g>
  )
}

export function SkullArt() {
  return (
    <ArtSvg>
      <defs>
        <radialGradient id="ma-sk-felt" cx=".55" cy=".55" r=".75">
          <stop offset="0" stopColor="#6A2E33" />
          <stop offset="1" stopColor="#220E10" />
        </radialGradient>
        <pattern id="ma-sk-nap" width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r=".7" fill="#000" />
          <circle cx="4.5" cy="4.5" r=".5" fill="#FFF" />
        </pattern>
        <radialGradient id="ma-sk-candle" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#FFC98A" stopOpacity=".28" />
          <stop offset="1" stopColor="#FFC98A" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ma-sk-vig" cx=".5" cy=".5" r=".7">
          <stop offset=".6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".45" />
        </radialGradient>
      </defs>
      <rect width="358" height="150" fill="url(#ma-sk-felt)" />
      <rect width="358" height="150" fill="url(#ma-sk-nap)" opacity=".06" />
      <ellipse cx="200" cy="86" rx="170" ry="100" fill="url(#ma-sk-candle)" className="ma-flicker" style={tm(2.8)} />
      <Back x={56} y={124} r={28} />
      <Back x={60} y={118} r={28} />
      <Back x={64} y={112} r={28} />
      <Back x={338} y={130} r={30} />
      <Back x={128} y={148} r={22} />
      <Face x={174} y={96} r={34}>
        <path d="M174 98c-10 10-16 18-16 18M174 98q12 6 18 16" stroke="#4E7A3A" strokeWidth="2.4" fill="none" />
        <path d="M162 108q-10-2-10 6 8 2 10-6zM186 108q10-2 10 6-8 2-10-6z" fill="#5E8E44" />
        <circle cx="174" cy="88" r="13" fill="#B42A36" />
        <path d="M174 76c-8 0-12 6-10 12 3-6 8-8 14-4 4-4 6-6 4-8-2-1-5 0-8 0z" fill="#D8424E" />
        <circle cx="174" cy="88" r="7" fill="#8E1E28" />
        <path d="M170 88q4-6 8 0-4 4-8 0z" fill="#D8424E" />
      </Face>
      <Face x={268} y={74} r={34} cls="ma-wobble">
        <circle cx="268" cy="68" r="15" fill="#1F1A15" />
        <rect x="259" y="74" width="18" height="14" rx="3" fill="#1F1A15" />
        <circle cx="262" cy="68" r="4.4" fill="#EAE0CB" />
        <circle cx="274" cy="68" r="4.4" fill="#EAE0CB" />
        <path d="M268 74l-2.4 4h4.8z" fill="#EAE0CB" />
        <path d="M263 82v6M268 82v6M273 82v6" stroke="#EAE0CB" strokeWidth="1.6" />
      </Face>
      <rect width="358" height="150" fill="url(#ma-sk-vig)" />
    </ArtSvg>
  )
}
