// Duel for Middle-earth, round 2: the end (frames E1–E5, final_A/lotr/v2/frames-other.js) and its finales (M17–M21):
// each ending its own world (dawn and Doom erupting with eagles; an ember sky with the Nine riding; six or seven beacon
// towers on a ridge), the title over it, then who won and the three tracks, Table and Play again. The backdrop is drawn
// still; what moves in a finale (flames, eagles, riders, fell beasts, the eruption, the line of light) is its own layer.
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { LotrState } from '../../types/lotr'
import { RACES, REGIONS } from '../../data/lotrCards'
import { isPresent, opponentOf, raceSymbols, regionsHeld } from '../../utils/lotrLogic'
import { BANDS, K, W, World } from './art'
import { AMB, EMB, INK, MUT, Tok, flameCol, sideLit } from './Card'
import { Mark, RACE_MARK, REGION_MARK } from './Parts'
import { Bowl, Road } from './TableV2'
import type { Lit } from './TableV2'
import { Roll } from './Roll'
import { Icon } from './icons'
import { T, an } from './motion'
import type { Frame } from './frame'

export type EndKind = 'reach' | 'catch' | 'races' | 'conquer' | 'most'

export function endKind(st: LotrState): EndKind {
  const w = st.winner
  if (!w) return 'most'
  if (w.by === 'quest') return w.id && st.players[w.id]?.side === 'sauron' ? 'catch' : 'reach'
  if (w.by === 'races') return 'races'
  if (w.by === 'conquest') return 'conquer'
  return 'most'
}

/** The ridge and its towers, unlit (design's `even`); the flames are their own layer. */
function ridgeAt(Wd: number, n: number) { const m = Wd * 0.1, step = (Wd - 2 * m) / (n - 1); return (i: number) => m + i * step }
function ridgeBase(Wd: number, y: number, n: number, sz: number) {
  const x = ridgeAt(Wd, n)
  let v = `<path d="M0 ${y + 6} Q${Wd / 2} ${y - 2} ${Wd} ${y + 6} V${y + 60} H0Z" fill="#1E1822"/>`
  for (let i = 0; i < n; i++) v += `<rect x="${x(i) - 1.5}" y="${y - 2}" width="3" height="10" fill="#120E16"/>` + W.beacon(x(i), y, '', sz)
  return v
}
/** design's beacon burns amber or ember; the Fellowship's is recoloured to its blue fire */
const blue = (l: Lit, svg: string) => (l === 'b' ? svg.split('#FFB547').join('#8EC3F4').split('#FFF0B8').join('#F4F9FF') : svg)
function ridgeFlames(Wd: number, y: number, lit: Lit[], sz: number) {
  const x = ridgeAt(Wd, lit.length)
  return lit.map((l, i) => (l ? `<g data-b="${i}" style="transform-box:fill-box;transform-origin:50% 100%">${blue(l, W.beacon(x(i), y, l === 'b' ? 'y' : l, sz))}</g>` : '')).join('')
}

const Svg = ({ w, h, html, fx, style }: { w: number; h: number; html: string; fx: string; style?: CSSProperties }) => (
  <svg data-fx={fx} className="abs" style={{ left: 0, top: 0, overflow: 'visible', pointerEvents: 'none', ...style }} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden dangerouslySetInnerHTML={{ __html: html }} />
)

