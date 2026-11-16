// The Heat design lab at /#/heat-designs: six design directions, each with its lobby, plan and resolve screens on
// pretend data (samples.ts). Pick a design, a screen and a phone size. Only for choosing a look; delete after.
import { useEffect, useMemo, useState } from 'react'
import type { HeatDesign } from './heatDesigns/types'
import { ME, lobbySample, planSample, resolveSample } from './heatDesigns/samples'

const DESIGNS: { id: string; name: string; note: string; load: () => Promise<{ default: HeatDesign }> }[] = [
  { id: 'A', name: "Grand Prix '66", note: 'cream programme poster, oil black, racing red', load: () => import('./heatDesigns/DesignA') },
  { id: 'B', name: 'Night Circuit', note: 'dark telemetry, glowing lines', load: () => import('./heatDesigns/DesignB') },
  { id: 'C', name: 'Pit Wall', note: 'engineering blueprint and drafting', load: () => import('./heatDesigns/DesignC') },
  { id: 'D', name: "Cartographer's Map", note: 'Middle-earth style: parchment atlas', load: () => import('./heatDesigns/DesignD') },
  { id: 'E', name: 'Illuminated Manuscript', note: 'Middle-earth style: gold leaf and ink', load: () => import('./heatDesigns/DesignE') },
  { id: 'F', name: 'Painted Valley', note: 'Tend style: soft painted landscape', load: () => import('./heatDesigns/DesignF') },
  { id: 'G', name: 'Papercraft Rally', note: 'round 2, new: layered cut-paper shadowboxes', load: () => import('./heatDesigns/DesignG') },
  { id: 'H', name: 'Pixel Pole Position', note: 'round 2, new: 16-bit arcade and CRT', load: () => import('./heatDesigns/DesignH') },
  { id: 'I', name: 'Speed Constructivist', note: 'round 2, new: bold flat colour poster type', load: () => import('./heatDesigns/DesignI') },
  { id: 'J', name: 'Golden Coast', note: 'round 2, painted-world craft: seaside grand prix at golden hour', load: () => import('./heatDesigns/DesignJ') },
  { id: 'K', name: 'Alpine Pass', note: 'round 2, painted-world craft: misty mountains and hairpins', load: () => import('./heatDesigns/DesignK') },
  { id: 'L', name: 'Dust Rally', note: 'round 2, painted-world craft: desert dunes and heat haze', load: () => import('./heatDesigns/DesignL') },
  { id: 'M', name: 'Neon Rain City', note: 'round 3, theme: rain-slick neon city night, painted-world craft', load: () => import('./heatDesigns/DesignM') },
  { id: 'N', name: 'Volcanic Isle', note: 'round 3, theme: black sand, lava glow and tropical green, painted-world craft', load: () => import('./heatDesigns/DesignN') },
  { id: 'O', name: 'Autumn Touge', note: 'round 3, theme: maple-red mountain road at dusk with lanterns, painted-world craft', load: () => import('./heatDesigns/DesignO') },
  { id: 'Q', name: 'Layout: Road Ahead', note: 'round 3, LAYOUT test in the Golden Coast look: a straight road-ahead strip of the next spaces instead of the whole circuit', load: () => import('./heatDesigns/DesignQ') },
  { id: 'R', name: 'Layout: Hand First', note: 'round 3, LAYOUT test in the Golden Coast look: big hand and cockpit, a compact mini-map you can expand', load: () => import('./heatDesigns/DesignR') },
  { id: 'S', name: 'Layout: Map + Sheet', note: 'round 3, LAYOUT test in the Golden Coast look: full-bleed map with a draggable bottom sheet', load: () => import('./heatDesigns/DesignS') },
  { id: 'T', name: 'Layout: Chase Cam', note: 'round 3, LAYOUT test in the Golden Coast look: a perspective chase-cam road with the next corner looming', load: () => import('./heatDesigns/DesignT') },
  { id: 'U', name: 'Autumn: O layout, two tracks', note: 'round 4: O leaned all the way in, a different scene per track (switch USA / Great Britain above)', load: () => import('./heatDesigns/DesignU') },
  { id: 'V', name: 'Autumn: Map + Sheet, two tracks', note: 'round 4: the same autumn worlds on the Map + Sheet layout', load: () => import('./heatDesigns/DesignV') },
  { id: 'W', name: 'Autumn Touge: the full set', note: 'round 5: V plus every other screen (join, lights, menu, lap, spin out, locked in, finished, podium); the design page and spec live in docs/design/heat-autumn-touge', load: () => import('./heatDesigns/DesignVFull') },
]
const SIZES = [[430, 932], [390, 844], [375, 667]] as const
const SCREENS = ['Lobby', 'Plan', 'Resolve'] as const

