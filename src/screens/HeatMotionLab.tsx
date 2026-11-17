// /#/heat-motion: Heat's motion lab. Every animation of the game as a situation you can replay on demand, on the real screens
// (the play lab at /#/heat-play with pretend states, in a frame the size of a phone). Pick a situation, a track, a phone size and
// a speed (0.25x slow motion up to 1x); Replay starts it again; "Frame times" shows a live frame-time readout so lag shows up.
// Dev only. docs/games/heat.md ("Motion lab")
import { useMemo, useState } from 'react'
import { LabPage, btn, small } from './LabPage'

interface Situation { id: string; label: string; look: string; q: string }
interface Group { title: string; items: Situation[] }

const BASE = 'bots=3&start=1&nolights=1'
const HEAT_MOTION_GROUPS: Group[] = [
  { title: 'The hand', items: [
    { id: 'deal', label: 'Card deal', look: 'Seven cards fly up into the fan, one after another.', q: BASE },
    { id: 'tap', label: 'Card lift and select', look: 'Cards lift when picked and drop when put back; the order badge shows.', q: `${BASE}&act=tap` },
    { id: 'pop', label: 'Hand pop-out', look: 'The picked cards rise out of the tray over the sheet edge.', q: `${BASE}&act=tap&gear=3&eng=6` },
    { id: 'gear', label: 'Gear shift', look: 'The knob slides, the Speed dial needle swings, the picked cards change.', q: `${BASE}&eng=6&gear=1&act=gear` },
    { id: 'lock', label: 'Lock in', look: 'The button turns slate and reads Locked in; tap again to unlock.', q: `${BASE}&act=lock` },
  ] },
  { title: 'Cars move', items: [
    { id: 'reveal', label: 'Card reveal (another car moves)', look: 'Their played cards flip face up in the box; the Now moving note keeps its size.', q: `${BASE}&scene=slip&who=other` },
    { id: 'flip', label: 'Stress flip reveal', look: 'The cards without a speedometer flip past, then the speed card turns over: "+3 speed".', q: `${BASE}&replay=flip` },
    { id: 'flip4', label: 'Flip past many cards', look: 'Six cards go by (0, 5, Heat, Stress) before the +4 card.', q: `${BASE}&replay=flip4` },
    { id: 'boost', label: 'Boost flip', look: '"Boost flipped: 2", then the card flies into the played row.', q: `${BASE}&replay=boost` },
    { id: 'flipOther', label: 'Another car\'s flip (smaller)', look: 'A small reveal with the car\'s name, no dimming, no taps needed.', q: `${BASE}&replay=flip&who=h1&humans=1` },
    { id: 'short', label: 'Drive: short', look: 'Two spaces: a short hop, no camera.', q: `${BASE}&replay=short` },
    { id: 'long', label: 'Drive: long', look: 'Fourteen spaces along the road: accelerate, cruise, brake; the map follows the car.', q: `${BASE}&replay=long` },
    { id: 'thru', label: 'Drive: through a corner', look: 'The car crosses the corner; "Speed 9, limit: paid 2 Heat", the Heat flicks out.', q: `${BASE}&replay=thru` },
    { id: 'slip', label: 'Slipstream', look: 'Whoosh lines stream past the car as it drafts.', q: `${BASE}&replay=slip` },
    { id: 'corner', label: 'Corner check: paid', look: 'The light banner: speed, limit, Heat paid and left.', q: `${BASE}&replay=corner` },
    { id: 'spin', label: 'Spin out', look: 'Speed vs limit, the car spins on the road, SPIN OUT, slides back, Gear 1 and the Stress cards.', q: `${BASE}&replay=spin` },
    { id: 'spin2', label: 'Spin out (one Heat short)', look: 'The same with a Heat card left over.', q: `${BASE}&replay=spin2` },
  ] },
  { title: 'Upgrades', items: [
    { id: 'direct', label: 'Direct play', look: 'The step that plays an upgrade straight from the hand.', q: `${BASE}&scene=direct` },
    { id: 'accel', label: 'Accelerate', look: 'The armed card adds to each later "+".', q: `${BASE}&scene=accel` },
    { id: 'calm', label: 'Calm (reduce Stress)', look: 'Pick Stress cards to drop.', q: `${BASE}&scene=calm` },
    { id: 'salvage', label: 'Salvage', look: 'Choose cards from the discard pile to put back.', q: `${BASE}&scene=salvage` },
    { id: 'refresh', label: 'Refresh', look: 'Keep a played card to draw again next turn.', q: `${BASE}&scene=refresh` },
    { id: 'pick', label: 'Choice of Speed', look: 'Set each "1 or 3" card before the car moves.', q: `${BASE}&scene=pick` },
  ] },
  { title: 'The race', items: [
    { id: 'lights', label: 'Start lights', look: 'Five lamps, lights out, GO!', q: 'bots=3&start=1&lights=1' },
    { id: 'lap', label: 'Lap banner', look: 'The full-width Lap complete band.', q: `${BASE}&replay=lap` },
    { id: 'podium', label: 'Podium reveal', look: 'Plinths rise one by one.', q: `${BASE}&scene=podium` },
    { id: 'weather', label: 'Weather and road chips', look: 'The tags under the corners and the chips under the standings.', q: `${BASE}&weather=1&road=1&wtok=3` },
    { id: 'draft', label: 'Draft pick', look: 'A market of upgrade cards; pick one.', q: 'bots=3&start=1&garage=draft&pool=all&nolights=1' },
  ] },
  { title: 'The lobby', items: [
    { id: 'bots', label: 'Bot add and remove', look: 'A bay pops in or out within about 0.2 s of the tap.', q: 'bots=1&act=bots' },
    { id: 'track', label: 'Track switch crossfade', look: 'The world crossfades between Maple Pass and Ginkgo Valley.', q: 'bots=2&act=track' },
  ] },
]

