// Duel for Middle-earth: the end (frames E1–E5) and its beats (M17–M21): a sky for how it ended, the winner, both
// players' braziers, the Quest's numbers, "Table" to look back and "Play again".
import { useEffect, useState } from 'react'
import type { LotrState, Race, Region } from '../../types/lotr'
import { RACES, REGIONS, REGION_NAMES } from '../../data/lotrCards'
import { isPresent, opponentOf, raceSymbols, regionsHeld } from '../../utils/lotrLogic'
import { AMBER, Brazier, EMBER, Mark, RACE_MARK, REGION_MARK, SideToken, Ui } from './Parts'
import { Stage } from './Stage'
import { Road, roadPositions } from './Road'

type Kind = 'reach' | 'catch' | 'races' | 'conquer' | 'most'

export function endKind(st: LotrState): Kind {
  const w = st.winner
  if (!w) return 'most'
  if (w.by === 'quest') return w.id && st.players[w.id]?.side === 'sauron' ? 'catch' : 'reach'
  if (w.by === 'races') return 'races'
  if (w.by === 'conquest') return 'conquer'
  return 'most'
}

export function EndView({ st, me, top, isHost, onTable, onPlayAgain, onLeave }: {
  st: LotrState; me: string; top: (y: number) => string; isHost: boolean; onTable: () => void; onPlayAgain: () => void; onLeave: () => void
}) {
  const them = opponentOf(st, me)
  const kind = endKind(st)
  const win = st.winner?.id ? st.players[st.winner.id] : null
  const winSide = win?.side ?? 'fellowship'
  const fellowship = st.seatOrder.find(id => st.players[id]?.side === 'fellowship') ?? me
  const sauron = opponentOf(st, fellowship)
  const pos = roadPositions(st, fellowship, sauron)
  const host = st.players[st.hostId]
  const heldMe = regionsHeld(st, me).length, heldThem = regionsHeld(st, them).length
  const title = {
    reach: 'The Ring is destroyed',
    catch: 'The Nine have found the Ring-bearer',
    races: 'Six Races stand together',
    conquer: `All Middle-earth is ${winSide === 'sauron' ? 'Sauron' : 'the Fellowship'}'s`,
    most: 'The chapters are told',
  }[kind]
  const how = { reach: 'The Quest', catch: 'The Quest', races: 'Support of the Races', conquer: 'Conquering Middle-earth', most: 'Most Regions at the end' }[kind]
  const line = {
    reach: 'Frodo and Sam reach Mount Doom.',
    catch: 'The Nazgûl catch Frodo and Sam on the road.',
    races: 'Elves, Ents, Hobbits, Humans, Dwarves and Wizards.',
    conquer: `${win?.name ?? ''} is present in all seven Regions.`,
    most: win ? `No one won outright. ${win.name} holds the most Regions, ${Math.max(heldMe, heldThem)} to ${Math.min(heldMe, heldThem)}.` : `No one won outright, and the Regions are level, ${heldMe} each.`,
  }[kind]
  const dawn = kind === 'reach'
  const titleDelay = kind === 'conquer' ? 1000 : kind === 'most' ? 1200 : 900
  const nightSky = 'linear-gradient(#0E1222 0 34%,#161B31 34% 54%,#232842 54% 70%,#3A3350 70% 84%,#55405A 84%)'
  const dawnSky = 'linear-gradient(#2B3556 0 35%,#5A4A66 35% 58%,#B4705A 58% 78%,#E7A564 78%)'

  const myR = new Set(raceSymbols(st.players[me]).races), thR = new Set(raceSymbols(st.players[them]).races)
  const raceLit = (r: Race) => (myR.has(r) ? 'you' : thR.has(r) ? 'them' : null)
  const regLit = (r: Region) => (isPresent(st, me, r) ? 'you' : isPresent(st, them, r) ? 'them' : null)
  // M19/M20/M21: the winning row's braziers flare in order; M17: yours flare one by one
  // M17: your braziers flare one by one (+120 each, after the dawn begins); M19: the six Races in order (120 apart, the
  // lit ones again); M20: the seven Regions in map order (120 apart); M21: beacons light alternately, yours then the
  // other's, as a count (160 apart)
  const myLit = [...RACES.filter(r => raceLit(r) === 'you').map(r => `race ${r}`), ...REGIONS.filter(r => regLit(r) === 'you').map(r => `region ${r}`)]
  // each player's own beacons, a Region both hold counting for both
  const mineR = REGIONS.filter(r => isPresent(st, me, r)), theirsR = REGIONS.filter(r => isPresent(st, them, r))
  const alternate: { r: Region; who: 'a' | 'b' }[] = []
  for (let k = 0; k < Math.max(mineR.length, theirsR.length); k++) { if (mineR[k]) alternate.push({ r: mineR[k], who: 'a' }); if (theirsR[k]) alternate.push({ r: theirsR[k], who: 'b' }) }
  const raceDelay = (r: Race, k: number) => (kind === 'races' ? k * 120 : kind === 'reach' && myLit.includes(`race ${r}`) ? 300 + myLit.indexOf(`race ${r}`) * 120 : null)
  const regDelay = (r: Region, k: number) => (kind === 'conquer' ? k * 120 : kind === 'most' ? alternate.findIndex(x => x.r === r) * 160
    : kind === 'reach' && myLit.includes(`region ${r}`) ? 300 + myLit.indexOf(`region ${r}`) * 120 : null)
  // M21's tally counts up as the beacons light
  const [tally, setTally] = useState(() => (kind === 'most' ? { a: 0, b: 0 } : { a: heldMe, b: heldThem }))
  useEffect(() => {
    if (kind !== 'most') return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce) { setTally({ a: heldMe, b: heldThem }); return }
    const ts = alternate.map((x, k) => window.setTimeout(() => setTally(t => (x.who === 'a' ? { ...t, a: t.a + 1 } : { ...t, b: t.b + 1 })), k * 160 + 300))
    return () => ts.forEach(clearTimeout)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // M17: the last hop onto Mount Doom; M18: the Nazgûl hop onto Frodo and Sam (180 settle)
  const hop = kind === 'reach' ? { hob: true, naz: false, key: 1, fromHob: pos.hob - 1, fromNaz: pos.naz }
    : kind === 'catch' ? { hob: false, naz: true, key: 1, fromHob: pos.hob, fromNaz: Math.min(pos.naz, pos.hob) - 1 } : null

  return (
    <Stage>
      <div className="abs sky" style={{ height: top(420), background: nightSky }} />
      {dawn && <div className="abs sky fx" style={{ height: top(420), background: dawnSky, animation: 'lotr-fade-in 1200ms cubic-bezier(.65,0,.35,1) 180ms both' }} />}
      {kind === 'catch' && <div className="abs fx" style={{ left: 0, right: 0, top: 0, height: top(420), background: 'rgba(229,102,74,.12)', animation: 'lotr-wash 1200ms cubic-bezier(.65,0,.35,1) 180ms both', ['--to' as string]: 1 }} />}
      <div className="abs" style={{ left: 0, right: 0, top: top(0), height: 420, pointerEvents: 'none' }}>
        <div className="mt" style={{ top: 270, height: 150, background: dawn ? '#4A3A52' : '#2A2740', clipPath: 'polygon(0 60%,10% 30%,18% 45%,30% 12%,40% 40%,52% 22%,62% 48%,70% 35%,78% 55%,88% 20%,94% 8%,100% 30%,100% 100%,0 100%)' }} />
        <div className="mt" style={{ top: 305, height: 115, background: dawn ? '#33283C' : '#1F1C2E', clipPath: 'polygon(0 50%,14% 30%,26% 52%,38% 28%,50% 50%,64% 34%,74% 58%,82% 40%,90% 4%,95% 16%,100% 40%,100% 100%,0 100%)' }} />
        <span className="abs" style={{ left: 327, top: 305, width: 22, height: 10, borderRadius: '50%', background: EMBER, filter: 'blur(3px)' }} />
        <div className="mt" style={{ top: 362, height: 58, background: '#1A1A1E', clipPath: 'polygon(0 40%,20% 25%,45% 45%,70% 20%,100% 35%,100% 100%,0 100%)' }} />
        <Road st={st} hob={pos.hob} naz={Math.min(pos.naz, pos.hob)} y0={382} fellowship={fellowship} sauron={sauron} sideMe={st.players[me].side ?? 'fellowship'} gap={pos.hob - pos.naz} hop={hop} />
        {kind === 'reach' && <span className="abs" style={{ left: 342 - 28, top: 330, width: 56, height: 56, borderRadius: '50%', background: 'radial-gradient(#FFB547,transparent 70%)' }} />}
      </div>

      <div className="abs fx" style={{ left: 16, right: 16, top: top(84), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, zIndex: 4,
        animation: `lotr-rise 420ms cubic-bezier(.2,.8,.2,1) ${titleDelay}ms both` }}>
        <span className="chip" style={{ height: 28, fontSize: 13, background: 'rgba(8,9,15,.5)' }}>{how}</span>
        {win ? <SideToken side={winSide} size={64} /> : <span className="row" style={{ gap: 6 }}><SideToken side="fellowship" size={48} /><SideToken side="sauron" size={48} /></span>}
        <div className="endt" role="heading" aria-level={1}>{title}</div>
        <div className="sht" style={{ textAlign: 'center', color: '#F3EEE4' }}>{line}</div>
      </div>

      <div className="abs" style={{ left: 16, top: top(440), font: '400 18px var(--disp)' }}>{win ? `${win.name} wins` : 'A shared victory'}</div>
      <div className="abs row" style={{ left: 16, right: 16, top: top(476), gap: 6 }}>
        <Count icon="people" a={new Set([...myR]).size + (raceSymbols(st.players[me]).eagle ? 1 : 0)} b={new Set([...thR]).size + (raceSymbols(st.players[them]).eagle ? 1 : 0)} />
        {RACES.map((r, k) => <Flare key={r} lit={raceLit(r)} mark={RACE_MARK[r]} delay={raceLit(r) ? raceDelay(r, k) : null} />)}
      </div>
      <div className="abs row" style={{ left: 16, right: 60, top: top(526), gap: 6 }}>
        <Count icon="banner" a={tally.a} b={tally.b} />
        {REGIONS.map((r, k) => <Flare key={r} lit={regLit(r)} mark={REGION_MARK[r]} delay={regLit(r) ? regDelay(r, k) : null} label={REGION_NAMES[r]} />)}
      </div>
      <div className="abs sht" style={{ left: 16, right: 16, top: top(584) }}>
        Quest: the Nine {st.players[sauron]?.quest ?? 0} of 14, Frodo and Sam {st.players[fellowship]?.quest ?? 0} of 14 towards Mount Doom.
      </div>

      <div className="foot btns">
        <button className="bt s" style={{ flex: 1 }} onClick={onTable}><Ui name="table" size={20} />Table</button>
        {isHost
          ? <button className="bt p" style={{ flex: 1 }} onClick={onPlayAgain}><Ui name="turn" size={20} />Play again</button>
          : <div className="sht" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>Waiting for {host?.name ?? 'the host'} to play again</div>}
      </div>
      <button className="abs iconbt" aria-label={isHost ? 'Close the room' : 'Leave the room'} style={{ left: 6, top: 'calc(var(--safe-top) + 2px)', zIndex: 5 }} onClick={onLeave}>
        <Ui name="close" size={20} />
      </button>
    </Stage>
  )
}

function Count({ icon, a, b }: { icon: 'people' | 'banner'; a: number; b: number }) {
  return (
    <span className="row" style={{ width: 70, gap: 4, font: '800 16px/1 var(--ui)', flex: 'none' }}>
      {icon === 'people' ? <Ui name="people" size={16} color="#BCB6AB" /> : <Mark name="parts/banner" size={16} color="#BCB6AB" />}
      <span style={{ color: AMBER }}>{a}</span><span style={{ color: '#BCB6AB', fontSize: 12 }}>·</span><span style={{ color: EMBER }}>{b}</span>
    </span>
  )
}

function Flare({ lit, mark, delay, label }: { lit: 'you' | 'them' | null; mark: Parameters<typeof Brazier>[0]['mark']; delay: number | null; label?: string }) {
  return (
    <span aria-label={label} style={{ display: 'inline-flex' }} className={delay != null && lit ? 'flame-in' : undefined}>
      <Brazier lit={lit} mark={mark} style={delay != null ? { ['--d' as string]: `${delay}ms` } : undefined} />
    </span>
  )
}