/** One design's three screens side by side, each a 390x844 phone scaled down. */
function Row({ i, scale }: { i: number; scale: number }) {
  const [design, setDesign] = useState<HeatDesign | null>(null)
  useEffect(() => { let on = true; DESIGNS[i].load().then((m) => { if (on) setDesign(m.default) }); return () => { on = false } }, [i])
  const states = useMemo(() => ({ Lobby: lobbySample(), Plan: planSample(), Resolve: resolveSample() }), [])
  return (
    <section style={{ marginBottom: 28 }}>
      <h2 style={{ fontSize: 16, margin: '0 0 2px' }}>{DESIGNS[i].id} · {DESIGNS[i].name}</h2>
      <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 8 }}>{DESIGNS[i].note}</div>
      <div style={{ display: 'flex', gap: 14, overflowX: 'auto', paddingBottom: 6 }}>
        {SCREENS.map((name) => (
          <div key={name} style={{ flex: 'none' }}>
            <div style={{ fontSize: 11, opacity: 0.6, marginBottom: 4 }}>{name}</div>
            <div style={{ width: 390 * scale, height: 844 * scale, overflow: 'hidden', borderRadius: 14, boxShadow: '0 0 0 2px #333' }}>
              <div id={i === 0 && name === 'Lobby' ? 'heat-frame' : undefined} style={{ width: 390, height: 844, position: 'relative', overflow: 'hidden', transform: `scale(${scale})`, transformOrigin: 'top left' }}>
                {design && (() => { const C = design[name]; return <C state={states[name]} me={ME} /> })()}
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

function AllDesigns() {
  const scale = Math.min(0.62, (window.innerWidth - 24) / 390)
  return (
    <div style={{ minHeight: '100vh', background: '#1a1a1a', color: '#ddd', fontFamily: 'system-ui', padding: 12 }}>
      <h1 style={{ fontSize: 18, margin: '0 0 4px' }}>Heat: six design directions</h1>
      <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 14 }}>Each shows the lobby, the plan and the resolve screens. Scroll sideways inside a row. <a style={{ color: '#9cf' }} href="#/heat-designs">Open one at full size</a>.</div>
      {DESIGNS.map((_, i) => <Row key={i} i={i} scale={scale} />)}
    </div>
  )
}

export default function HeatDesignLab() {
  return window.location.hash.startsWith('#/heat-designs/all') ? <AllDesigns /> : <OneDesign />
}

function OneDesign() {
  const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
  const [d, setD] = useState(Math.max(0, DESIGNS.findIndex((x) => x.id === q.get('d'))))
  const [s, setS] = useState<string>(SCREENS.find((x) => x.toLowerCase() === q.get('s')) ?? q.get('s') ?? 'Lobby')
  const [z, setZ] = useState(Math.max(0, Number(q.get('z') ?? 0)))
  const [track, setTrack] = useState<'usa' | 'gb'>(q.get('track') === 'gb' ? 'gb' : 'usa')
  const [design, setDesign] = useState<HeatDesign | null>(null)
  useEffect(() => { let on = true; setDesign(null); DESIGNS[d].load().then((m) => { if (on) setDesign(m.default) }); return () => { on = false } }, [d])
  const extra = design?.extras?.[s]
  const state = useMemo(() => { const b = extra ? extra.state() : s === 'Lobby' ? lobbySample() : s === 'Plan' ? planSample() : resolveSample(); return { ...b, settings: { ...b.settings, track } } }, [s, track, extra])
  const [w, h] = SIZES[Math.min(z, 2)]
  const chip = (on: boolean) => ({ padding: '6px 10px', borderRadius: 8, border: '1px solid #666', background: on ? '#fff' : 'transparent', color: on ? '#000' : '#ddd', fontSize: 12 })
  return (
    <div style={{ minHeight: '100vh', background: '#1a1a1a', color: '#ddd', fontFamily: 'system-ui', padding: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
        {DESIGNS.map((x, i) => <button key={x.id} style={chip(i === d)} onClick={() => setD(i)}>{x.id} · {x.name}</button>)}
      </div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
        {[...SCREENS, ...Object.keys(design?.extras ?? {})].map((x) => <button key={x} style={chip(x === s)} onClick={() => setS(x)}>{design?.extras?.[x]?.label ?? x}</button>)}
        {SIZES.map(([a, b], i) => <button key={a} style={chip(i === z)} onClick={() => setZ(i)}>{a}×{b}</button>)}
        {(['usa', 'gb'] as const).map((t) => <button key={t} style={chip(t === track)} onClick={() => setTrack(t)}>{t === 'usa' ? 'USA' : 'Great Britain'}</button>)}
      </div>
      <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 8 }}>{DESIGNS[d].note}</div>
      <div id="heat-frame" style={{ width: w, height: h, maxWidth: '100%', position: 'relative', overflow: 'hidden', borderRadius: 18, boxShadow: '0 0 0 2px #333', ...(q.get('notch') === '1' ? ({ '--pg-safe-top': '59px', '--pg-safe-bottom': '34px' } as React.CSSProperties) : {}) }}>
        {design && (() => { const C = extra ? extra.C : design[s as (typeof SCREENS)[number]]; return C ? <C state={state} me={ME} /> : null })()}
      </div>
    </div>
  )
}
