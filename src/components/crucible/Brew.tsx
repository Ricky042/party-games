// The Brew: one alchemist at a time. Your workbench from the top: the seats, the order board (what you could deliver
// glows; your private orders in your own tray), your five Apparatus slots, your four vials, and your hand. On your turn:
// tap a card to raise it (its choices as chips, else the game fills them in) and PLAY it; tap an Apparatus; the
// Workshop sheet recruits and builds from your Reserve; Bank turns 3 essence into 1; an order delivers from its card;
// End turn asks what your Crucible keeps when there is more than it holds. Off turn you watch, and browse your cards.
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { crCard, crText, ESSES } from '../../data/crucible'
import type { CrApparatus, CrCommission, Ess } from '../../data/crucible'
import type { CrPlayer, CrState, EssMap } from '../../types/crucible'
import type { CrMove } from '../../utils/crucible/crucibleLogic'
import { autoKeep, orderVp } from '../../utils/crucible/crucibleLogic'
import type { CrChoice } from '../../utils/crucible/ops'
import {
  CR_BANK, CR_SLOTS, autoAny, canDeliver, canPay, condHolds, eased, essTotal, keepCap, reserveCap, spoilTargets, vpOf, wardOf,
} from '../../utils/crucible/ops'
import { viewH, viewW } from '../../design/simulate'
import { CR, ESS_LOOK, F, ageNumeral, safeBottom } from './crLook'
import { CardFace, KindMark } from './CardFace'
import { CardSheet, TopBar } from './Chrome'
import { Board, Seats } from './Table'
import { asksAnything, asksOf, fxOf } from './choices'
import { Btn, Chip, Drop, EssChips, Label, Pips, Sheet, Vial, useHeight } from './ui'

export type BrewSheet = 'workshop' | 'bank' | 'keep' | 'deliver'

export interface BrewProps {
  st: CrState
  me: CrPlayer
  onMove: (m: CrMove) => void
  onMenu: () => void
  /** the lab opens a sheet straight away */
  openSheet?: BrewSheet
}

type Focus = { kind: 'play' | 'tap'; id: string }
type Read = { id: string; from: 'order' | 'hand' | 'reserve' | 'apparatus' }

const ORDER_GLOW = 'rgba(255,214,140,.85)'
const clamp = (lo: number, v: number, hi: number) => Math.max(lo, Math.min(hi, v))

