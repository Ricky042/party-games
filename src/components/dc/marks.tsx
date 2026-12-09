import type { CardArtData, CardType, HeroId } from './types';
import { typeMarkPath, burstPath, heroArt } from './art';
import { artFile } from './artAliases';
import { RollingNumber } from './motion/RollingNumber';
import { color, dcSkin, dcWord, font, typeColor } from './tokens';
import { SrMasterDisc, WaterMark } from './srMarks';
import { CORPS_HEX } from './wlLook';

/** A card type's mark. `missing`: the same shape as a dashed outline (War of Light's Delirium gauge, a type not in the
 *  pile: README_ROUND_W.md W6). */
export function TypeMark({ type, size = 12, outline = 2.4, missing = false }: { type: CardType; size?: number; outline?: number; missing?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ flex: 'none' }} aria-hidden>
      {missing
        ? <path d={typeMarkPath[type]} fill="none" stroke="#9c8f7c" strokeWidth={2} strokeDasharray="3 2.4" strokeLinejoin="round" />
        : <path d={typeMarkPath[type]} fill={typeColor[type]} stroke={color.ink} strokeWidth={outline} strokeLinejoin="round" />}
    </svg>
  );
}

/** The Power burst with a number and a small label (POWER, TO SPEND). Sizes used: 98, 76, 64. */
export function PowerBurst({ value, label = dcWord('POWER'), size = 98, outline = color.ink, rollDelay = 0, noTag = false, once = false }: { value: number | string; label?: string; size?: number; outline?: string; rollDelay?: number
  /** roll straight to a new value (RollingNumber's once) */
  once?: boolean
  /** the number alone (the word sits beside the star instead) */
  noTag?: boolean }) {
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }} role="img" aria-label={value + ' ' + label.toLowerCase()}>
      <svg width={size} height={size} viewBox="0 0 24 24" style={{ position: 'absolute', inset: 0 }} aria-hidden>
        <path d={burstPath} fill={color.gold} stroke={outline} strokeWidth={0.8} strokeLinejoin="round" />
      </svg>
      {/* The number alone sits in the star; the label is an ink tag across its lower points (the star's middle is
          too small for both). */}
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingBottom: Math.round(size * 0.06), color: color.ink,
        fontFamily: font.display, fontSize: Math.round(size * (String(value).length > 1 ? 0.36 : 0.42)), lineHeight: 1 }}>
        {typeof value === 'number' ? <RollingNumber value={value} delay={rollDelay} step={70} once={once} /> : value}</div>
      {noTag ? null : <div style={{ position: 'absolute', left: '50%', bottom: Math.round(size * 0.05), transform: 'translateX(-50%)', background: color.ink, color: color.card, borderRadius: 3,
        padding: '2px 6px 1px', fontFamily: font.body, fontWeight: 700, fontSize: 10.5, lineHeight: 1, letterSpacing: '.06em', whiteSpace: 'nowrap', ...(dcSkin() === 'salt' ? { display: 'flex', alignItems: 'center', gap: 2 } : {}) }}>
        {/* Saltroad: Water's drop before the word */}
        {dcSkin() === 'salt' ? <WaterMark size={9} /> : null}{label}</div>}
    </div>
  );
}

export function ArtShapes({ art, size }: { art: CardArtData; size: number | string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden
      style={{ position: 'relative', maxWidth: '88%', maxHeight: '88%', filter: 'drop-shadow(2px 2px 0 rgba(43,33,25,.85))' }}>
      {art.layers.map((l, i) => (
        <path key={i} d={l.d} fill={l.fill} stroke={l.stroke} strokeWidth={l.strokeWidth} strokeLinejoin="round" strokeLinecap="round" />
      ))}
    </svg>
  );
}