/** The ending's world (design's heroSvg), its still backdrop and its moving layers. */
function Hero({ kind, w, h, lit }: { kind: EndKind; w: number; h: number; lit: Lit[] }) {
  const hz = h - 30
  const below = <div className="abs" style={{ left: 0, top: hz, width: w, height: h - hz, background: '#1A1A1E' }} />
  const world = (o: Parameters<typeof World>[0]['o']) => <div data-fx="world" className="abs" style={{ left: 0, top: 0, width: w, height: h }}><World w={w} h={h} o={o} /></div>
  if (kind === 'reach') {
    const dx = w * 0.8, dy = hz - 4, dh = h * 0.22
    return <>
      {world({ bands: BANDS.dawn, hz, pal: 'dawn', seed: 21, stars: 12, sun: [w * 0.82, hz * 0.62, 20, '#FFE0A0'], doom: [dx, dy, dh, {}], tower: [w * 0.97, hz - 14, h * 0.16], clouds: 5 })}
      {/* the eruption: the fire column and embers grow out of the crater; two shock rings spread */}
      <Svg fx="erupt" w={w} h={h} html={W.doom(dx, dy, dh, { erupt: 1 })} style={{ transformOrigin: `${dx}px ${dy - dh}px` }} />
      {[0, 1].map(i => <span key={i} data-fx="ring" className="abs" style={{ left: dx - 30, top: dy - dh - 30, width: 60, height: 60, borderRadius: '50%', border: '2px solid #FFD08A', opacity: 0 }} />)}
      <Svg fx="eagles" w={w} h={h} html={([[0.18, 0.36], [0.3, 0.3], [0.42, 0.4]] as const).map(([x, y]) => K.wings(w * x, h * y, 0.5, '#3A2A3A')).join('')} />
    </>
  }
  if (kind === 'catch') return <>
    {world({ bands: ['#120A10', '#1E0E14', '#2E141A', '#4A1C20', '#6E2A24'], hz, pal: 'ember', seed: 22, stars: 40, moon: [w * 0.78, hz * 0.38, 16], moonCol: '#E8A890',
      doom: [w * 0.9, hz - 4, h * 0.22, {}], tower: [w * 0.72, hz - 10, h * 0.3, 1], clouds: 5 })}
    <Svg fx="beasts" w={w} h={h} html={K.wings(w * 0.3, hz * 0.32, 0.9, '#08050A') + K.wings(w * 0.52, hz * 0.24, 0.6, '#08050A')} />
    <Svg fx="riders" w={w} h={h} html={W.riders(w * 0.06, hz + 6, 5, h * 0.085, '#08050A')} />
  </>
  const y = hz - 26
  if (kind === 'races') return <>
    {world({ bands: BANDS.dawn, hz: hz - 40, pal: 'dawn', seed: 23, stars: 20, sun: [w * 0.5, hz * 0.5, 16, '#FFE0A0'], clouds: 4, near: false, extra: ridgeBase(w, y, 6, 1.5) })}
    {/* the line of light along the ridge, joining the six */}
    <Svg fx="line" w={w} h={h} html={`<path d="M${w * 0.1} ${y - 30} Q${w / 2} ${y - 38} ${w * 0.9} ${y - 30}" stroke="#FFD08A" stroke-width="2.5" stroke-linecap="round" fill="none" opacity=".8"/>`} />
    <Svg fx="flames" w={w} h={h} html={ridgeFlames(w, y, lit, 1.5)} />
    {below}
  </>
  if (kind === 'conquer') return <>
    {world({ bands: ['#100A10', '#1C0E14', '#2A1418', '#40181C', '#5A2222'], hz: hz - 40, pal: 'ember', seed: 24, stars: 30, tower: [w * 0.5, hz - 46, h * 0.34, 1], clouds: 4, near: false, extra: ridgeBase(w, y, 7, 1.4) })}
    <Svg fx="flames" w={w} h={h} html={ridgeFlames(w, y, lit, 1.4)} />
    {below}
  </>
  return <>
    {world({ bands: BANDS[3], hz: hz - 40, pal: 'deep', seed: 25, stars: 120, moon: [w * 0.2, hz * 0.34, 14], clouds: 4, near: false, doom: [w * 0.88, hz - 44, h * 0.16, {}], extra: ridgeBase(w, y, 7, 1.4) })}
    <Svg fx="flames" w={w} h={h} html={ridgeFlames(w, y, lit, 1.4)} />
    {below}
  </>
}

