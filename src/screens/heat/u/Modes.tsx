// The Modes strip and sheet in Heat's lobby: which Advanced modules are on, and (for the host) the switches. Only modules
// that are fully built are listed (utils/heat/heatRace.ts readyModules), so the live site never shows a dead toggle.
import type { ReactNode } from 'react'
import type { HeatModules, HeatState } from '../../../types/heat'
import { readyModules } from '../../../utils/heat/heatRace'
import { setModules } from '../../../utils/heat/heatLogic'
import { BRASS_LIT, CREAM, FD, FL, chipOf, eyebrowOf, useT } from './theme'
import { Btn, safeBottom, safeTop } from './kit'
import { SheetShell } from './sheet'
import { HEAT_ROAD } from '../../../data/heat/road'
import { HEAT_WEATHER } from '../../../data/heat/weather'
import { HEAT_TRACKS } from '../../../data/heat/tracks'
import { heatCue } from '../sound'

type Mv = (fn: (s: HeatState) => HeatState | null) => void

/** Whether there is anything to switch on (the strip and the sheet are hidden until there is). */
export const anyModeReady = () => Object.values(readyModules()).some(Boolean)

/** Short names of what is on, for the chips. Empty is the base game. */
export function modeChips(m: HeatModules): string[] {
  const out: string[] = []
  if (m.garage !== 'off') out.push(m.garage === 'quick' ? 'Garage · quick' : 'Garage · draft')
  if (m.legends) out.push(m.pro ? `Legends · pro ${m.pro}` : 'Legends')
  if (m.weather) out.push('Weather')
  if (m.road) out.push('Road')
  if (m.tournament) out.push('Tournament')
  if (m.champ !== 'off') out.push(m.champ === 'custom' ? 'Championship' : `Championship ${m.champ}`)
  return out
}

/** What this race's weather and road tokens do, one line each (the Menu's mode list). */
export function raceNotes(st: HeatState): string[] {
  const r = st.race
  if (!r) return []
  const out: string[] = []
  if (r.weather >= 0) out.push(`Weather: ${HEAT_WEATHER[r.weather].name}. ${HEAT_WEATHER[r.weather].text}`)
  const corners = HEAT_TRACKS[st.settings.track].corners
  r.road.forEach((k, i) => { const tk = HEAT_ROAD[k]; if (tk) out.push(`${corners[i].name}: ${tk.name}. ${tk.text}`) })
  if (r.wsec >= 0) out.push(`The weather's sector effect applies after ${corners[r.wsec].name}.`)
  return out
}

/** A small chip naming this race's weather, for the top-left rows of the race screens (nothing without weather). */
export function RaceChip({ state, compact }: { state: HeatState; compact?: boolean }) {
  const t = useT()
  const w = state.race && state.race.weather >= 0 ? HEAT_WEATHER[state.race.weather] : null
  if (!w) return null
  return <span style={{ ...chipOf(t), gap: 4, padding: '4px 9px', fontFamily: FL, fontWeight: 800, fontSize: 13, letterSpacing: 0.6, whiteSpace: 'nowrap', color: BRASS_LIT }}>{compact ? w.name.split(' ')[0] : w.name}</span>
}

/** The strip under the grid header: what is on (or "Base game"), and a tap to open the sheet. */
export function ModesStrip({ m, small, onOpen }: { m: HeatModules; small: boolean; onOpen: () => void }) {
  const t = useT()
  const chips = modeChips(m)
  return (
    <button onClick={onOpen} data-sfx="sheetIn" aria-label="Modes" style={{ position: 'relative', width: '100%', border: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5, padding: small ? '3px 8px' : '5px 10px', marginBottom: small ? 5 : 8, borderRadius: 99, background: 'rgba(0,0,0,.28)', boxShadow: 'inset 0 0 0 1px rgba(232,190,100,.35)', color: CREAM, textAlign: 'left', overflow: 'hidden' }}>
      <span style={{ ...eyebrowOf(t, small ? 10 : 11), color: BRASS_LIT, flex: 'none' }}>Modes</span>
      <span style={{ display: 'flex', gap: 4, flex: 1, minWidth: 0, overflow: 'hidden' }}>
        {(chips.length ? chips : ['Base game']).map((c) => (
          <span key={c} style={{ fontFamily: FL, fontWeight: 800, fontSize: small ? 12 : 13, letterSpacing: 0.8, textTransform: 'uppercase', whiteSpace: 'nowrap', padding: '0 7px', borderRadius: 99, background: chips.length ? `linear-gradient(${BRASS_LIT}, #D4A94E)` : 'rgba(255,255,255,.1)', color: chips.length ? t.lacq : t.soft }}>{c}</span>
        ))}
      </span>
      <span style={{ fontFamily: FL, fontWeight: 800, fontSize: 18, lineHeight: 1, color: BRASS_LIT, flex: 'none' }}>›</span>
    </button>
  )
}

function Seg<T extends string | number | boolean>({ value, options, onPick, disabled }: { value: T; options: { v: T; label: string }[]; onPick: (v: T) => void; disabled: boolean }) {
  const t = useT()
  return (
    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
      {options.map((o) => {
        const on = o.v === value
        return <button key={String(o.v)} disabled={disabled} data-sfx="chip" onClick={() => onPick(o.v)} style={{ ...eyebrowOf(t, 11), border: 0, cursor: disabled ? 'default' : 'pointer', padding: '6px 12px', borderRadius: 99, color: on ? t.lacq : t.eyebrow, background: on ? `linear-gradient(${BRASS_LIT}, #D4A94E)` : 'rgba(255,255,255,.07)', boxShadow: on ? '0 0 10px rgba(255,190,90,.55)' : 'inset 0 0 0 1px rgba(232,190,100,.3)', opacity: disabled && !on ? 0.5 : 1 }}>{o.label}</button>
      })}
    </div>
  )
}

