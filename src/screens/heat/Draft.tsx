// Heat, Garage draft: three rounds, one upgrade each round from a market of (cars + 3). The map stays on top, the market and
// your garage sit in the sheet. Autumn Touge; the real moves go through useLive().move.
import { useState } from 'react'
import type { HeatDesignProps } from '../heatDesigns/types'
import type { HeatCard } from '../../types/heat'
import { cardDef } from '../../utils/heat/heatCards'
import { DRAFT_ROUNDS, draftPick, mustAct } from '../../utils/heat/heatLogic'
import { paceNotes } from '../../utils/heat/heatView'
import { useLive } from './live'
import { BRASS_LIT, FD, FL, FN, chipOf, eyebrowOf, short, useT } from './u/theme'
import { Btn, CarIcon, HeatCardFace, colorOf, upgradeLines } from './u/kit'
import { Floating, MapLayer, Note, SheetShell, Stage, StandingsRow, TOP_ROW } from './u/sheet'
import { ell } from './u/parts'
import { RaceChip } from './u/Modes'
import { heatCue } from './sound'

export function DraftBody({ state, me, w, h, st, sb }: HeatDesignProps & { w: number; h: number; st: number; sb: number }) {
  const t = useT()
  const live = useLive()
  const d = state.draft
  const [sel, setSel] = useState<number | null>(null)
  if (!d) return null
  const pad = w < 400 ? 10 : 14
  const pickerId = mustAct(state)[0]
  const myTurn = pickerId === me
  const picker = state.players[pickerId]
  const mine = state.players[me]
  const inner = w - pad * 2
  const cols = Math.min(5, Math.max(3, d.market.length))
  const cw = Math.max(44, Math.min(76, Math.floor((inner - 20 - (cols - 1) * 6) / cols)))
  const chosen = sel !== null && d.market[sel] ? d.market[sel] : null
  const def = chosen ? cardDef(chosen) : null
  const lines = def ? upgradeLines(def) : []
  const mapTop = st + 8 + TOP_ROW + 6 + (h < 720 ? 12 : 28)
  const sheetH = Math.min(h - mapTop - (h < 720 ? 110 : 150), sb + 150 + Math.ceil(d.market.length / cols) * (Math.round(cw * 1.42) + 8) + 12 + (lines.length ? 30 + lines.length * 15 : 36) + 52)
  const mapH = Math.max(80, h - sheetH - mapTop - (h < 720 ? 30 : 60))
  const left = d.order.length - d.idx
  const pick = () => {
    if (!myTurn || !chosen) return
    heatCue('draftTake')
    void live?.move((s) => draftPick(s, me, chosen))
    setSel(null)
  }
  const mark = (c: HeatCard) => c
  return (
    <>
      <MapLayer state={state} me={me} w={w} top={mapTop} h={mapH} nextCorner={paceNotes(state, me)?.corner.index} />
      <StandingsRow state={state} me={me} pad={pad} st={st} />
      <div style={{ position: 'absolute', left: pad, top: st + 8 + TOP_ROW + 6, display: 'flex', gap: 6 }}>
        <span style={{ ...chipOf(t), gap: 5, padding: '4px 10px', fontFamily: FL, fontWeight: 800, fontSize: 13, letterSpacing: 0.6, whiteSpace: 'nowrap' }}><span style={{ fontFamily: FN, color: t.accentLit }}>Draft</span>round {d.round}/{DRAFT_ROUNDS}</span>
        <RaceChip state={state} compact={w < 400} />
      </div>
      <Floating sheetH={sheetH} pad={pad}>
        <Note>
          <CarIcon color={colorOf(picker?.seatIndex ?? 0)} size={28} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ ...eyebrowOf(t, 8.5), color: t.tag }}>{myTurn ? 'Your pick' : 'Picking now'}</div>
            <div style={{ ...ell, fontFamily: FD, fontWeight: 800, fontSize: 15, lineHeight: 1.15, textTransform: 'uppercase' }}>{myTurn ? 'Choose an upgrade' : picker?.name ?? ''}</div>
          </div>
          <div style={{ fontFamily: FL, fontWeight: 700, fontSize: 12, color: t.inkSoft, textAlign: 'right' }}>{left} to pick</div>
        </Note>
      </Floating>
      <SheetShell h={sheetH} pad={pad}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 2, gap: 8 }}>
          <span style={{ ...eyebrowOf(t, 12), color: BRASS_LIT }}>Market · {d.market.length} left</span>
          <span style={{ display: 'flex', gap: 3, alignItems: 'center' }}>
            {d.order.map((id, i) => <span key={id} style={{ opacity: i < d.idx ? 0.35 : 1, outline: i === d.idx ? `2px solid ${BRASS_LIT}` : 'none', borderRadius: 6, padding: 1, display: 'flex' }}><CarIcon color={colorOf(state.players[id].seatIndex)} size={15} /></span>)}
          </span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', alignContent: 'flex-start', padding: `${Math.round(cw * 0.45) + 4}px 10px 8px`, margin: '4px 0', flex: '1 1 auto', minHeight: 0, overflowY: 'auto', background: t.tray, borderRadius: 12, boxShadow: 'inset 0 3px 7px rgba(0,0,0,.6)' }}>
          {d.market.map((c, i) => <HeatCardFace key={`${c}${i}`} kind={mark(c)} w={cw} still selected={sel === i} onClick={() => { heatCue(sel === i ? 'cardDown' : 'cardUp'); setSel(sel === i ? null : i) }} />)}
        </div>
        <div style={{ minHeight: 30, maxHeight: 76, overflowY: 'auto', flex: 'none', fontSize: 11.5, fontWeight: 700, lineHeight: 1.3, color: t.soft }}>
          {def ? <><b style={{ fontFamily: FD, textTransform: 'uppercase', color: BRASS_LIT }}>{def.type} #{def.no}</b>{lines.map((l, i) => <div key={i}>{l}</div>)}</> : 'Tap a card to read it.'}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '6px 0 2px' }}>
          <span style={{ ...eyebrowOf(t, 9), color: BRASS_LIT, flex: 'none' }}>Your garage</span>
          <div style={{ display: 'flex', gap: 4 }}>{mine.upgrades.map((c, i) => <HeatCardFace key={i} kind={c} w={30} still />)}{mine.upgrades.length === 0 && <span style={{ fontSize: 11.5, color: t.soft }}>empty</span>}</div>
        </div>
        <Btn big tone={myTurn ? 'sun' : 'slate'} disabled={!myTurn || !chosen} onClick={pick} style={{ width: '100%', margin: `6px 0 ${sb + 14}px`, flex: 'none' }}>
          {myTurn ? (chosen ? `Take ${def?.type ?? 'it'}` : 'Choose a card') : `${short(picker?.name ?? '', 10)} is choosing`}
        </Btn>
      </SheetShell>
    </>
  )
}

export const Draft = (p: HeatDesignProps) => <Stage track={p.state.settings.track}>{(s) => <DraftBody {...p} {...s} />}</Stage>
