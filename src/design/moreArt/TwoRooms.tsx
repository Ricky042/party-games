// Two Rooms and a Boom: two lit rooms side by side, red and blue, a hostage stepping through the door between them
// and a bomb with a fizzing fuse. The pendant lamps swing. Two Rooms' amber lamp for the building.
import { ArtSvg, tm } from './ArtSvg'

function Person({ x, fill, star }: { x: number; fill: string; star?: boolean }) {
  return (
    <g fill={fill}>
      <circle cx={x} cy={93} r={6} />
      <path d={`M${x - 9} 104q0-6 9-6t9 6v17h-18z`} />
      <rect x={x - 7} y={120} width={5} height={10} />
      <rect x={x + 2} y={120} width={5} height={10} />
      {star && <path d={`M${x} 102l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z`} fill="#F6DC2E" />}
    </g>
  )
}

function Lamp({ x, light }: { x: number; light: string }) {
  return (
    <g className="ma-sway" style={tm(4.6, x / -100)}>
      <rect x={x - 0.6} y={18} width={1.2} height={16} fill="#1E1006" />
      <path d={`M${x - 30} 130L${x - 8} 40h16L${x + 30} 130z`} fill={light} opacity=".14" />
      <path d={`M${x - 9} 41l3-7h12l3 7z`} fill="#1E1006" />
      <ellipse cx={x} cy={41} rx={5} ry={2} fill="#FFF0C8" />
    </g>
  )
}

export function TwoRoomsArt() {
  return (
    <ArtSvg>
      <defs>
        <linearGradient id="ma-tr-red" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3A1210" />
          <stop offset="1" stopColor="#7A2A22" />
        </linearGradient>
        <linearGradient id="ma-tr-blue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#101C38" />
          <stop offset="1" stopColor="#2A4A7A" />
        </linearGradient>
      </defs>
      <rect width="358" height="150" fill="#1E1006" />
      <rect x="0" y="18" width="172" height="112" fill="url(#ma-tr-red)" />
      <rect x="186" y="18" width="172" height="112" fill="url(#ma-tr-blue)" />
      <rect x="0" y="0" width="358" height="18" fill="#2B1B0D" />
      <rect x="0" y="16" width="358" height="3" fill="#4E341F" />
      <rect x="0" y="128" width="172" height="22" fill="#2A0E0C" />
      <rect x="186" y="128" width="172" height="22" fill="#0C1626" />
      <path d="M0 128h358" stroke="#4E341F" strokeWidth="2" />
      {/* the wall between, with the open door */}
      <rect x="168" y="18" width="22" height="112" fill="#3E2815" />
      <rect x="171" y="66" width="16" height="62" fill="#F6AB6B" opacity=".85" />
      <path d="M187 66l14 6v58l-14-2z" fill="#4E341F" />
      <path d="M171 128h16l22 20h-48z" fill="#F6AB6B" opacity=".18" />
      <g fill="#F6AB6B" className="ma-pulse" style={tm(2.2)}>
        <path d="M166 50l6 6-6 6h5l6-6-6-6z" />
        <path d="M176 50l6 6-6 6h5l6-6-6-6z" />
      </g>
      <Lamp x={86} light="#FFB08A" />
      <Lamp x={272} light="#B8D4FF" />
      {/* the people */}
      <Person x={44} fill="#1A0806" />
      <Person x={124} fill="#1A0806" />
      <Person x={232} fill="#060C1A" star />
      <Person x={312} fill="#060C1A" />
      <g fill="#2B1B0D">
        <circle cx="179" cy="85" r="5.6" />
        <path d="M172 96q0-5 7-5t7 5v15h-14z" />
        <path d="M173 110l-5 18h5l4-12z" />
        <path d="M185 110l6 18h-5l-5-12z" />
      </g>
      {/* the bomb */}
      <ellipse cx="80" cy="129" rx="16" ry="2.5" fill="#000" opacity=".4" />
      <circle cx="80" cy="117" r="12" fill="#140706" />
      <circle cx="76" cy="113" r="3.4" fill="#FFF" opacity=".18" />
      <rect x="76" y="102" width="8" height="5" rx="1" fill="#3A2420" />
      <path d="M80 102q2-8 10-9" fill="none" stroke="#C9A06A" strokeWidth="1.6" />
      <g className="ma-flicker" style={tm(0.9)}>
        <path d="M90 87l1.5 4 4 .2-3.2 2.6 1.2 4-3.5-2.4-3.5 2.4 1.2-4-3.2-2.6 4-.2z" fill="#FFD36A" />
        <circle cx="90" cy="93" r="2" fill="#FFF4C8" />
      </g>
    </ArtSvg>
  )
}
