// Heat design U, "Autumn, two worlds": design O's layout (framed map with two panels beside it, a lacquer cockpit below) leaned
// all the way into the Japanese-autumn look, and drawn differently for each track. USA is Maple Pass at dusk; Great Britain is
// Ginkgo Valley at dawn. Shared craft lives in ./u/ (World, Circuit, kit, parts, Lobby); design V reuses it on another layout.
import { useRef, type ReactNode } from 'react'
import type { HeatState } from '../../types/heat'
import type { HeatDesign, HeatDesignProps } from './types'
import { useT } from '../heat/u/theme'
import { Btn, Dial, Flame, Lantern, Panel, Root, safeBottom, useSize } from '../heat/u/kit'
import { Leaves } from '../heat/u/World'
import { Circuit } from '../heat/u/Circuit'
import { Lobby } from '../heat/u/Lobby'
import { usePlan, useResolve } from '../heat/u/logic'
import { GearGate, Hand, Ledger, LockedChip, OrderChip, StatusLine, NowMoving, PaceCard, ResolveControls, Standings, TopBar, Tray } from '../heat/u/parts'
import { paceNotes } from '../../utils/heat/heatView'

/** The stage in a lacquer frame hung with two lanterns, plus two side panels (portrait map) or a row beneath (landscape). */
function MapZone({ state, me, activeId, nextCorner, pad, panels, infoH = 150 }: { state: HeatState; me: string; activeId?: string; nextCorner?: number; pad: number; panels: ((pw: number) => ReactNode)[]; infoH?: number }) {
  const t = useT()
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const gap = 8
  const aw = w - pad * 2
  const fr = 14
  const sP = Math.min(((aw * 0.54) - fr) / 112, (h - fr - 8) / 152)
  const sL = Math.min((aw - fr) / 152, (h - infoH - gap - fr - 8) / 112)
  const land = sL > sP * 1.04
  const mapW = land ? aw - fr : Math.floor(112 * sP)
  const mapH = land ? h - infoH - gap - fr - 8 : h - fr - 8
  const asideW = land ? Math.floor((aw - gap * (panels.length - 1)) / panels.length) : aw - Math.floor(112 * sP) - fr - gap
  return (
    <div ref={ref} style={{ flex: 1, minHeight: 0, padding: `0 ${pad}px 8px`, display: 'flex', flexDirection: land ? 'column' : 'row', gap, alignItems: land ? 'center' : 'stretch', justifyContent: 'flex-start' }}>
      {w > 0 && (
        <>
          <Panel className="ao-rise" style={{ flex: 'none', alignSelf: land ? 'center' : 'flex-start', padding: 7, borderRadius: 16, lineHeight: 0 }} radius={16} line={2.5} studs>
            <div style={{ position: 'relative', borderRadius: 10, overflow: 'hidden', boxShadow: 'inset 0 0 0 1.5px rgba(232,190,100,.6)' }}>
              <Circuit state={state} w={mapW} h={mapH} land={land} meId={me} activeId={activeId} nextCorner={nextCorner} />
              <div style={{ position: 'absolute', inset: 0, background: t.id === 'usa' ? 'linear-gradient(130deg, rgba(255,200,140,.16), transparent 42%, rgba(30,20,90,.28))' : 'linear-gradient(130deg, rgba(255,240,200,.22), transparent 42%, rgba(10,40,80,.22))', pointerEvents: 'none' }} />
              <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}><Leaves t={t} w={Math.max(60, mapW)} h={Math.max(60, mapH)} count={4} seed={5} /></div>
              <i className="ao-mist" style={{ bottom: 6, height: 22, background: `radial-gradient(ellipse at 50% 50%, rgba(${t.mistRGB},.4), rgba(${t.mistRGB},0) 70%)`, ['--d' as string]: '14s' }} />
            </div>
            <Lantern size={22} cord={7} delay={0} hue={t.id === 'gb' ? '#F2C04A' : undefined} style={{ left: 18, top: -6, zIndex: 3 }} />
            <Lantern size={22} cord={7} delay={-1.4} hue="#F2A33A" style={{ right: 18, top: -6, zIndex: 3 }} />
          </Panel>
          <div style={{ flex: land ? '0 1 auto' : 1, maxHeight: land ? infoH : undefined, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: land ? 'row' : 'column', gap, width: land ? '100%' : undefined, alignItems: 'stretch' }}>
            {panels.map((p, i) => <div key={i} className="ao-rise" style={{ ['--i' as string]: i + 1, flex: i === panels.length - 1 ? 1 : 'none', minHeight: 0, minWidth: 0, width: land ? asideW : undefined, display: 'flex', flexDirection: 'column' } as React.CSSProperties}>{p(asideW)}</div>)}
          </div>
        </>
      )}
    </div>
  )
}