export function EndV2({ F, st, me, isHost, onTable, onPlayAgain, onLeave }: {
  F: Frame; st: LotrState; me: string; isHost: boolean; onTable: () => void; onPlayAgain: () => void; onLeave: () => void
}) {
  const them = opponentOf(st, me)
  const kind = endKind(st)
  const win = st.winner?.id ? st.players[st.winner.id] : null
  const winSide = win?.side ?? 'fellowship'
  const fellowship = st.seatOrder.find(id => st.players[id]?.side === 'fellowship') ?? me
  const sauron = opponentOf(st, fellowship)
  const f = st.players[fellowship]?.quest ?? 0, s = st.players[sauron]?.quest ?? 0
  const host = st.players[st.hostId]
  const heldMe = regionsHeld(st, me).length, heldThem = regionsHeld(st, them).length
  const myR = raceSymbols(st.players[me]), thR = raceSymbols(st.players[them])
  // flames in each side's colour (the Fellowship's blue fire, Sauron's ember), whoever is looking
  const myL = sideLit(st.players[me]?.side), thL = sideLit(st.players[them]?.side)
  const raceLit = RACES.map((r): Lit => (myR.races.includes(r) ? myL : thR.races.includes(r) ? thL : ''))
  const regLit = REGIONS.map((r): Lit => (isPresent(st, me, r) ? myL : isPresent(st, them, r) ? thL : ''))
  const rc = [new Set(myR.races).size + (myR.eagle ? 1 : 0), new Set(thR.races).size + (thR.eagle ? 1 : 0)]
  const title = {
    reach: 'The Ring is destroyed', catch: 'The Nine have found the Ring-bearer', races: 'Six Races stand together',
    conquer: `All Middle-earth is ${winSide === 'sauron' ? 'Sauron' : 'the Fellowship'}'s`, most: 'The chapters are told',
  }[kind]
  const how = { reach: 'The Quest', catch: 'The Quest', races: 'Support of the Races', conquer: 'Conquering Middle-earth', most: 'Most Regions at the end' }[kind]
  const howMark = { reach: 'parts/ring', catch: 'parts/ring', races: 'races/elves', conquer: 'parts/banner', most: 'parts/banner' }[kind] as 'parts/ring'
  const line = {
    reach: 'Frodo and Sam reach Mount Doom.', catch: 'The Nazgûl catch Frodo and Sam on the road.',
    races: 'Elves, Ents, Hobbits, Humans, Dwarves and Wizards.', conquer: `${win?.name ?? ''} is present in all seven Regions.`,
    most: win ? `No one won outright. ${win.name} holds the most Regions, ${Math.max(heldMe, heldThem)} to ${Math.min(heldMe, heldThem)}.` : `No one won outright, and the Regions are level, ${heldMe} each.`,
  }[kind]
  const wonRow = kind === 'reach' || kind === 'catch' ? 0 : kind === 'races' ? 1 : 2
  // the winner's beacons: E3 lights the six Races, E4 the seven Regions in the winner's colour, E5 each Region as held
  const winLit: Lit = sideLit(win?.side)
  const heroLit = kind === 'races' ? RACES.map(() => winLit) : kind === 'conquer' ? REGIONS.map(() => winLit) : regLit

  // ── the finale's state: the last hop (M17, M18), your braziers flaring one by one (M17), the tally (M21) ──────────
  const quest = kind === 'reach' || kind === 'catch'
  const [hopped, setHopped] = useState(!quest)
  const myLit = [...raceLit.map((l, i) => (l === myL ? `r${i}` : '')), ...regLit.map((l, i) => (l === myL ? `g${i}` : ''))].filter(Boolean)
  const [flared, setFlared] = useState(kind === 'reach' ? 0 : myLit.length)
  const alternate: number[] = []
  {
    const mine = regLit.map((l, i) => (l === myL ? i : -1)).filter(i => i >= 0), theirs = regLit.map((l, i) => (l === thL ? i : -1)).filter(i => i >= 0)
    for (let k = 0; k < Math.max(mine.length, theirs.length); k++) { if (mine[k] != null) alternate.push(mine[k]); if (theirs[k] != null) alternate.push(theirs[k]) }
  }
  const [tally, setTally] = useState(kind === 'most' ? 0 : alternate.length)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current
    if (!el) return
    const q = (sel: string) => el.querySelector(sel) as HTMLElement | null
    const qa = (sel: string) => [...el.querySelectorAll(sel)] as HTMLElement[]
    const timers: number[] = []
    const at = (ms: number, f: () => void) => timers.push(window.setTimeout(f, T(ms)))
    const rise = (sel: string, at0: number) => an(q(sel), [{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 520, at0, 'settle')
    const flame = (g: Element | null, at0: number) => an(g, [{ transform: 'scale(0)' }, { transform: 'scale(1.15)', offset: 0.65 }, { transform: 'scale(1)' }], 360, at0, 'land')
    const world = q('[data-fx="world"]')
    if (kind === 'reach') {
      // M17: the dawn blooms in from the horizon (1200 slide); the last hop (260 land at 600); Doom erupts (1400 settle at 600);
      // the eagles cross from the left (2400 sine at 800); how, token, title rise 700 apart from 1400; the rows (360 land at
      // 2800), your braziers flaring one by one; Table and Play again (300 at 4600)
      an(world, [{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], 1200, 0, 'slide', { keep: true })
      at(600, () => setHopped(true))
      an(q('[data-fx="erupt"]'), [{ transform: 'scaleY(0)', opacity: 0 }, { transform: 'scaleY(1)', opacity: 1 }], 1400, 600, 'settle')
      qa('[data-fx="ring"]').forEach((r, i) => an(r, [{ transform: 'scale(.2)', opacity: 0.9 }, { transform: 'scale(4)', opacity: 0 }], 1400, 600 + i * 300, 'settle'))
      an(q('[data-fx="eagles"]'), [{ transform: `translateX(${-F.W * 0.7}px)`, opacity: 0 }, { transform: `translateX(${-F.W * 0.35}px)`, opacity: 1, offset: 0.3 }, { transform: 'none', opacity: 1 }], 2400, 800, 'sine')
    } else if (kind === 'catch') {
      // M18: the sky reddens (1200 slide); the Nazgûl's hop onto Frodo and Sam (300 land at 500); five riders gallop in (1800 slide
      // at 300); the fell beasts drift across (3000 sine at 800); title and rows as M17
      an(world, [{ opacity: 0 }, { opacity: 1 }], 1200, 0, 'slide')
      at(500, () => setHopped(true))
      an(q('[data-fx="riders"]'), [{ transform: `translateX(${-F.W * 0.6}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 1800, 300, 'slide')
      an(q('[data-fx="beasts"]'), [{ transform: 'translateX(-40px)', opacity: 0 }, { transform: 'translateX(-20px)', opacity: 1, offset: 0.2 }, { transform: 'translateX(30px)', opacity: 1 }], 3000, 800, 'sine')
    } else {
      // M19: dawn rises behind the ridge (1200 slide); six towers light left to right, 220 apart from 600; the line of light runs
      // along the ridge (800 settle at 2000). M20: the sky burns red from the top down (1200 slide); seven beacons light ember,
      // 160 apart from 600; the Dark Tower's light opens (800 settle at 1700). M21: the night settles (1200 slide); beacons light
      // alternately, yours then hers, 160 apart from 600, as the tally counts up; the winning count glows (400 at 2000)
      if (kind === 'conquer') an(world, [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], 1200, 0, 'slide', { keep: true })
      else if (kind === 'races') an(world, [{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], 1200, 0, 'slide', { keep: true })
      else an(world, [{ opacity: 0 }, { opacity: 1 }], 1200, 0, 'slide')
      const order = kind === 'most' ? alternate : heroLit.map((_, i) => i)
      const gap = kind === 'races' ? 220 : 160
      order.forEach((i, k) => {
        const g = q(`[data-fx="flames"] [data-b="${i}"]`)
        if (g) { g.style.opacity = '0'; at(600 + k * gap, () => { g.style.opacity = '1' }); flame(g, 600 + k * gap) }
        if (kind === 'most') at(600 + k * gap + 200, () => setTally(t => t + 1))
      })
      if (kind === 'races') an(q('[data-fx="line"]'), [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], 800, 2000, 'settle', { keep: true })
      if (kind === 'conquer') qa('[data-fx="world"] circle[fill="#E5664A"]').forEach(c => an(c, [{ opacity: 0 }, { opacity: 1 }], 800, 1700, 'settle'))
      if (kind === 'most') an(q('[data-tally-win]'), [{ transform: 'scale(1)', textShadow: '0 0 0 transparent' }, { transform: 'scale(1.2)', textShadow: '0 0 14px #FFB547' }, { transform: 'scale(1)', textShadow: '0 0 0 transparent' }], 400, 2000, 'linear')
    }
    if (quest) {
      rise('[data-end="how"]', 1400); rise('[data-end="tok"]', 2100); rise('[data-end="title"]', 2800); rise('[data-end="line"]', 2800)
      an(q('[data-end="rows"]'), [{ transform: 'translateY(12px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 360, 2800, 'land')
      if (kind === 'reach') myLit.forEach((_, k) => at(3160 + k * 120, () => setFlared(n => n + 1)))
      an(q('[data-end="buttons"]'), [{ opacity: 0 }, { opacity: 1 }], 300, 4600, 'linear')
    } else {
      ;['how', 'tok', 'title', 'line', 'rows'].forEach(k => rise(`[data-end="${k}"]`, 1400))
    }
    return () => timers.forEach(clearTimeout)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const heroH = F.c ? 330 : Math.round(F.H * 0.56)
  const ty = F.st + (F.c ? 20 : F.big ? 40 : 30)
  let y = heroH + (F.c ? 10 : 18)
  const winY = y
  y += F.c ? 40 : 50
  const by = F.H - F.sb - 12 - 52
  const rh = Math.max(44, Math.min(64, Math.floor((by - y - 20) / 3)))
  const bs = F.c ? 28 : F.big ? 36 : 32
  const cnt = (a: number, b: number, glow?: 'a' | 'b') => (
    <span className="cnt" style={{ fontSize: 16 }}>
      <span style={{ color: flameCol(st.players[me]?.side) }} data-tally-win={glow === 'a' ? true : undefined}><Roll value={a} /></span><span className="d">·</span>
      <span style={{ color: flameCol(st.players[them]?.side) }} data-tally-win={glow === 'b' ? true : undefined}><Roll value={b} /></span>
    </span>
  )
  const row = (i: number, label: ReactNode, mid: ReactNode, count: ReactNode) => (
    <div className="trk" style={{ top: y + i * rh, height: rh }}>
      <span className="lb">{label}</span><span style={{ position: 'relative', flex: 1, height: '100%' }}>{mid}</span>{count}{wonRow === i && win && <span className="won">Won</span>}
    </div>
  )
  // M17: your braziers flare one by one; M21: the tally counts as the beacons light
  const shownLit = (key: string, l: Lit): Lit => (l !== myL || kind !== 'reach' ? l : myLit.indexOf(key) < flared ? myL : '')
  const tallied = alternate.slice(0, tally)
  const tallyMe = kind === 'most' ? tallied.filter(i => regLit[i] === myL).length : heldMe
  const tallyThem = kind === 'most' ? tallied.filter(i => regLit[i] === thL).length : heldThem
  return (
    <div ref={root}>
      <div className="abs" style={{ left: 0, top: 0, width: F.W, height: F.H, background: '#1A1A1E' }} />
      <Hero kind={kind} w={F.W} h={heroH} lit={heroLit} />
      {quest && <Road F={F} y0={heroH - (F.c ? 34 : 44)} fr={kind === 'reach' ? (hopped ? 14 : 13) : f} gap={kind === 'reach' ? 14 - s : hopped ? 0 : 1} labels={false} danger={kind === 'catch'} />}
      <button className="abs" aria-label={isHost ? 'Close the room' : 'Leave the room'} onClick={onLeave}
        style={{ left: 6, top: F.st + 2, width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', color: INK, zIndex: 5 }}><Icon name="x" size={20} /></button>
      <div className="abs" style={{ left: 0, top: ty, width: F.W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center', padding: '0 20px',
        textShadow: '0 2px 14px rgba(8,9,15,.9),0 0 2px rgba(8,9,15,.6)', zIndex: 4 }}>
        <span data-end="how" style={{ height: 30, padding: '0 14px', borderRadius: 15, background: 'rgba(8,9,15,.55)', display: 'flex', alignItems: 'center', gap: 7, font: "700 13px/1 'Work Sans'" }}><Mark name={howMark} size={16} color={AMB} />{how}</span>
        {!F.c && <span data-end="tok" style={{ display: 'flex', gap: 6 }}>{win ? <Tok side={winSide} s={64} /> : <><Tok side="fellowship" s={48} /><Tok side="sauron" s={48} /></>}</span>}
        <div data-end="title" className="disp" role="heading" aria-level={1} style={{ fontSize: F.c ? 28 : F.big ? 44 : 40, lineHeight: 1.04, textWrap: 'balance', maxWidth: F.W - 40 } as CSSProperties}>{title}</div>
        <div data-end="line" style={{ font: `600 ${F.c ? 15 : 17}px/1.35 'Work Sans'`, maxWidth: F.W - 60, textWrap: 'balance' } as CSSProperties}>{line}</div>
      </div>
      <div data-end="rows">
        <div className="abs" style={{ left: 20, top: winY, display: 'flex', alignItems: 'center', gap: 10 }}>
          {win ? <Tok side={winSide} s={F.c ? 26 : 32} /> : null}
          <span className="disp" style={{ fontSize: F.c ? 24 : 30, lineHeight: 1 }}>{win ? `${win.name} wins` : 'A shared victory'}</span>
        </div>
        {row(0, <><Mark name="parts/ring" size={18} color={MUT} />Quest</>,
          <span style={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', font: "600 14px/1.3 'Work Sans'", color: MUT, whiteSpace: 'nowrap' }}>
            Nazgûl <b style={{ color: EMB }}>{s}</b> · {F.W < 430 ? 'Frodo' : 'Frodo and Sam'} <b style={{ color: AMB }}>{f}</b> of 14
          </span>, null)}
        {row(1, <><span style={{ display: 'flex' }}><Icon name="people" /></span>Races</>,
          <>{RACES.map((r, i) => <Bowl key={r} id={`end-${r}`} x={i * bs} y={Math.round((rh - 40) / 2) - 2} mark={RACE_MARK[r]} lit={shownLit(`r${i}`, raceLit[i])} scale={F.c ? 0.85 : 1} />)}</>, cnt(rc[0], rc[1]))}
        {row(2, <><Mark name="parts/banner" size={18} color={MUT} />Regions</>,
          <>{REGIONS.map((r, i) => <Bowl key={r} id={`end-${r}`} x={i * bs * 0.88} y={Math.round((rh - 40) / 2) - 2} mark={REGION_MARK[r]} lit={shownLit(`g${i}`, regLit[i])} scale={F.c ? 0.8 : 0.92} />)}</>,
          cnt(tallyMe, tallyThem, kind === 'most' && win ? (win.id === me ? 'a' : 'b') : undefined))}
      </div>
      <div data-end="buttons" className="abs" style={{ left: 16, top: by, width: F.W - 32, display: 'flex', gap: 8 }}>
        <button className="bt s" onClick={onTable}><Icon name="table" size={22} />Table</button>
        {isHost
          ? <button className="bt p" onClick={onPlayAgain}><Icon name="turn" />Play again</button>
          : <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', font: "500 14px/20px 'Work Sans'", color: MUT }}>Waiting for {host?.name ?? 'the host'} to play again</div>}
      </div>
    </div>
  )
}