/** A hero as a disc: rays + emblem-free motif. faceDown shows the card back (Captain Cold, proposed). */
export function HeroDisc({ hero, size = 34, faceDown = false, away = false, initial, spectrum }: { hero?: HeroId; size?: number; faceDown?: boolean; away?: boolean;
  /** a seat with no hero (War of Light Balanced, until a commander is called): the player's initial */
  initial?: string
  /** Emerald Dawn, no commander yet: a ring of the colours they hold (empty at the start), a lantern in the middle */
  spectrum?: { colour: string; n: number }[] }) {
  if (!hero && !faceDown && spectrum) return <SpectrumDisc spectrum={spectrum} size={size} away={away} />;
  if (!hero && !faceDown && initial) return <div style={{ width: size, height: size, flex: 'none', borderRadius: '50%', border: '2px ' + (away ? 'dashed' : 'solid') + ' ' + color.ink, background: color.card, color: color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', fontFamily: font.display, fontSize: size * 0.55, lineHeight: 1 }}>{initial}</div>;
  // Saltroad's Caravan Masters (no pictures yet): their House's disc with their initials
  if (hero && !faceDown && String(hero).startsWith('srm') && !artFile(hero)) return <SrMasterDisc id={hero} size={size} away={away} />;
  const art = hero ? heroArt[hero] : undefined;
  const img = hero && !faceDown && artFile(hero) ? import.meta.env.BASE_URL + 'dc-art/' + artFile(hero) + '.webp' : undefined;
  if (img) {
    return (
      <div style={{ width: size, height: size, flex: 'none', borderRadius: '50%', border: '2px ' + (away ? 'dashed' : 'solid') + ' ' + color.ink, overflow: 'hidden', boxSizing: 'border-box', background: color.ink }}>
        <img src={img} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      </div>
    );
  }
  const bg = faceDown || !art ? color.ink : 'repeating-conic-gradient(from -4deg at 50% 50%, ' + art.rays[0] + ' 0deg 8deg, ' + art.rays[1] + ' 8deg 16deg)';
  return (
    <div style={{ width: size, height: size, flex: 'none', borderRadius: '50%', border: '2px ' + (away ? 'dashed' : 'solid') + ' ' + color.ink, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', boxSizing: 'border-box' }}>
      {faceDown || !art ? (
        <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24" aria-hidden><path d={burstPath} fill={color.gold} /></svg>
      ) : (
        <svg width={size * 0.7} height={size * 0.7} viewBox="0 0 100 100" aria-hidden>
          {art.layers.map((l, i) => <path key={i} d={l.d} fill={l.fill} stroke={l.stroke} strokeWidth={l.strokeWidth} strokeLinejoin="round" strokeLinecap="round" />)}
        </svg>
      )}
    </div>
  );
}

/** A seat with no commander yet: its rim is split into arcs by the colours of the cards they own, the leading colour's
 *  lantern in the middle; an empty ring waits at the start of a game. */
function SpectrumDisc({ spectrum, size, away }: { spectrum: { colour: string; n: number }[]; size: number; away: boolean }) {
  const total = spectrum.reduce((n, s) => n + s.n, 0)
  const hex = (c: string) => CORPS_HEX[c as keyof typeof CORPS_HEX]?.hex ?? '#9c8f7c'
  let at = 0
  const stops = spectrum.map(s => { const from = at; at += (s.n / total) * 360; return hex(s.colour) + ' ' + from.toFixed(1) + 'deg ' + at.toFixed(1) + 'deg' }).join(', ')
  const lead = spectrum[0] ? hex(spectrum[0].colour) : undefined
  const rim = Math.max(4, Math.round(size * 0.17))
  return (
    <div data-dc="spectrum" style={{ width: size, height: size, flex: 'none', borderRadius: '50%', boxSizing: 'border-box', border: '2px ' + (away ? 'dashed' : 'solid') + ' ' + color.ink, background: total ? 'conic-gradient(from -90deg, ' + stops + ')' : color.card, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: rim }}>
      <div style={{ width: '100%', height: '100%', borderRadius: '50%', background: color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg width="62%" height="62%" viewBox="0 0 24 24" aria-hidden>
          <circle cx="12" cy="12" r="7" fill="none" stroke={lead ?? '#9c8f7c'} strokeWidth="3.4" strokeDasharray={lead ? undefined : '3 2.6'} />
        </svg>
      </div>
    </div>
  )
}

const VP_PATH = 'M12.00 2.30L14.59 9.24L21.99 9.56L16.18 14.16L18.17 21.29L12.00 17.20L5.83 21.29L7.82 14.16L2.01 9.56L9.41 9.24Z';

/** VP: a white five-point star outlined in ink. Put it before VP numbers. */
export function VpMark({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ flex: 'none' }} aria-hidden>
      <path d={VP_PATH} fill="#ffffff" stroke={color.ink} strokeWidth={size > 30 ? 1.8 : 2.2} strokeLinejoin="round" />
    </svg>
  );
}