function Row({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  const t = useT()
  return (
    <div style={{ padding: '9px 12px 10px', borderRadius: 14, background: 'rgba(255,255,255,.06)', boxShadow: 'inset 0 0 0 1px rgba(232,190,100,.25)', display: 'flex', flexDirection: 'column', gap: 7 }}>
      <div>
        <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 14, letterSpacing: 1, textTransform: 'uppercase', color: CREAM }}>{title}</div>
        <div style={{ fontFamily: FL, fontWeight: 600, fontSize: 13, color: t.soft, lineHeight: 1.2 }}>{sub}</div>
      </div>
      {children}
    </div>
  )
}

/** The sheet: one row per ready module. Guests read it; the host switches. */
export function ModesSheet({ st, mv, canEdit, w, h, onClose }: { st: HeatState; mv: Mv; canEdit: boolean; w: number; h: number; onClose: () => void }) {
  const t = useT()
  const m = st.settings.modules
  const ready = readyModules()
  const set = (p: Partial<HeatModules>) => mv((s) => setModules(s, p))
  const off = !canEdit
  const onOff = [{ v: false, label: 'Off' }, { v: true, label: 'On' }]
  const garageOpts = [{ v: 'off' as const, label: 'Off' }, ...(ready.garageQuick ? [{ v: 'quick' as const, label: 'Quick start' }] : []), ...(ready.garageDraft ? [{ v: 'draft' as const, label: 'Draft' }] : [])]
  const pad = w < 400 ? 12 : 16
  // sized to its rows (they scroll if the phone is short) and never up over the room code at the top of the lobby
  const rows = [m.garage !== 'off' || ready.garageQuick || ready.garageDraft, ready.legends, ready.weather, ready.road, ready.tournament, ready.champ].filter(Boolean).length
  const sheetH = Math.min(h - 40, 560, 150 + rows * 86 + (m.garage !== 'off' ? 44 : 0))
  const maxH = `calc(100% - ${safeTop} - 112px)`
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 40 }}>
      <div className="au-scrim" onClick={() => { heatCue('sheetOut'); onClose() }} style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(4,8,24,.55), rgba(4,8,24,.82))' }} />
      <div className="au-menuup" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: sheetH, maxHeight: maxH }}>
        <SheetShell h={sheetH} max={maxH} pad={pad}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 6 }}>
            <div style={{ ...eyebrowOf(t, 15), color: BRASS_LIT }}>Modes</div>
            <span style={{ ...chipOf(t), padding: '3px 12px', fontFamily: FL, fontWeight: 800, fontSize: 13, letterSpacing: 1.5, color: BRASS_LIT }}>{canEdit ? 'Advanced rules' : 'The host chooses'}</span>
          </div>
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 7, paddingBottom: 12 }}>
            {(ready.garageQuick || ready.garageDraft) && (
              <Row title="Garage" sub="Upgrade cards take the place of the 0, the 5 and the extra Heat">
                <Seg value={m.garage} options={garageOpts} onPick={(v) => set({ garage: v })} disabled={off} />
                {m.garage !== 'off' && <Seg value={m.pool} options={[{ v: 'regular' as const, label: 'Regular' }, { v: 'advanced' as const, label: 'Advanced' }, { v: 'all' as const, label: 'All' }]} onPick={(v) => set({ pool: v })} disabled={off} />}
              </Row>
            )}
            {ready.legends && (
              <Row title="Legends" sub="Cars that hold no cards fill the grid and drive by the Legends deck">
                <Seg value={m.legends} options={onOff} onPick={(v) => set({ legends: v })} disabled={off} />
                {m.legends && <Seg value={m.pro} options={[{ v: 0 as const, label: 'Standard' }, { v: 1 as const, label: 'Pro +1' }, { v: 2 as const, label: 'Pro +2' }]} onPick={(v) => set({ pro: v })} disabled={off} />}
              </Row>
            )}
            {ready.weather && <Row title="Weather" sub="One weather token for the whole race"><Seg value={m.weather} options={onOff} onPick={(v) => set({ weather: v })} disabled={off} /></Row>}
            {ready.road && <Row title="Road conditions" sub="A token on every corner (token counts are a guess)"><Seg value={m.road} options={onOff} onPick={(v) => set({ road: v })} disabled={off} /></Row>}
            {ready.tournament && <Row title="Tournament" sub="Gears are set as the cards are revealed"><Seg value={m.tournament} options={onOff} onPick={(v) => set({ tournament: v })} disabled={off} /></Row>}
            {ready.champ && (
              <Row title="Championship" sub="A season of races with upgrades, sponsors and points">
                <Seg value={m.champ} options={[{ v: 'off' as const, label: 'Off' }, { v: 'custom' as const, label: 'Custom' }, { v: '1961' as const, label: '1961' }, { v: '1962' as const, label: '1962' }, { v: '1963' as const, label: '1963' }]} onPick={(v) => set({ champ: v })} disabled={off} />
              </Row>
            )}
          </div>
          <Btn big sfx="sheetOut" onClick={onClose} style={{ width: '100%', marginBottom: `calc(${safeBottom} + 10px)`, flex: 'none' }}>Done</Btn>
        </SheetShell>
      </div>
    </div>
  )
}
