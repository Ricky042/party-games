// The Draft: everyone picks from the pack in front of them at once, then the packs pass. Tap a card to read it; PICK
// takes it. On a take-two pick choose two, then PICK. Picking into a full Reserve asks what to throw away (any Reserve
// card, or the card just picked). After picking, the pack waits, dimmed, until the round turns.
import { useState } from 'react'
import { crCard } from '../../data/crucible'
import type { CrPlayer, CrState } from '../../types/crucible'
import { CR_PACK, orderVp, picksDue, tossDue } from '../../utils/crucible/crucibleLogic'
import { reserveCap, seated } from '../../utils/crucible/ops'
import { viewH, viewW } from '../../design/simulate'
import { CR, F, ageNumeral, safeBottom } from './crLook'
import { CardFace } from './CardFace'
import { CardSheet, TopBar, useSecondsLeft } from './Chrome'
import { Board, Seats } from './Table'
import { Btn, Label, Sheet, useHeight } from './ui'

export interface DraftProps {
  st: CrState
  me: CrPlayer
  onPick: (pick: string[], toss: string[]) => void
  onMenu: () => void
  /** the lab opens a sheet straight away */
  openToss?: boolean
}

export function Draft({ st, me, onPick, onMenu, openToss }: DraftProps) {
  const pack = st.packs[me.id] ?? []
  const due = picksDue(st, me.id)
  const picked = me.pick.length > 0
  const [chosen, setChosen] = useState<string[]>(() => (openToss && due ? pack.slice(0, due) : []))
  const [read, setRead] = useState<string | null>(null)
  const [tossFor, setTossFor] = useState<string[] | null>(() => (openToss && due && tossDue(me, due) > 0 ? pack.slice(0, due) : null))
  const [reserveOpen, setReserveOpen] = useState(false)
  const secs = useSecondsLeft(st.pickEndsAt)
  const W = viewW(), H = viewH()
  // the pack fills the area it has: the column count (3 or 4; 4 or 5 on a wide screen) that gives the widest card while
  // every row still shows, narrower cards on a short phone, taller ones on a tall phone
  const [areaRef, areaH] = useHeight<HTMLDivElement>()
  const layout = (c: number) => {
    const rows = Math.max(1, Math.ceil(pack.length / c))
    const fitH = areaH ? (areaH - 6 - 12 - 8 - (rows - 1) * 8) / rows : 0
    const byW = Math.floor(Math.min(150, (Math.min(W, 560) - 24 - (c - 1) * 8) / c))
    return { c, fitH, w: fitH ? Math.max(68, Math.min(byW, Math.floor(fitH / 1.38))) : byW }
  }
  const best = (W >= 520 ? [4, 5] : [3, 4]).map(layout).reduce((a, b) => (b.w > a.w ? b : a))
  const cols = best.c, fitH = best.fitH, cardW = best.w
  const cardH = fitH ? Math.min(Math.round(cardW * 1.75), Math.max(Math.round(cardW * 1.38), Math.floor(fitH))) : undefined
  const waitingOn = seated(st).filter(p => !p.pick.length && (st.packs[p.id]?.length ?? 0) > 0)
  const cap = reserveCap(me)

  function confirm(pick: string[]) {
    if (pick.length !== due) return
    if (tossDue(me, pick.length) > 0) { setTossFor(pick); return }
    setChosen([]); onPick(pick, [])
  }
  function tap(id: string) { setRead(id) }

  const dir = st.age === 2 ? 'right' : 'left'
  const passArrow = (
    <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden style={{ transform: dir === 'right' ? 'scaleX(-1)' : undefined }}>
      <path d="M15 6H2M6 1.5L1.5 6 6 10.5" fill="none" stroke={CR.dim} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )

  return (
    <>
      <TopBar onMenu={onMenu} title={<>Age {ageNumeral(st.age)} · <span style={{ color: CR.accent }}>the Draft</span></>}
        sub={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>Pick {Math.min(CR_PACK, st.draftRound + 1)} of {CR_PACK} · packs pass {dir} {passArrow}</span>}
        right={st.pickEndsAt > 0 ? (
          <div aria-label={`${secs} seconds to pick`} style={{ flex: 'none', minWidth: 52, height: 40, borderRadius: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 10px',
            background: secs <= 10 ? 'rgba(255,138,138,.16)' : 'rgba(208,219,255,.08)', boxShadow: `inset 0 0 0 1px ${secs <= 10 ? 'rgba(255,138,138,.5)' : CR.edge}`,
            fontFamily: F.num, fontWeight: 800, fontSize: 18, color: secs <= 10 ? CR.danger : CR.ink }}>{secs}s</div>
        ) : undefined} />
      <div style={{ flex: 'none', paddingBottom: 4 }}><Seats st={st} me={me.id} mode="draft" /></div>
      <Board st={st} me={me} privateOrders={false} canAct={false} startOpen={H >= 800} onOrder={id => setRead(id)} />
      {!picked && due === 2 && (
        <div role="status" style={{ flex: 'none', margin: '2px 12px 4px', padding: '8px 12px', borderRadius: 12, background: 'linear-gradient(90deg, rgba(201,130,78,.3), rgba(220,184,120,.12))', boxShadow: `inset 0 0 0 1px ${CR.copper}`, fontSize: 13.5, lineHeight: 1.3 }}>
          <b style={{ color: CR.brass }}>Take two.</b> You're furthest behind, so this pick you take two cards ({chosen.length} of 2 chosen).
        </div>
      )}
      {picked && (
        <div role="status" style={{ flex: 'none', margin: '2px 12px 4px', padding: '8px 12px', borderRadius: 12, background: 'rgba(26,30,54,.8)', boxShadow: `inset 0 0 0 1px ${CR.edge}`, fontSize: 13.5, lineHeight: 1.35 }}>
          You took <b style={{ color: CR.brass }}>{me.pick.map(id => crCard(id).name).join(' and ')}</b>
          {me.toss.length > 0 && <> and threw away <b>{me.toss.map(id => crCard(id).name).join(', ')}</b></>}.
        </div>
      )}
      <div ref={areaRef} className="cr-scroll" style={{ position: 'relative', flex: 1, minHeight: 0, padding: '6px 12px 12px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, ${cardW}px)`, justifyContent: 'center', gap: 8, paddingTop: 6 }}>
          {pack.map(id => (
            <CardFace key={id} id={id} width={cardW} height={cardH} selected={chosen.includes(id) || me.pick.includes(id)} dim={picked && !me.pick.includes(id)}
              onPress={() => tap(id)} label={`${crCard(id).name}: read it`} />
          ))}
        </div>
        {pack.length === 0 && <div style={{ padding: 30, textAlign: 'center', color: CR.dim }}>Your pack is empty.</div>}
      </div>
      <div style={{ position: 'relative', flex: 'none', display: 'flex', gap: 8, alignItems: 'center', padding: `8px 12px calc(${safeBottom} + 10px)` }}>
        <Btn onPress={() => setReserveOpen(true)} style={{ flex: 'none', padding: '0 12px' }} label={`Your Reserve: ${me.reserve.length} of ${cap}`}>
          <span style={{ fontSize: 12, fontWeight: 600, color: CR.dim }}>Reserve</span>
          <span style={{ fontFamily: F.num, fontWeight: 800, fontSize: 17, color: me.reserve.length >= cap ? CR.danger : CR.brass }}>{me.reserve.length}/{cap}</span>
        </Btn>
        {picked || due === 0
          ? <div style={{ flex: 1, textAlign: 'center', fontSize: 14, color: CR.dim, lineHeight: 1.3 }}>{waitingOn.length ? `Waiting for ${waitingOn.map(p => p.name).join(', ')}` : 'The packs pass…'}</div>
          : <Btn lit disabled={chosen.length !== due} style={{ flex: 1, minHeight: 50, fontSize: 16, letterSpacing: '.08em' }} onPress={() => confirm(chosen)}>
              {due === 2 ? (chosen.length === 2 ? 'PICK BOTH' : `CHOOSE ${2 - chosen.length} MORE`) : chosen.length ? `PICK ${crCard(chosen[0]).name.toUpperCase()}` : 'TAP A CARD'}
            </Btn>}
      </div>

      {read && (() => {
        const inPack = pack.includes(read) && !picked && due > 0
        const on = chosen.includes(read)
        const actions = !inPack ? undefined : due === 1
          ? <Btn lit style={{ flex: 1, letterSpacing: '.06em' }} onPress={() => { setRead(null); confirm([read]) }}>PICK {crCard(read).name.toUpperCase()}</Btn>
          : <Btn lit={!on} style={{ flex: 1 }} disabled={!on && chosen.length >= 2} onPress={() => { setChosen(c => (on ? c.filter(x => x !== read) : [...c, read])); setRead(null) }}>
              {on ? 'Put it back' : chosen.length >= 2 ? 'Two chosen' : 'Choose it'}
            </Btn>
        const note = inPack && tossDue(me, due) > 0 ? `Your Reserve is full (${me.reserve.length} of ${cap}): picking means throwing a card away.` : undefined
        return <CardSheet id={read} vpNow={st.board.some(b => b.id === read) ? orderVp(st, read) : undefined} note={note} actions={actions} onClose={() => setRead(null)} />
      })()}

      {reserveOpen && (
        <Sheet title={`Your Reserve · ${me.reserve.length} of ${cap}`} sub="Recipes wait here to be recruited, Apparatus to be built, private orders to be delivered." onClose={() => setReserveOpen(false)}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            {me.reserve.map(id => <CardFace key={id} id={id} width={Math.min(108, cardW)} />)}
            {me.reserve.length === 0 && <div style={{ padding: 20, color: CR.dim }}>Nothing yet.</div>}
          </div>
        </Sheet>
      )}

      {tossFor && <TossSheet me={me} pick={tossFor} onCancel={() => setTossFor(null)} onToss={toss => { onPick(tossFor, toss); setTossFor(null); setChosen([]) }} cardW={Math.min(104, cardW)} />}
    </>
  )
}

/** The Reserve is full: choose what goes (any Reserve card, or the card being picked: a hate pick). */
function TossSheet({ me, pick, onToss, onCancel, cardW }: { me: CrPlayer; pick: string[]; onToss: (toss: string[]) => void; onCancel: () => void; cardW: number }) {
  const n = tossDue(me, pick.length)
  const [toss, setToss] = useState<string[]>([])
  const flip = (id: string) => setToss(t => (t.includes(id) ? t.filter(x => x !== id) : t.length >= n ? [...t.slice(1), id] : [...t, id]))
  const all = [...pick, ...me.reserve]
  return (
    <Sheet title="Your Reserve is full" sub={`Throw ${n === 1 ? 'one card' : `${n} cards`} away to make room. It can be the card you're picking.`} onClose={onCancel}
      foot={<><Btn onPress={onCancel} style={{ flex: 'none' }}>Back</Btn><Btn lit disabled={toss.length !== n} style={{ flex: 1 }} onPress={() => onToss(toss)}>Throw away{toss.length ? ` ${toss.map(id => crCard(id).name).join(', ')}` : ''}</Btn></>}>
      <Label>Picking</Label>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8, margin: '6px 0 12px' }}>
        {pick.map(id => <TossCard key={id} id={id} on={toss.includes(id)} onPress={() => flip(id)} w={cardW} />)}
      </div>
      <Label>In your Reserve</Label>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8, margin: '6px 0 8px' }}>
        {all.slice(pick.length).map(id => <TossCard key={id} id={id} on={toss.includes(id)} onPress={() => flip(id)} w={cardW} />)}
      </div>
    </Sheet>
  )
}

function TossCard({ id, on, onPress, w }: { id: string; on: boolean; onPress: () => void; w: number }) {
  return (
    <div style={{ position: 'relative' }}>
      <CardFace id={id} width={w} selected={on} onPress={onPress} label={`${crCard(id).name}: ${on ? 'keep it' : 'throw it away'}`} />
      {on && <span style={{ position: 'absolute', left: 0, right: 0, top: '42%', textAlign: 'center', pointerEvents: 'none' }}>
        <span style={{ padding: '3px 8px', borderRadius: 8, background: 'rgba(120,20,30,.9)', color: '#ffe0e0', fontSize: 11, fontWeight: 800, letterSpacing: '.1em' }}>THROW</span>
      </span>}
    </div>
  )
}
