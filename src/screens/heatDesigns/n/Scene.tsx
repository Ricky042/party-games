// Design N: the painted volcano island, full bleed behind every screen. Teal night sky with stars and drifting cloud, a glowing
// lava-streaked volcano with an ash plume and rising embers, jungle silhouettes with swaying palms, a pit hut on a black-sand
// islet with lanterns and a rope bridge, a turquoise lagoon with the lava reflected in it, and swaying fronds at the edges.
import { useId, useMemo, useRef, type ReactNode } from 'react'
import { C, seeded, useSize } from './kit'

/** A palm frond: a curved spine with drooping leaflets, drawn as strokes. Local origin is the base; it points along +x. */
function frondPath(len: number, droop: number, leaf: number) {
  let d = ''
  const spine: string[] = []
  const N = 13
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const x = len * t, y = droop * t * t * len
    spine.push(`${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`)
    if (i > 0 && i < N) {
      const L = leaf * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)), 0.7) * 1
      const a = 0.9 + t * 0.25
      for (const s of [-1, 1]) d += `M${x.toFixed(1)} ${y.toFixed(1)}L${(x + Math.cos(a) * L * 0.55).toFixed(1)} ${(y + s * Math.sin(a) * L + L * 0.25).toFixed(1)}`
    }
  }
  return { spine: spine.join(''), leaves: d }
}