/** The tray along the bottom: floating lacquer, so the world still shows round it. */
function Cockpit({ children, pad }: { children: ReactNode; pad: number }) {
  return (
    <div style={{ padding: `0 ${Math.max(6, pad - 4)}px calc(${safeBottom} + 8px)`, flex: 'none' }}>
      <Panel style={{ borderRadius: 22, padding: `12px ${pad}px 11px`, boxShadow: '0 4px 0 rgba(0,0,0,.5), 0 16px 30px rgba(4,8,24,.65), inset 0 1.5px 0 rgba(255,255,255,.3), inset 0 -10px 18px rgba(0,0,0,.35), 0 0 0 1.5px rgba(232,190,100,.55)' }} radius={22} line={4} sheen>
        {children}
      </Panel>
    </div>
  )
}

function Plan({ state, me }: HeatDesignProps) {
  const pl = usePlan(state, me)
  const { p, gear, setGear, locked, setLocked, cluttered, chosenIdx, ok, prev, shiftHeat, mid, notes, tap, others, lockedCount, heatLeft, speedTxt, status } = pl
  return (
    <Root track={state.settings.track} hzPx={92} dim={0.4}>
      {({ w, h }) => {
        const pad = w < 400 ? 10 : 14
        const D = Math.max(64, Math.min(96, Math.round(w * 0.205)))
        const gateW = w - pad * 2 - D * 2 - 14 - 8
        return (
          <>
            <TopBar pad={pad} title={`Round ${state.round}`} sub="Plan your move"
              right={<LockedChip others={others} lockedCount={lockedCount} />} />
            <MapZone state={state} me={me} pad={pad} nextCorner={notes?.corner.index}
              panels={[() => <PaceCard state={state} me={me} speed={mid} shiftHeat={shiftHeat} />, () => <Standings state={state} me={me} />]} />
            <Cockpit pad={pad}>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 7, marginBottom: 6 }}>
                <Dial value={mid} max={20} size={D} label="SPEED" display={speedTxt} sub={prev.stress > 0 ? 's' : undefined} range={prev.stress > 0 ? [prev.min, prev.max] : undefined} />
                <GearGate p={p} gear={gear} setGear={setGear} w={gateW} locked={locked} />
                <Dial value={heatLeft} max={6} size={D} label="HEAT" display={`${heatLeft}`} redTo={1} glow />
              </div>
              <Tray><Hand hand={p.hand} w={w - pad * 2 - 30 - 8} maxH={h < 700 ? 78 : 106} selected={chosenIdx} setPick={tap} dimHeat={!cluttered} /></Tray>
              <StatusLine text={status} />
              <Btn big tone={locked ? 'slate' : 'sun'} disabled={!ok} onClick={() => setLocked((l) => !l)} style={{ width: '100%' }}>
                {locked ? <>Locked in · tap to change</> : <><Flame size={19} /> Lock in · speed {speedTxt}</>}
              </Btn>
            </Cockpit>
          </>
        )
      }}
    </Root>
  )
}

function Resolve({ state, me }: HeatDesignProps) {
  const rs = useResolve(state, me)
  const { step, mine, moverId, bonus } = rs
  return (
    <Root track={state.settings.track} hzPx={92} dim={0.4}>
      {({ w, h }) => {
        const pad = w < 400 ? 10 : 14
        const D = Math.max(56, Math.min(78, Math.round(w * 0.165)))
        return (
          <>
            <TopBar pad={pad} title={`Round ${state.round}`} sub={step === 'discard' ? 'Draw up' : step === 'slipstream' ? 'Slipstream' : 'The cars move'}
              right={<OrderChip state={state} moverId={moverId} />} />
            <MapZone infoH={250} state={state} me={me} pad={pad} activeId={moverId} nextCorner={paceNotes(state, moverId)?.corner.index}
              panels={[(pw) => <NowMoving state={state} pid={moverId} pw={pw} speedBonus={mine && step === 'react' ? bonus : 0} />, () => <Ledger state={state} />]} />
            <Cockpit pad={pad}>
              <ResolveControls state={state} rs={rs} w={w} h={h} pad={pad} D={D} />
            </Cockpit>
          </>
        )
      }}
    </Root>
  )
}

const design = { Lobby, Plan, Resolve } satisfies HeatDesign
export default design