export function Brew({ st, me, onMove, onMenu, openSheet }: BrewProps) {
  const t = st.turn
  const myTurn = !!t && t.pid === me.id
  const active = t ? st.players[t.pid] : null
  const [focus, setFocusRaw] = useState<Focus | null>(null)
  const [ch, setCh] = useState<CrChoice>({})
  const [read, setRead] = useState<Read | null>(null)
  const [sheet, setSheet] = useState<BrewSheet | null>(openSheet ?? null)
  const setFocus = (f: Focus | null) => { setFocusRaw(f); setCh({}) }
  const W = viewW(), H = viewH()
  const rowW = Math.min(W, 560) - 24
  // the workbench takes what is left between the board and the hand: measure it and size the slots and vials to fill it
  const [benchRef, benchH] = useHeight<HTMLDivElement>()
  const bh = benchH || H * 0.32
  // five hand cards in one row, wrapping only past five
  const perRow = Math.max(4, Math.min(5, me.hand.length))
  const handW = Math.floor(Math.min(112, (rowW - (perRow - 1) * 6) / perRow))
  const slotW = Math.floor((rowW - 4 * 6) / CR_SLOTS)
  const slotH = clamp(64, Math.round(bh * 0.3), 118)
  // the vials: what is left after the slots, the Crucible's label row and the counts
  const vialH = clamp(70, Math.round(bh - slotH - 30 - 26 - 30), 230)
  const vialW = clamp(40, Math.round(vialH * 0.4), Math.min(72, Math.floor((rowW - 3 * 16) / 4)))
  const cap = keepCap(st, me)
  const pool = me.pool
  const total = essTotal(pool)
  const vialCap = Math.max(5, ...ESSES.map(e => pool[e]))
  const move = (m: CrMove) => { setFocus(null); onMove(m) }
  const deliverable = useMemo(() => (myTurn && !t?.delivered
    ? [...st.board.map(b => b.id), ...me.reserve.filter(id => crCard(id).kind === 'commission')].filter(id => canDeliver(st, me, crCard(id) as CrCommission))
    : []), [st, me, myTurn, t])
  const lastBy = t ? [...st.log].reverse().find(l => l.by === t.pid) : null

  function endTurn() {
    if (total > cap) setSheet('keep')
    else move({ t: 'end', pid: me.id })
  }

  // ── what is shown under the board ──
  const status = myTurn
    ? <>Your turn · <b style={{ color: CR.brass }}>{(t!.taken[me.id] ?? 0) + 1}</b> of {st.settings.turnsPerAge}{t!.played.length ? ` · ${t!.played.length} played` : ''}{t!.delivered ? ' · delivered' : ''}</>
    : active ? <><b style={{ color: CR.brass }}>{active.name}</b> is brewing{lastBy ? <>: {lastBy.t}</> : '…'}</> : null

  return (
    <>
      <TopBar onMenu={onMenu} title={<>Age {ageNumeral(st.age)} · <span style={{ color: CR.accent }}>the Brew</span></>}
        sub={myTurn ? 'Your turn' : active ? `${active.name}'s turn` : undefined}
        right={<div style={{ flex: 'none', textAlign: 'right' }}>
          <div style={{ fontFamily: F.num, fontWeight: 800, fontSize: 22, lineHeight: 1, color: CR.brass }}>{vpOf(me)}</div>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.14em', color: CR.dim }}>YOUR VP</div>
        </div>} />
      <div style={{ flex: 'none', paddingBottom: 2 }}><Seats st={st} me={me.id} mode="brew" /></div>
      <Board st={st} me={me} privateOrders canAct={myTurn} startOpen={H >= 700} onOrder={id => setRead({ id, from: 'order' })} />
      <div role="status" aria-live="polite" style={{ flex: 'none', padding: '0 14px 4px', fontSize: 13, color: CR.dim, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{status}</div>

      {/* the workbench: Apparatus, vials, and the raised card over them. It fills what is left (measured), so the slots
          and vials grow on a tall phone. */}
      <div ref={benchRef} style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly', gap: 6, padding: '0 12px' }}>
        <section aria-label="Your Apparatus" style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
          {Array.from({ length: CR_SLOTS }, (_, i) => {
            const id = me.apparatus[i]
            if (!id) return <div key={i} style={{ width: slotW, height: slotH, borderRadius: 10, boxShadow: `inset 0 0 0 1px ${CR.faint}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: 'rgba(162,169,212,.45)', letterSpacing: '.12em' }}>SLOT</div>
            return <Slot key={id} id={id} w={slotW} h={slotH} st={st} me={me} myTurn={myTurn} onRead={() => setRead({ id, from: 'apparatus' })} onTap={() => setFocus({ kind: 'tap', id })} />
          })}
        </section>
        <section aria-label="Your Crucible" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          {/* the label row says whose essence this is (off turn the board still shows yours) */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <Label style={{ color: CR.brass }}>{myTurn ? 'Your Crucible' : 'Your Crucible · kept'}</Label>
            <Tag label="Keeps" value={cap} tone={CR.brass} />
            {myTurn && total > cap && <Tag label="Boils at end" value={total - cap} tone={CR.danger} />}
            {myTurn && t!.sourLeft > 0 && <Tag label="Sour" value={t!.sourLeft} tone={CR.danger} />}
            {!myTurn && me.sour > 0 && <Tag label="Sour" value={me.sour} tone={CR.danger} />}
            {myTurn && t!.ease > 0 && <Tag label="Ease" value={t!.ease} tone={CR.good} />}
            {wardOf(me) > 0 && <Tag label="Ward" value={wardOf(me)} tone={CR.accent} />}
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 16 }}>
            {ESSES.map(e => (
              <div key={e} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                <Vial e={e} n={pool[e]} cap={vialCap} width={vialW} height={vialH} showCount={false} />
                <span style={{ fontFamily: F.num, fontWeight: 800, fontSize: 20, lineHeight: 1, color: pool[e] > 0 ? ESS_LOOK[e].liquid : 'rgba(236,238,255,.35)' }}>{pool[e]}</span>
              </div>
            ))}
          </div>
        </section>
        {focus && <FocusPanel st={st} me={me} focus={focus} ch={ch} setCh={setCh} onCancel={() => setFocus(null)}
          onGo={() => move(focus.kind === 'play' ? { t: 'play', pid: me.id, inst: focus.id, ch } : { t: 'tap', pid: me.id, id: focus.id, ch })} />}
      </div>

      {/* the hand: every card in sight, five to a row, each as tall as its words */}
      <section aria-label="Your hand" style={{ flex: 'none', paddingTop: 6 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, padding: '0 14px 2px' }}>
          <Label>Hand · {me.hand.length}</Label>
          <span style={{ fontSize: 11, color: CR.dim }}>deck {me.deck.length} · discard {me.discard.length}</span>
          <span style={{ flex: 1 }} />
          {myTurn && me.hand.length > 0 && !focus && <span style={{ fontSize: 11.5, color: CR.dim }}>tap a card to play it</span>}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'center', gap: 6, padding: '8px 12px 6px' }}>
          {me.hand.map(id => (
            <CardFace key={id} id={id} width={handW} fit selected={focus?.kind === 'play' && focus.id === id}
              onPress={() => (myTurn ? setFocus(focus?.id === id ? null : { kind: 'play', id }) : setRead({ id, from: 'hand' }))}
              label={myTurn ? `${crCard(id).name}: raise it to play` : `${crCard(id).name}: read it`} />
          ))}
          {me.hand.length === 0 && <div style={{ minHeight: 60, display: 'flex', alignItems: 'center', padding: '0 8px', fontSize: 13, color: CR.dim }}>{myTurn ? 'Your hand is played out.' : 'No cards in hand.'}</div>}
        </div>
      </section>

      {/* the actions */}
      <div style={{ position: 'relative', flex: 'none', display: 'flex', gap: 6, padding: `6px 10px calc(${safeBottom} + 10px)` }}>
        {myTurn ? (
          <>
            <Btn onPress={() => setSheet('workshop')} style={{ flex: 1.2, padding: '0 6px', fontSize: 14 }} label={`Workshop: recruit and build from your Reserve (${me.reserve.length})`}>
              Workshop <span style={{ fontFamily: F.num, fontWeight: 800, color: CR.brass }}>{me.reserve.length}</span>
            </Btn>
            <Btn disabled={total < CR_BANK} onPress={() => setSheet('bank')} style={{ flex: 0.9, padding: '0 6px', fontSize: 14 }} label="Bank: 3 essence for 1">Bank</Btn>
            <Btn lit={deliverable.length > 0} disabled={!!t!.delivered} onPress={() => setSheet('deliver')} style={{ flex: 1, padding: '0 6px', fontSize: 14 }}>
              {t!.delivered ? 'Delivered' : 'Deliver'}
            </Btn>
            <Btn lit={deliverable.length === 0} onPress={endTurn} style={{ flex: 1.1, padding: '0 6px', fontSize: 14 }}>End turn</Btn>
          </>
        ) : (
          <>
            <Btn onPress={() => setSheet('workshop')} style={{ flex: 'none', padding: '0 12px', fontSize: 14 }}>Reserve <span style={{ fontFamily: F.num, fontWeight: 800, color: CR.brass }}>{me.reserve.length}</span></Btn>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, color: CR.dim, textAlign: 'center' }}>
              {active ? `${active.name} is at the bench` : ''}
            </div>
          </>
        )}
      </div>

      {sheet === 'workshop' && <WorkshopSheet st={st} me={me} myTurn={myTurn} onMove={m => { setSheet(null); move(m) }} onRead={id => setRead({ id, from: 'reserve' })} onClose={() => setSheet(null)} />}
      {sheet === 'bank' && myTurn && <BankSheet st={st} me={me} onBank={(give, get) => { setSheet(null); move({ t: 'bank', pid: me.id, give, get }) }} onClose={() => setSheet(null)} />}
      {sheet === 'keep' && myTurn && <KeepSheet st={st} me={me} onKeep={keep => { setSheet(null); move({ t: 'end', pid: me.id, keep }) }} onClose={() => setSheet(null)} />}
      {sheet === 'deliver' && (
        <Sheet title="Deliver an order" sub={t?.delivered ? 'One order a turn: you have delivered this turn.' : 'One a turn. The ones you can fill now glow.'} onClose={() => setSheet(null)}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            {[...st.board.map(b => b.id), ...me.reserve.filter(id => crCard(id).kind === 'commission')]
              .sort((a, b) => Number(deliverable.includes(b)) - Number(deliverable.includes(a)))
              .map(id => <CardFace key={id} id={id} width={Math.min(118, handW + 8)} vpNow={st.board.some(b => b.id === id) ? orderVp(st, id) : undefined}
                glow={deliverable.includes(id) ? ORDER_GLOW : undefined} dim={!deliverable.includes(id)} onPress={() => setRead({ id, from: 'order' })}
                badge={!st.board.some(b => b.id === id) ? <span style={{ position: 'absolute', left: 6, bottom: 22, fontSize: 11, fontWeight: 800, letterSpacing: '.1em', color: CR.copperDeep }}>YOURS</span> : undefined} />)}
          </div>
        </Sheet>
      )}
      {read && <ReadSheet st={st} me={me} read={read} myTurn={myTurn} onClose={() => setRead(null)}
        onMove={m => { setRead(null); setSheet(null); move(m) }}
        onRaise={f => { setRead(null); setFocus(f) }} />}
    </>
  )
}

function Tag({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 5, padding: '2px 8px', borderRadius: 8, background: 'rgba(26,30,54,.8)', boxShadow: `inset 0 0 0 1px ${CR.edge}` }}>
      <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.12em', textTransform: 'uppercase', color: CR.dim }}>{label}</span>
      <span style={{ fontFamily: F.num, fontWeight: 800, fontSize: 15, color: tone }}>{value}</span>
    </span>
  )
}

/** One built Apparatus: its name, Ward, and its tap when it has one. */
function Slot({ id, w, h, st, me, myTurn, onRead, onTap }: { id: string; w: number; h: number; st: CrState; me: CrPlayer; myTurn: boolean; onRead: () => void; onTap: () => void }) {
  const a = crCard(id) as CrApparatus
  const tapped = !!st.turn?.tapped.includes(id) && st.turn?.pid === me.id
  // the longest word must fit the slot's width ("Wardstone" in a 65 px slot)
  const longest = Math.max(...a.name.split(/\s+/).map(x => x.length))
  const nameFs = Math.max(9, Math.min(Math.round(Math.min(14, 11 + (h - 64) * 0.06)), (w - 24) / (longest * 0.55)))
  const canTap = myTurn && !!a.tap && !tapped && canPay(me.pool, a.tap.pay ?? {})
  return (
    <div style={{ position: 'relative', width: w, height: h, borderRadius: 10, overflow: 'hidden', background: 'linear-gradient(170deg, #2a3058, #1b1f3a)', boxShadow: `inset 0 0 0 1px ${CR.brassEdge}, 0 2px 6px rgba(0,0,0,.4)`, display: 'flex', flexDirection: 'column' }}>
      <button type="button" onClick={onRead} aria-label={`${a.name}: read it`} style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'flex-start', gap: 3, padding: '5px 5px 0', textAlign: 'left' }}>
        <KindMark kind="apparatus" size={10} />
        <span style={{ flex: 1, minWidth: 0, fontFamily: F.disp, fontSize: nameFs, lineHeight: 1.08, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: h >= 84 ? 3 : 2, WebkitBoxOrient: 'vertical' }}>{a.name}</span>
      </button>
      {a.ward ? <span aria-label={`Ward ${a.ward}`} style={{ position: 'absolute', right: 3, bottom: 24, fontSize: 11, fontWeight: 800, color: CR.accent }}>W{a.ward}</span> : null}
      {a.tap ? (
        <button type="button" className={`cr-press${canTap ? ' cr-glow' : ''}`} disabled={!canTap} onClick={onTap}
          style={{ flex: 'none', height: 22, margin: '0 3px 3px', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, ['--g' as string]: 'rgba(201,130,78,.7)',
            background: tapped ? 'rgba(236,238,255,.04)' : canTap ? `linear-gradient(180deg, #e9a874, ${CR.copper})` : 'rgba(236,238,255,.06)', color: canTap ? '#2a1206' : CR.dim, fontSize: 11, fontWeight: 800, letterSpacing: '.06em' }}>
          {tapped ? 'TAPPED' : <>TAP{a.tap.pay ? <Pips p={a.tap.pay} size={10} gap={1} /> : null}</>}
        </button>
      ) : (
        <span style={{ flex: 'none', height: 22, margin: '0 3px 3px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, letterSpacing: '.02em', whiteSpace: 'nowrap', overflow: 'hidden', color: 'rgba(162,169,212,.8)' }}>
          {a.start ? (w >= 72 ? 'EACH TURN' : 'PER TURN') : a.after ? 'AFTER' : a.keep ? `KEEP +${a.keep}` : a.reserve ? `${w >= 72 ? 'RESERVE' : 'RES'} +${a.reserve}` : 'ALWAYS'}
        </span>
      )}
    </div>
  )
}

/** The raised card (or an Apparatus's tap): its text, its choices as chips, and the button. */
function FocusPanel({ st, me, focus, ch, setCh, onCancel, onGo }: {
  st: CrState; me: CrPlayer; focus: Focus; ch: CrChoice; setCh: (c: CrChoice) => void; onCancel: () => void; onGo: () => void
}) {
  const c = crCard(focus.id)
  const asks = asksOf(fxOf(focus.id, focus.kind === 'tap'))
  const pay = focus.kind === 'tap' ? (c as CrApparatus).tap?.pay : undefined
  const affordable = !pay || canPay(me.pool, pay)
  const foes = spoilTargets(st, me.id)
  const has = ESSES.filter(e => me.pool[e] > 0)
  const row = (label: string, body: ReactNode, key: string) => (
    <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <span style={{ flex: 'none', width: 62, fontSize: 11, fontWeight: 800, letterSpacing: '.1em', textTransform: 'uppercase', color: CR.dim }}>{label}</span>
      {body}
    </div>
  )
  return (
    <div className="cr-fade-in" role="dialog" aria-label={c.name} style={{
      position: 'absolute', left: 8, right: 8, bottom: 4, zIndex: 5, maxHeight: 'calc(100% - 4px)', display: 'flex', flexDirection: 'column', gap: 8, padding: '10px 12px 10px',
      borderRadius: 16, background: `linear-gradient(180deg, ${CR.raised}, ${CR.glassSolid})`, boxShadow: `0 0 0 1px ${CR.copper}, 0 10px 30px rgba(0,0,0,.6)`,
    }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontFamily: F.disp, fontSize: 18, lineHeight: 1.1 }}>{c.name}</span>
        {pay && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: CR.dim }}>pay <Pips p={pay} size={13} /></span>}
      </div>
      <div className="cr-scroll" style={{ flex: '0 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 7 }}>
        <div style={{ fontSize: 13.5, lineHeight: 1.35, color: CR.ink, whiteSpace: 'pre-line' }}>{focus.kind === 'tap' ? (c as CrApparatus).tap ? crText(c).split('\n').find(l => l.startsWith('Once a turn')) ?? crText(c) : crText(c) : crText(c)}</div>
        {Array.from({ length: asks.any }, (_, i) => row(asks.any > 1 ? `Make ${i + 1}` : 'Make', <EssChips value={ch.any?.[i]} onPick={e => { const any = [...(ch.any ?? [])]; any[i] = any[i] === e ? (undefined as unknown as Ess) : e; setCh({ ...ch, any }) }} />, `any${i}`))}
        {asks.convert && row('From', <EssChips value={ch.from} allowed={has} onPick={e => setCh({ ...ch, from: ch.from === e ? undefined : e })} />, 'from')}
        {asks.convert && row('Into', <EssChips value={ch.to} onPick={e => setCh({ ...ch, to: ch.to === e ? undefined : e })} />, 'to')}
        {asks.spoil && row('Spoil', foes.length
          ? <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 6 }}>{foes.map(id => <Chip key={id} on={ch.target === id} onPress={() => setCh({ ...ch, target: ch.target === id ? undefined : id })}>{st.players[id].name} · {vpOf(st.players[id])} VP</Chip>)}</span>
          : <span style={{ fontSize: 12.5, color: CR.dim }}>No foe to Spoil: only one with as many VP as you or more.</span>, 'spoil')}
        {Array.from({ length: asks.lose }, (_, i) => row(asks.lose > 1 ? `Lose ${i + 1}` : 'Lose', <EssChips value={ch.lose?.[i]} allowed={has} onPick={e => { const lose = [...(ch.lose ?? [])]; lose[i] = lose[i] === e ? (undefined as unknown as Ess) : e; setCh({ ...ch, lose }) }} />, `lose${i}`))}
        {asksAnything(asks) && <span style={{ fontSize: 11.5, color: CR.dim }}>Leave a choice open and the game picks what your best order needs.</span>}
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <Btn onPress={onCancel} style={{ flex: 'none', minHeight: 42 }}>Back</Btn>
        <Btn lit disabled={!affordable} onPress={onGo} style={{ flex: 1, minHeight: 42, letterSpacing: '.06em' }}>{focus.kind === 'play' ? 'PLAY' : affordable ? 'TAP' : 'NOT ENOUGH ESSENCE'}</Btn>
      </div>
    </div>
  )
}

/** A card read in full, with what you can do with it from where it is. */
function ReadSheet({ st, me, read, myTurn, onClose, onMove, onRaise }: {
  st: CrState; me: CrPlayer; read: Read; myTurn: boolean; onClose: () => void; onMove: (m: CrMove) => void; onRaise: (f: Focus) => void
}) {
  const c = crCard(read.id)
  const t = st.turn
  let actions: ReactNode
  let note: ReactNode
  if (c.kind === 'commission') {
    const onBoard = st.board.some(b => b.id === read.id)
    const mine = me.reserve.includes(read.id)
    if (onBoard || mine) {
      const ok = myTurn && !t?.delivered && canDeliver(st, me, c)
      const need = eased(c.need, myTurn ? t!.ease : 0)
      const short = ESSES.filter(e => need[e] > me.pool[e])
      note = !myTurn ? (mine ? 'One of your private orders: deliver it on your turn.' : 'Deliver it on your turn.')
        : t!.delivered ? 'You have delivered an order this turn.'
        : c.cond && !condHolds(st, me, c.cond) ? 'Its condition isn’t met yet.'
        : short.length ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexWrap: 'wrap', justifyContent: 'center' }}>Still short: {short.map(e => <Drop key={e} e={e} size={16} n={need[e] - me.pool[e]} />)}</span>
        : undefined
      if (myTurn) actions = <Btn lit disabled={!ok} style={{ flex: 1 }} onPress={() => onMove({ t: 'deliver', pid: me.id, id: read.id })}>Deliver for {onBoard ? orderVp(st, read.id) : c.vp} VP</Btn>
    }
  } else if (read.from === 'hand' && myTurn) {
    actions = <Btn lit style={{ flex: 1 }} onPress={() => onRaise({ kind: 'play', id: read.id })}>Play it</Btn>
  } else if (read.from === 'apparatus') {
    const a = c as CrApparatus
    const tapped = !!t?.tapped.includes(read.id) && myTurn
    if (a.tap && myTurn) actions = <Btn lit disabled={tapped || !canPay(me.pool, a.tap.pay ?? {})} style={{ flex: 1 }} onPress={() => onRaise({ kind: 'tap', id: read.id })}>{tapped ? 'Tapped this turn' : 'Tap it'}</Btn>
  } else if (read.from === 'reserve' && myTurn && me.reserve.includes(read.id)) {
    const ok = canPay(me.pool, c.cost)
    if (c.kind === 'recipe') actions = <Btn lit disabled={!ok} style={{ flex: 1 }} onPress={() => onMove({ t: 'recruit', pid: me.id, id: read.id })}>Recruit it</Btn>
    note = ok ? 'Paid from your essence: the exact kinds, then the most plentiful.' : 'Not enough essence yet.'
  }
  return <CardSheet id={read.id} vpNow={st.board.some(b => b.id === read.id) ? orderVp(st, read.id) : undefined} note={note} actions={actions} onClose={onClose} />
}

/** Recruit and build from the Reserve (Build into a full workshop asks which Apparatus goes). */
function WorkshopSheet({ st, me, myTurn, onMove, onRead, onClose }: {
  st: CrState; me: CrPlayer; myTurn: boolean; onMove: (m: CrMove) => void; onRead: (id: string) => void; onClose: () => void
}) {
  const [replaceFor, setReplaceFor] = useState<string | null>(null)
  const groups: Array<[string, string[]]> = [
    ['Recipes to recruit', me.reserve.filter(id => crCard(id).kind === 'recipe')],
    ['Apparatus to build', me.reserve.filter(id => crCard(id).kind === 'apparatus')],
    ['Private orders', me.reserve.filter(id => crCard(id).kind === 'commission')],
  ]
  if (replaceFor) {
    return (
      <Sheet title={`Build ${crCard(replaceFor).name}`} sub="Your five slots are full: the one you replace is gone for good." onClose={() => setReplaceFor(null)}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {me.apparatus.map(id => (
            <Row key={id} id={id} onRead={() => onRead(id)} action={<Btn danger style={{ minHeight: 40, padding: '0 12px', fontSize: 13 }} onPress={() => onMove({ t: 'build', pid: me.id, id: replaceFor, replace: id })}>Replace</Btn>} />
          ))}
        </div>
      </Sheet>
    )
  }
  return (
    <Sheet title={`Your Reserve · ${me.reserve.length} of ${reserveCap(me)}`} sub={myTurn ? 'Recruited Recipes go to your discard pile; built Apparatus work from your next action.' : 'Recruit and build on your turn.'} onClose={onClose}>
      {groups.map(([title, ids]) => ids.length > 0 && (
        <div key={title} style={{ marginBottom: 12 }}>
          <Label>{title}</Label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginTop: 6 }}>
            {ids.map(id => {
              const c = crCard(id)
              let action: ReactNode = null
              if (c.kind === 'recipe') action = <Btn lit={myTurn && canPay(me.pool, c.cost)} disabled={!myTurn || !canPay(me.pool, c.cost)} style={{ minHeight: 40, padding: '0 12px', fontSize: 13 }} onPress={() => onMove({ t: 'recruit', pid: me.id, id })}>Recruit</Btn>
              else if (c.kind === 'apparatus') {
                const ok = myTurn && canPay(me.pool, c.cost)
                action = <Btn lit={ok} disabled={!ok} style={{ minHeight: 40, padding: '0 12px', fontSize: 13 }} onPress={() => (me.apparatus.length >= CR_SLOTS ? setReplaceFor(id) : onMove({ t: 'build', pid: me.id, id }))}>Build</Btn>
              } else {
                const ok = myTurn && !st.turn?.delivered && canDeliver(st, me, c)
                action = <Btn lit={ok} disabled={!ok} style={{ minHeight: 40, padding: '0 12px', fontSize: 13 }} onPress={() => onMove({ t: 'deliver', pid: me.id, id })}>Deliver</Btn>
              }
              return <Row key={id} id={id} onRead={() => onRead(id)} action={action} />
            })}
          </div>
        </div>
      ))}
      {me.reserve.length === 0 && <div style={{ padding: 20, textAlign: 'center', color: CR.dim }}>Your Reserve is empty. The next Draft fills it.</div>}
    </Sheet>
  )
}

function Row({ id, onRead, action }: { id: string; onRead: () => void; action: ReactNode }) {
  const c = crCard(id)
  const cost = c.kind === 'commission' ? c.need : c.cost
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 12, background: c.kind === 'commission' ? 'rgba(244,233,210,.08)' : 'rgba(26,30,54,.8)', boxShadow: `inset 0 0 0 1px ${CR.edge}` }}>
      <button type="button" onClick={onRead} aria-label={`${c.name}: read it`} style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <KindMark kind={c.kind} size={12} color={c.kind === 'recipe' ? CR.copper : c.kind === 'apparatus' ? CR.brass : '#d488a8'} />
          <span style={{ fontFamily: F.disp, fontSize: 16, lineHeight: 1.1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
          {c.kind === 'commission' && <span style={{ fontFamily: F.num, fontWeight: 800, fontSize: 14, color: '#e6a6c4' }}>{c.vp} VP</span>}
        </div>
        <div style={{ marginTop: 3, fontSize: 12, lineHeight: 1.3, color: CR.dim, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{crText(c)}</div>
      </button>
      <span style={{ flex: 'none' }}><Pips p={cost} size={15} gap={2} /></span>
      <span style={{ flex: 'none' }}>{action}</span>
    </div>
  )
}

/** A stepper for one essence. */
function Stepper({ e, n, max, onChange, canAdd = true }: { e: Ess; n: number; max: number; onChange: (n: number) => void; canAdd?: boolean }) {
  const btn = (txt: string, on: boolean, f: () => void, label: string) => (
    <button type="button" className="cr-press" disabled={!on} onClick={f} aria-label={label}
      style={{ width: 40, height: 40, borderRadius: 20, background: on ? 'rgba(208,219,255,.1)' : 'transparent', boxShadow: `inset 0 0 0 1px ${on ? CR.brassEdge : CR.faint}`, color: on ? CR.ink : 'rgba(236,238,255,.25)', fontSize: 20, lineHeight: '38px' }}>{txt}</button>
  )
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <Vial e={e} n={n} cap={Math.max(3, max)} width={40} height={66} label={`${n} ${ESS_LOOK[e].name} of ${max}`} />
      <div style={{ display: 'flex', gap: 4 }}>
        {btn('−', n > 0, () => onChange(n - 1), `One less ${ESS_LOOK[e].name}`)}
        {btn('+', n < max && canAdd, () => onChange(n + 1), `One more ${ESS_LOOK[e].name}`)}
      </div>
      <span style={{ fontSize: 12, color: CR.dim }}>{max === 0 ? 'none made' : `of ${max}`}</span>
    </div>
  )
}

function BankSheet({ st, me, onBank, onClose }: { st: CrState; me: CrPlayer; onBank: (give: EssMap, get: Ess) => void; onClose: () => void }) {
  const [give, setGive] = useState<EssMap>(() => {
    // start from the most plentiful kinds
    const g: EssMap = { ember: 0, tide: 0, bloom: 0, gold: 0 }
    const left = { ...me.pool }
    for (let i = 0; i < CR_BANK; i++) {
      const e = [...ESSES].sort((a, b) => left[b] - left[a])[0]
      if (left[e] <= 0) break
      g[e]++; left[e]--
    }
    return g
  })
  const [get, setGet] = useState<Ess>(() => autoAny(st, me))
  const n = essTotal(give)
  return (
    <Sheet title="Bank" sub="Any 3 essence become 1 of your choice." onClose={onClose}
      foot={<Btn lit disabled={n !== CR_BANK} style={{ flex: 1 }} onPress={() => onBank(give, get)}>Bank {n} for 1 {ESS_LOOK[get].name}</Btn>}>
      <Label>Give {n} of {CR_BANK}</Label>
      <div style={{ display: 'flex', justifyContent: 'space-around', margin: '8px 0 14px' }}>
        {ESSES.map(e => <Stepper key={e} e={e} n={give[e]} max={me.pool[e]} canAdd={n < CR_BANK} onChange={v => setGive({ ...give, [e]: v })} />)}
      </div>
      <Label>Get</Label>
      <div style={{ marginTop: 8 }}><EssChips value={get} onPick={setGet} /></div>
    </Sheet>
  )
}

function KeepSheet({ st, me, onKeep, onClose }: { st: CrState; me: CrPlayer; onKeep: (keep: EssMap) => void; onClose: () => void }) {
  const cap = keepCap(st, me)
  const [keep, setKeep] = useState<EssMap>(() => autoKeep(st, me.id))
  const n = essTotal(keep)
  const lost = essTotal(me.pool) - n
  return (
    <Sheet title="What does your Crucible keep?" sub={`It holds ${cap} between turns; the rest boils away. Filled in with what your next order needs.`} onClose={onClose}
      foot={<><Btn onPress={onClose} style={{ flex: 'none' }}>Back</Btn><Btn lit style={{ flex: 1 }} onPress={() => onKeep(keep)}>End turn · keep {n}{lost > 0 ? `, boil ${lost}` : ''}</Btn></>}>
      <div style={{ display: 'flex', justifyContent: 'space-around', margin: '8px 0 6px' }}>
        {ESSES.map(e => <Stepper key={e} e={e} n={keep[e]} max={me.pool[e]} canAdd={n < cap} onChange={v => setKeep({ ...keep, [e]: v })} />)}
      </div>
      <div style={{ textAlign: 'center', fontSize: 13, color: n >= cap ? CR.brass : CR.dim }}>Keeping {n} of {cap}</div>
    </Sheet>
  )
}