function Frond({ x, y, len, ang, flip, d = 6, dl = 0, droop = 0.35, leaf, color = '#041E17', rim = true }: { x: number; y: number; len: number; ang: number; flip?: boolean; d?: number; dl?: number; droop?: number; leaf?: number; color?: string; rim?: boolean }) {
  const f = useMemo(() => frondPath(len, droop, leaf ?? len * 0.3), [len, droop, leaf])
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`}>
      <g className="dn-sway" style={{ transformOrigin: '0px 0px', ['--d' as string]: `${d}s`, ['--dl' as string]: `${dl}s`, ['--a0' as string]: '-2.2deg', ['--a1' as string]: '2.6deg' }}>
        <g transform={`rotate(${ang})`}>
          {rim && <g transform="translate(-1.1 -1.4)" stroke="rgba(255,120,50,.4)" strokeWidth={Math.max(.8, len * 0.006)} fill="none" strokeLinecap="round"><path d={f.spine} /><path d={f.leaves} /></g>}
          <g stroke={color} fill="none" strokeLinecap="round"><path d={f.spine} strokeWidth={Math.max(1.6, len * 0.02)} /><path d={f.leaves} strokeWidth={Math.max(1.4, len * 0.022)} /></g>
        </g>
      </g>
    </g>
  )
}

function Palm({ x, y, h, lean = 0, d = 7, dl = 0, color = '#031A14' }: { x: number; y: number; h: number; lean?: number; d?: number; dl?: number; color?: string }) {
  const tx = x + lean * h, ty = y - h
  return (
    <g>
      <path d={`M${x - h * 0.03} ${y}Q${x + lean * h * 0.2} ${y - h * 0.55} ${tx} ${ty}`} stroke={color} strokeWidth={Math.max(2.4, h * 0.05)} fill="none" strokeLinecap="round" />
      {[-165, -135, -105, -75, -45, -15].map((a, i) => <Frond key={i} x={tx} y={ty} len={h * 0.55} ang={a} droop={0.5} d={d + (i % 3)} dl={dl - i * 0.6} leaf={h * 0.15} color={color} rim={false} />)}
    </g>
  )
}

function Lantern({ x, y, s, dl }: { x: number; y: number; s: number; dl: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="dn-lantern" style={{ transformOrigin: '0px 0px', ['--dl' as string]: `${dl}s` }}>
        <path d={`M0 0V${3 * s}`} stroke="#2A1A08" strokeWidth={Math.max(.6, s * 0.5)} />
        <circle cx="0" cy={6.5 * s} r={9 * s} fill="rgba(255,150,40,.3)" className="dn-flick" style={{ ['--dl' as string]: `${dl}s` }} />
        <rect x={-2.4 * s} y={3 * s} width={4.8 * s} height={6.4 * s} rx={2 * s} fill="#FFB63A" stroke="#6A2A08" strokeWidth={Math.max(.4, s * 0.45)} className="dn-flick" style={{ ['--dl' as string]: `${dl}s` }} />
        <rect x={-1 * s} y={4.4 * s} width={2 * s} height={3.6 * s} rx={s} fill="#FFF3C4" />
      </g>
    </g>
  )
}

export function Scene({ hz, variant = 'play' }: { hz: number; variant?: 'lobby' | 'play' }) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const uid = useId().replace(/:/g, '')
  const stars = useMemo(() => { const r = seeded(4); return Array.from({ length: 34 }, () => ({ x: r(), y: r(), s: 1 + r() * 1.6, d: 2 + r() * 3, dl: -r() * 4 })) }, [])
  const embers = useMemo(() => { const r = seeded(12); return Array.from({ length: 24 }, (_, i) => ({ i, x: r(), y: r(), s: 3 + r() * 4, d: 5 + r() * 6, dl: -r() * 10, sx: (r() - 0.5) * 60, rise: 90 + r() * 260 })) }, [])
  const waves = useMemo(() => { const r = seeded(6); return [0, 1].map((k) => { let d = ''; for (let i = 0; i < 16; i++) { const x = r() * 600, y = r() * 100, L = 30 + r() * 50; d += `M${x} ${y}q${L / 4} -3 ${L / 2} 0t${L / 2} 0` } return d + (k ? '' : '') }) }, [])
  const jung = useMemo(() => {
    const r = seeded(21)
    const pts: [number, number][] = []
    for (let i = 0; i <= 40; i++) pts.push([i / 40, r()])
    return pts
  }, [])
  const hut = variant === 'lobby' ? 1.45 : 0.82
  const ready = w > 0 && h > 0
  const craterX = w * 0.66, vh = hz * 0.9, vw = w * 1.15, baseY = hz + 2
  const craterY = baseY - vh * 0.88
  const jh = hz * 0.34
  const env = (u: number) => 1.0 * Math.exp(-Math.pow(u / 0.28, 2)) + 0.75 * Math.exp(-Math.pow((u - 1) / 0.22, 2)) + 0.1
  const jungle = (amp: number, off: number) => {
    let d = `M0 ${baseY + 2}`
    jung.forEach(([u, rr]) => { d += `L${(u * w).toFixed(1)} ${(baseY - amp * env(u) * (0.55 + rr * 0.6) - off).toFixed(1)}` })
    return `${d}L${w} ${baseY + 2}Z`
  }
  const sea = (children: ReactNode) => <div style={{ position: 'absolute', left: 0, right: 0, top: hz, bottom: 0, overflow: 'hidden' }}>{children}</div>
  const seaH = Math.max(0, h - hz)
  const lx = w * 0.37, ly = baseY + 5 // hut islet
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: C.ink, pointerEvents: 'none' }} aria-hidden>
      {ready && (
        <>
          {/* sky */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: hz + 4, background: 'linear-gradient(180deg, #050E18 0%, #0A2A36 38%, #14504F 70%, #3F7F6A 92%, #B98A58 100%)' }} />
          {stars.map((s, i) => <i key={i} className="dn-twinkle" style={{ position: 'absolute', left: `${s.x * 100}%`, top: s.y * hz * 0.72, width: s.s, height: s.s, borderRadius: '50%', background: '#DFFFF6', ['--d' as string]: `${s.d}s`, ['--dl' as string]: `${s.dl}s` }} />)}
          {/* the volcano's glow in the sky */}
          <div className="dn-glow" style={{ left: craterX, top: craterY, width: Math.max(w, hz * 2.2), height: hz * 1.6, background: 'radial-gradient(closest-side, rgba(255,120,40,.7), rgba(255,90,30,.25) 50%, rgba(255,90,30,0) 100%)' }} />
          {[[0.1, 0.18, 0.5, 70, 0], [0.5, 0.34, 0.4, 100, -40], [0.78, 0.12, 0.35, 120, -75]].map(([x, y, sc, d, dl], i) => <div key={i} className="dn-cloud" style={{ left: `${(x as number) * 100}%`, top: (y as number) * hz, width: w * (sc as number), height: hz * 0.08, background: 'radial-gradient(closest-side, rgba(150,210,200,.26), rgba(150,210,200,0))', ['--d' as string]: `${d}s`, ['--dl' as string]: `${dl}s` }} />)}
          {/* distant ridge */}
          <svg style={{ position: 'absolute', left: 0, top: baseY - hz * 0.42, display: 'block' }} width={w} height={hz * 0.42 + 2} viewBox="0 0 100 40" preserveAspectRatio="none"><path d="M0 40 L0 22 L9 14 L16 20 L24 8 L33 18 L40 14 L46 24 L52 20 L58 40Z" fill="#0F3A40" opacity=".9" /><path d="M58 40 L66 26 L74 30 L82 18 L90 24 L100 12 L100 40Z" fill="#0F3A40" opacity=".8" /></svg>
          {/* ash plume rising from the crater */}
          {Array.from({ length: 9 }, (_, i) => {
            const sz = hz * (0.2 + (i % 3) * 0.06)
            return <div key={i} className="dn-plume" style={{ left: craterX - sz / 2 + (i % 2 ? 6 : -6), top: craterY - sz * 0.6, width: sz, height: sz, background: 'radial-gradient(circle at 50% 82%, rgba(255,130,50,.5), rgba(85,70,72,.82) 42%, rgba(60,52,58,0) 72%)', ['--rise' as string]: `${hz * (0.8 + (i % 3) * 0.2)}px`, ['--px' as string]: `${18 + (i % 4) * 14}px`, ['--d' as string]: '10s', ['--dl' as string]: `${-i * 1.1}s` }} />
          })}
          {/* volcano */}
          <svg style={{ position: 'absolute', left: craterX - vw / 2, top: baseY - vh, display: 'block' }} width={vw} height={vh} viewBox="0 0 200 100" preserveAspectRatio="none">
            <defs>
              <linearGradient id={`vb${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3A302C" /><stop offset=".45" stopColor="#1F1917" /><stop offset="1" stopColor="#0B0908" /></linearGradient>
              <linearGradient id={`vr${uid}`} x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor="rgba(255,120,50,.5)" /><stop offset=".5" stopColor="rgba(255,120,50,0)" /></linearGradient>
              <linearGradient id={`vl${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFF0A0" /><stop offset=".3" stopColor="#FF9A24" /><stop offset="1" stopColor="#FF3A10" /></linearGradient>
              <radialGradient id={`cr${uid}`} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#FFF4B8" /><stop offset=".5" stopColor="#FF9A24" /><stop offset="1" stopColor="#FF3A10" /></radialGradient>
            </defs>
            <path d="M0 100 C28 97 52 62 70 34 C76 22 80 14 84 12 L116 12 C120 14 124 22 130 34 C148 62 172 97 200 100Z" fill={`url(#vb${uid})`} />
            <path d="M0 100 C28 97 52 62 70 34 C76 22 80 14 84 12 L116 12 C120 14 124 22 130 34 C148 62 172 97 200 100Z" fill={`url(#vr${uid})`} />
            <path d="M84 14 L72 100M96 13 L90 100M106 13 L112 100M118 14 L136 100M80 20 L52 100" stroke="rgba(0,0,0,.3)" strokeWidth=".7" fill="none" />
            <g className="dn-lavabreath" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d="M95 14 C90 30 100 42 88 60 C82 72 90 84 80 99" stroke={`url(#vl${uid})`} strokeWidth="2.4" />
              <path d="M95 14 C90 30 100 42 88 60 C82 72 90 84 80 99" stroke="#FFF4B8" strokeWidth=".7" className="dn-lavaflow" />
              <path d="M106 14 C110 30 104 44 114 58 C120 68 112 84 124 98" stroke={`url(#vl${uid})`} strokeWidth="2" />
              <path d="M106 14 C110 30 104 44 114 58 C120 68 112 84 124 98" stroke="#FFF4B8" strokeWidth=".6" className="dn-lavaflow" />
              <path d="M101 14 C102 26 98 36 102 48" stroke="#FF9A24" strokeWidth="1.2" />
            </g>
            <ellipse cx="100" cy="12.5" rx="17" ry="3.4" fill={`url(#cr${uid})`} />
            <ellipse cx="100" cy="12" rx="9" ry="1.4" fill="#FFF8D0" className="dn-lavabreath" />
          </svg>
          {/* embers over the crater */}
          {embers.slice(0, 14).map((e) => <i key={e.i} className="dn-ember" style={{ left: craterX + (e.x - 0.5) * hz * 0.45, top: craterY, width: e.s, height: e.s, ['--d' as string]: `${e.d}s`, ['--dl' as string]: `${e.dl}s`, ['--sx' as string]: `${e.sx}px`, ['--rise' as string]: `${hz * 0.6 + e.rise * 0.6}px` }} />)}
          {/* low mist where the sea meets the sky */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: hz - hz * 0.14, height: hz * 0.2, background: 'linear-gradient(180deg, rgba(120,230,210,0), rgba(160,240,220,.28) 60%, rgba(160,240,220,0))' }} />
          {/* lagoon */}
          {sea(
            <>
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, #4FE0C8 0%, #17B5A8 10%, #0C7F88 34%, #0A4C66 64%, #062A40 100%)' }} />
              {/* the lava reflected, glinting */}
              <div style={{ position: 'absolute', left: craterX - w * 0.16, width: w * 0.32, top: 0, height: Math.min(seaH, hz * 1.5), background: 'linear-gradient(180deg, rgba(255,130,40,.55), rgba(255,100,30,0))', maskImage: 'linear-gradient(90deg, transparent, #000 30%, #000 70%, transparent)', WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 30%, #000 70%, transparent)' }} />
              {Array.from({ length: 9 }, (_, i) => <i key={i} className="dn-glint" style={{ left: craterX - w * (0.06 + (i % 3) * 0.025) + (i % 2 ? 10 : -4), top: 4 + i * hz * 0.12, width: w * (0.06 + (i % 4) * 0.025), ['--d' as string]: `${2.2 + (i % 4) * 0.7}s`, ['--dl' as string]: `${-i * 0.6}s` }} />)}
              {/* wave strokes drifting at two speeds */}
              {[0, 1].map((k) => (
                <div key={k} className="dn-drift" style={{ top: hz * 0.1 + k * hz * 0.4, height: Math.max(0, seaH - hz * 0.1), display: 'flex', ['--d' as string]: `${k ? 140 : 90}s`, opacity: k ? 0.5 : 0.8 }}>
                  {[0, 1].map((i) => (
                    <svg key={i} width={w} height={seaH} viewBox={`0 0 600 ${100}`} preserveAspectRatio="none" style={{ flex: 'none', display: 'block' }}><path d={waves[k]} fill="none" stroke={k ? 'rgba(190,255,240,.3)' : 'rgba(190,255,240,.2)'} strokeWidth="1.3" strokeLinecap="round" /></svg>
                  ))}
                </div>
              ))}
              {stars.slice(0, 16).map((s, i) => <i key={i} className="dn-twinkle" style={{ position: 'absolute', left: `${s.x * 100}%`, top: 8 + s.y * seaH * 0.8, width: s.s + 1, height: s.s + 1, borderRadius: '50%', background: '#E8FFF8', boxShadow: '0 0 4px #9FFFE8', ['--d' as string]: `${s.d + 1}s`, ['--dl' as string]: `${s.dl}s` }} />)}
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(4,18,28,0) 30%, rgba(4,18,28,.5) 100%)' }} />
            </>,
          )}
          {/* jungle silhouettes on both shores */}
          <svg style={{ position: 'absolute', left: 0, top: 0, display: 'block' }} width={w} height={hz + 6}>
            <path d={jungle(jh * 1.5, jh * 0.2)} fill="#0A3A2E" />
            <path d={jungle(jh * 1.1, 0)} fill="#06281F" />
            <Palm x={w * 0.06} y={baseY - jh * 0.2} h={jh * 2.6} lean={0.12} dl={-1} />
            <Palm x={w * 0.17} y={baseY - jh * 0.1} h={jh * 1.9} lean={-0.1} d={8} dl={-3} />
            <Palm x={w * 0.95} y={baseY - jh * 0.2} h={jh * 2.3} lean={-0.12} d={7.5} dl={-2} />
            <Palm x={w * 0.84} y={baseY - jh * 0.05} h={jh * 1.5} lean={0.1} d={9} dl={-5} />
            {/* rope bridge to the islet, then the pit hut with lanterns */}
            <g>
              <path d={`M${w * 0.15} ${baseY - jh * 0.35}Q${(w * 0.15 + lx) / 2 - hz * 0.1} ${baseY + hz * 0.08} ${lx - hut * 22} ${ly - hut * 8}`} stroke="#2A1A08" strokeWidth={Math.max(1.4, hut * 1.4)} fill="none" />
              <path d={`M${w * 0.15} ${baseY - jh * 0.35 + 5 * hut}Q${(w * 0.15 + lx) / 2 - hz * 0.1} ${baseY + hz * 0.08 + 6 * hut} ${lx - hut * 22} ${ly - hut * 8 + 5 * hut}`} stroke="#6A4A1E" strokeWidth={Math.max(1.6, hut * 1.8)} fill="none" strokeDasharray={`${hut * 2.4} ${hut * 1.6}`} />
              <path d={`M${w * 0.15} ${baseY - jh * 0.35 - 5 * hut}Q${(w * 0.15 + lx) / 2 - hz * 0.1} ${baseY + hz * 0.08 - 6 * hut} ${lx - hut * 22} ${ly - hut * 8 - 5 * hut}`} stroke="#2A1A08" strokeWidth={Math.max(.8, hut * 0.8)} fill="none" opacity=".8" />
            </g>
            <g transform={`translate(${lx} ${ly})`}>
              <ellipse cx="0" cy={2 * hut} rx={30 * hut} ry={5 * hut} fill="#0D2F36" opacity=".6" />
              <path d={`M${-28 * hut} ${3 * hut}Q${-24 * hut} ${-4 * hut} ${-10 * hut} ${-4 * hut}L${22 * hut} ${-4 * hut}Q${30 * hut} ${-3 * hut} ${30 * hut} ${3 * hut}Z`} fill="#1E1916" />
              <path d={`M${-26 * hut} ${1 * hut}Q${-20 * hut} ${-3 * hut} ${0} ${-3.4 * hut}`} stroke="#55483F" strokeWidth={hut * 0.8} fill="none" />
              {[-12, -4, 4, 12].map((o) => <rect key={o} x={(o - 1) * hut} y={-14 * hut} width={2 * hut} height={11 * hut} fill="#4A3414" />)}
              <rect x={-15 * hut} y={-16 * hut} width={30 * hut} height={2.4 * hut} fill="#6A4A1E" />
              <rect x={-12 * hut} y={-27 * hut} width={24 * hut} height={11 * hut} fill="#B88F40" /><path d={`M${-12 * hut} ${-21 * hut}H${12 * hut}M${-12 * hut} ${-24 * hut}H${12 * hut}`} stroke="#7B5A22" strokeWidth={hut * 0.6} />
              <rect x={-5 * hut} y={-26 * hut} width={10 * hut} height={8 * hut} fill="#FFB63A" className="dn-flick" /><path d={`M0 ${-26 * hut}V${-18 * hut}M${-5 * hut} ${-22 * hut}H${5 * hut}`} stroke="#5A3A0E" strokeWidth={hut * 0.6} />
              <path d={`M${-19 * hut} ${-26 * hut}L0 ${-42 * hut}L${19 * hut} ${-26 * hut}Z`} fill="#6E5420" /><path d={`M${-19 * hut} ${-26 * hut}L0 ${-42 * hut}L${19 * hut} ${-26 * hut}`} fill="none" stroke="#2E200A" strokeWidth={hut * 0.8} strokeLinejoin="round" />
              {[-12, -6, 0, 6, 12].map((o) => <path key={o} d={`M${o * hut} ${-27 * hut}L${o * 0.55 * hut} ${-37 * hut}`} stroke="#8E7030" strokeWidth={hut * 0.5} opacity=".7" />)}
              <path d={`M0 ${-42 * hut}V${-49 * hut}`} stroke="#2E200A" strokeWidth={hut * 0.8} /><path d={`M0 ${-49 * hut}L${9 * hut} ${-46.5 * hut}L0 ${-44 * hut}Z`} fill="#FF5A1A" />
              <Lantern x={-17 * hut} y={-17 * hut} s={hut * 0.8} dl={0} />
              <Lantern x={17 * hut} y={-17 * hut} s={hut * 0.8} dl={-1.6} />
            </g>
          </svg>
          {/* reflection of the lanterns */}
          <div style={{ position: 'absolute', left: lx - 24 * hut, width: 48 * hut, top: ly + 4, height: 24 * hut, background: 'radial-gradient(closest-side, rgba(255,160,60,.45), rgba(255,160,60,0))' }} className="dn-flick" />
          {/* embers drifting up across the whole scene */}
          {embers.slice(14).map((e) => <i key={e.i} className="dn-ember" style={{ left: `${e.x * 100}%`, top: hz + 20 + e.y * (h - hz - 20), width: e.s * 0.8, height: e.s * 0.8, opacity: 0.8, ['--d' as string]: `${e.d + 3}s`, ['--dl' as string]: `${e.dl}s`, ['--sx' as string]: `${e.sx}px`, ['--rise' as string]: `${e.rise}px` }} />)}
          {/* foreground fronds frame the edges */}
          <svg style={{ position: 'absolute', left: 0, top: 0, display: 'block' }} width={w} height={h}>
            {(() => {
              const y0 = hz + (h - hz) * (variant === 'lobby' ? 0.52 : 0.34)
              const k = Math.min(1.25, w / 400)
              return (
                <>
                  <Frond x={-8} y={y0} len={150 * k} ang={-30} d={6.5} dl={-1} />
                  <Frond x={-8} y={y0 + 26 * k} len={120 * k} ang={-2} d={7.5} dl={-3} droop={0.45} />
                  <Frond x={-8} y={y0 - 36 * k} len={96 * k} ang={-62} d={5.5} dl={-2} droop={0.2} />
                  <Frond x={w + 8} y={y0 + 20 * k} flip len={150 * k} ang={-32} d={7} dl={-2} />
                  <Frond x={w + 8} y={y0 + 46 * k} flip len={110 * k} ang={0} d={6} dl={-4} droop={0.45} />
                  <Frond x={w + 8} y={y0 - 14 * k} flip len={90 * k} ang={-64} d={5} dl={-1} droop={0.2} />
                </>
              )
            })()}
          </svg>
          {/* dim so panels read, plus vignette */}
          <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(125% 90% at 50% 38%, rgba(0,0,0,0) 55%, rgba(2,10,14,.55) 100%)' }} />
        </>
      )}
    </div>
  )
}
