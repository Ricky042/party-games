// Duel for Middle-earth: Nightfall ridge colours (components/lotr): a banded dusk sky, a fire mountain with a pulsing
// crater and drifting plume, the road between two banners (light and dark, one per player) and the Ring hanging
// over it, glinting. Stars twinkle.
import { ArtSvg, tm } from './ArtSvg'

const STARS: [number, number][] = [[150, 12], [178, 30], [226, 10], [262, 24], [330, 12], [120, 34], [300, 40]]

export function LotrArt() {
  return (
    <ArtSvg>
      <rect width="358" height="150" fill="#33395A" />
      <rect y="46" width="358" height="22" fill="#4F4566" />
      <rect y="68" width="358" height="18" fill="#735468" />
      <rect y="86" width="358" height="16" fill="#A86A5E" />
      {STARS.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={0.9} fill="#F3EEE4" className="ma-twinkle" style={tm(3 + (i % 3), -i * 0.7)} />
      ))}
      <circle cx="74" cy="92" r="11" fill="#E8B98A" />
      <g opacity=".3"><ellipse cx="292" cy="84" rx="70" ry="30" fill="#E5664A" className="ma-pulse" style={tm(4)} /></g>
      <path d="M0 104L30 86 62 98 104 78 140 96 176 84 214 100 250 90 358 104V150H0z" fill="#3A3346" />
      {/* the fire mountain */}
      <path d="M232 112L278 56h22l46 56z" fill="#221E2C" />
      <path d="M278 56h22l-6 8h-10z" fill="#FFB547" className="ma-pulse" style={tm(2)} />
      <path d="M284 62l-6 18 4 2 6-16z" fill="#E5664A" opacity=".7" />
      <g className="ma-drift" style={tm(6)}>
        <path d="M290 54q-10-10-2-20t-6-22q18 6 12 20t4 22z" fill="#4F4566" opacity=".75" />
      </g>
      <path d="M0 116q60-10 140-4t218 0V150H0z" fill="#2A2534" />
      {/* the road */}
      <path d="M40 150Q120 132 150 122T244 106l6 1Q200 116 172 126T84 150z" fill="#C9A97A" opacity=".85" />
      <path d="M0 132q60-6 100 2t80 16H0z" fill="#16131D" />
      <path d="M270 150q30-20 88-22V150z" fill="#16131D" />
      {/* the two banners */}
      <rect x="40" y="98" width="2" height="38" fill="#16131D" />
      <path d="M42 99h18l-4 6 4 6H42z" fill="#E9E3D6" className="ma-wave" />
      <rect x="300" y="100" width="2" height="34" fill="#0E0B12" />
      <path d="M302 101h18l-4 6 4 6h-18z" fill="#B3263A" className="ma-wave" style={{ animationDelay: '-1.1s' }} />
      {/* the Ring */}
      <g className="ma-bob" style={tm(4.4)}>
        <g opacity=".22"><ellipse cx="196" cy="56" rx="26" ry="14" fill="#FFB547" className="ma-pulse" style={tm(3)} /></g>
        <ellipse cx="196" cy="56" rx="15" ry="7" fill="none" stroke="#B37A1C" strokeWidth="5" transform="rotate(-12 196 56)" />
        <ellipse cx="196" cy="55" rx="15" ry="7" fill="none" stroke="#FFC861" strokeWidth="3.4" transform="rotate(-12 196 55)" />
        <path d="M209 46l1.2 3.2 3.2 1.2-3.2 1.2-1.2 3.2-1.2-3.2-3.2-1.2 3.2-1.2z" fill="#FFF4D6" className="ma-twinkle" style={tm(2.2)} />
      </g>
    </ArtSvg>
  )
}