const SIZES: [number, number][] = [[430, 932], [390, 844], [375, 667]]
const SPEEDS = [1, 0.5, 0.25]

export default function HeatMotionLab() {
  const all = useMemo(() => HEAT_MOTION_GROUPS.flatMap((g) => g.items), [])
  const [sel, setSel] = useState(all[0].id)
  const [track, setTrack] = useState<'usa' | 'gb'>('usa')
  const [size, setSize] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [notch, setNotch] = useState(false)
  const [fps, setFps] = useState(true)
  const [n, setN] = useState(0)
  const cur = all.find((s) => s.id === sel) ?? all[0]
  const [w, h] = SIZES[size]
  const url = `#/heat-play?${cur.q}&track=${track}${notch ? '&notch=1' : ''}${speed !== 1 ? `&speed=${speed}` : ''}${fps ? '&fps=1' : ''}`
  const k = Math.min(1, (typeof window !== 'undefined' ? window.innerHeight - 190 : 700) / h)
  const chip = (on: boolean) => ({ ...btn, minHeight: 36, padding: '0 10px', fontSize: 13, background: on ? '#2b2119' : '#f6eedb', color: on ? '#f6eedb' : '#2b2119' })
  return (
    <LabPage title="Heat motion lab" onBack={() => { window.location.hash = '#/labs' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
        {(['usa', 'gb'] as const).map((t) => <button key={t} style={chip(track === t)} onClick={() => setTrack(t)}>{t === 'usa' ? 'USA' : 'GB'}</button>)}
        {SIZES.map(([sw, sh], i) => <button key={i} style={chip(size === i)} onClick={() => setSize(i)}>{sw}x{sh}</button>)}
        {SPEEDS.map((s) => <button key={s} style={chip(speed === s)} onClick={() => setSpeed(s)}>{s}x</button>)}
        <button style={chip(notch)} onClick={() => setNotch(!notch)}>Notch</button>
        <button style={chip(fps)} onClick={() => setFps(!fps)}>Frame times</button>
        <button style={{ ...chip(false), borderWidth: 2 }} onClick={() => setN(n + 1)}>Replay</button>
      </div>
      <select value={sel} onChange={(e) => setSel(e.target.value)} style={{ ...btn, width: '100%', marginBottom: 6 }} aria-label="Situation">
        {HEAT_MOTION_GROUPS.map((g) => <optgroup key={g.title} label={g.title}>{g.items.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</optgroup>)}
      </select>
      <p style={{ ...small, margin: '0 0 8px' }}><b>Look for:</b> {cur.look}</p>
      <div style={{ width: w * k, height: h * k, margin: '0 auto', border: '3px solid #2b2119', borderRadius: 14, overflow: 'hidden', background: '#111' }}>
        <iframe key={`${sel}${track}${size}${speed}${notch}${fps}${n}`} title="Heat" src={`${window.location.pathname}${url}`} style={{ width: w, height: h, border: 0, transform: `scale(${k})`, transformOrigin: '0 0' }} />
      </div>
    </LabPage>
  )
}
