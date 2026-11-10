import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { HeroId } from '../components/dc/types'
import { ConfirmRoomExit } from '../components/shared'
import { DcFrame, RaysLayer, Shout, mo } from '../components/dc/Frame'
import { BottomBar, PrimaryButton, SecondaryButton, WaitingButton } from '../components/dc/BottomBar'
import { HeroDisc, VpMark } from '../components/dc/marks'
import { color, font, night, onGround, radius, shadow, typeLabel } from '../components/dc/tokens'
import { DcNight } from '../components/dc/night'
import { faceOf, heroName, setWolView } from '../components/dc/view'
import { CardView, PilesView } from '../components/dc/Views'
import { LineBurst, Stamp } from '../components/dc/motion/pieces'
import { FinalCount } from '../components/dc/FinalCount'
import { ms } from '../components/dc/motion/timing'
import type { PileTab } from '../components/dc/Views'
import { useTableTalk } from '../components/dc/emotes/useTableTalk'
import { TalkLayer } from '../components/dc/emotes/TalkLayer'
import { baseId, cardOf, dcPatch, dcToLobby, fivesOf, orVpGroups, ownedCards, startDc, vpGroups, vpOf } from '../utils/dcLogic'
import { CryptMark } from '../components/dc/bnMarks'
import { isTransformed, rwWorth } from '../utils/dc/rework'
import { rwFace } from '../components/dc/view'
import { RwTheme } from '../components/dc/rework/theme'
import { RwBreakdown, RwEndView } from '../components/dc/rework/RwEnd'
import type { EndGroup, EndRow } from '../components/dc/rework/RwEnd'
import { RwReadView } from '../components/dc/rework/RwViews'
import { revisedIn, setRevisedView } from '../data/dcBnRevised'
import { rwSeatHero } from '../components/dc/emotes/rwEmotes'

type GameHook = ReturnType<typeof useGame>

const CONFETTI = ['#1c7abb', '#da4339', '#f4cd4b', '#8c3287']

/**
 * The end (HANDOFF_DC.md S8): THE END, the winner on gold rays, and a row per player (VP, Super-Villains defeated,
 * Weaknesses). Rows rise lowest first and count up, so the winner lands last; a tie names everyone tied. The host can
 * deal again with the same seats or close the room.
 */
export function DcEndScreen({ game }: { game: GameHook }) {
  const { dcGameState: gs, myPlayerId: me, dcAmHost, updateRoomPaths, leaveGame, closeRoom } = game
  // the faces read the revised base set in a Blackest Night game (data/dcBnRevised.ts)
  setRevisedView(revisedIn(gs))
  setWolView(!!gs?.wol, gs?.wlEvolve)
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  // table talk plays on here too, over the final count (final_A/dc-chat §2): received only, the strip isn't drawn
  const talk = useTableTalk({ talk: game.dcTalk, me, turn: '', chatOnScreen: false, noTip: true })
  const [shown, setShown] = useState(0)
  // Justice League Dark's final count (round 3 §5): deck VP from +700, score pile VP from +1250, the winner at +2200
  const [elapsed, setElapsed] = useState(0)
  const [countDone, setCountDone] = useState(false)
  const [reducedMotion] = useState(() => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  // each row's last place, so a re-order glides (FLIP)
  const rowEls = useRef(new Map<string, HTMLDivElement>())
  const lastTop = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    rowEls.current.forEach((el, pid) => {
      const top = el.offsetTop, was = lastTop.current.get(pid)
      if (was !== undefined && Math.abs(was - top) > 2 && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
        el.animate([{ transform: `translateY(${was - top}px)` }, { transform: 'none' }], { duration: ms(320), easing: 'cubic-bezier(.65,0,.35,1)', composite: 'add' })
      lastTop.current.set(pid, top)
    })
  })
  // a player's cards (tap their row), and a card from them read in full
  const [viewing, setViewing] = useState<string | null>(null)
  const [tab, setTab] = useState('all')
  const [reading, setReading] = useState<string | null>(null)
  const scores = gs?.scores ?? []
  const order = [...scores].sort((a, b) => a.vp - b.vp || a.superVillains - b.superVillains)
  // Count every row's VP up from 0, one row at a time, lowest first.
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced) { setShown(1); setElapsed(99999); return }
    const start = Date.now()
    const iv = setInterval(() => {
      const el = Date.now() - start
      const k = Math.min(1, el / 1500)
      setShown(k)
      setElapsed(el)
      if (el >= 3700) clearInterval(iv)
    }, 50)
    return () => clearInterval(iv)
  }, [])
  if (!gs) return null
  const winners = gs.winners ?? []
  const part = (from: number, len: number) => Math.max(0, Math.min(1, (elapsed - from) / len))
  const lit = elapsed >= 2200
  const ranked = [...scores].sort((a, b) => b.vp - a.vp || b.superVillains - a.superVillains)
  const rankOf = (pid: string) => {
    const s = ranked.find(x => x.pid === pid)!
    return ranked.findIndex(x => x.vp === s.vp && x.superVillains === s.superVillains) + 1
  }
  const jld = gs.set === 'jld'
  const tied = scores.filter(x => x.vp === (scores.find(y => y.pid === winners[0])?.vp ?? 0)).length
  const tieBreak = tied > winners.length ? (jld ? 'Tied on VP: settled by Super-Villains, then cards' : 'Tied on VP: settled by Super-Villains') : undefined
  const winnerNames = winners.map(id => (id === me ? 'YOU' : gs.players[id]?.name.toUpperCase() ?? ''))
  const winnerScore = scores.find(s => s.pid === winners[0])
  // the Rework's stack is 6, 8 or 10 by player count; its main deck runs out dealing a Pack
  const rwVillains = gs.seatOrder.length <= 2 ? 6 : gs.seatOrder.length <= 4 ? 8 : 10
  const why = gs.superVillains.length === 0 ? (jld ? ['THE LAST', 'VILLAIN', 'FELL'] : ['ALL ' + (gs.set === 'rework' ? rwVillains : 8), 'VILLAINS', 'DOWN']) : gs.set === 'rework' ? ['THE PACK', 'RAN', 'DRY'] : ['THE RACK', 'RAN', 'DRY']
  // Blackest Night's columns (frame 9): # · PLAYER · DECK · CRYPT · WEAK · VILL. · VP
  const cols = (gs.bn || gs.wol) ? '22px 1fr 40px 46px 46px 40px 46px' : '22px 1fr 44px 58px 50px'
  /** Justice League Dark: VP split into deck and score pile, and the Weaknesses' cost */
  const splitLine = (pid: string) => {
    const sc = scores.find(x => x.pid === pid)
    if (!jld || !sc) return ''
    return `Deck ${sc.vp - (sc.pileVp ?? 0)} · ⦿ Score pile ${sc.pileVp ?? 0}${sc.weaknesses ? ` · Weakness ×${sc.weaknesses} −${2 * sc.weaknesses}` : ''}`
  }

  const cardsOf = (pid: string) => (gs.players[pid] ? ownedCards(gs.players[pid]) : [])
  /** "+5s 1 of 2" for a row: how many of the player's +5 cards paid (copies, not kinds) */
  const fivesLine = (pid: string) => {
    const f = fivesOf(cardsOf(pid))
    if (!f.length) return ''
    return `+5s ${f.reduce((n, x) => n + (x.met ? x.copies : 0), 0)} of ${f.reduce((n, x) => n + x.copies, 0)}`
  }

  async function again() {
    if (!gs) return
    const next = startDc(dcToLobby(gs))
    // a new game starts with an empty CHAT
    if (next) void game.dcTalk?.clearChat().catch(() => {})
    if (next) await updateRoomPaths(dcPatch(gs, next))
  }

  // ── The Rework (design_handoff_rework 28, 29, 29b): its own end in Direct Edition ──
  if (gs.set === 'rework') {
    const seatOf = (pid: string) => Math.max(0, gs.seatOrder.indexOf(pid))
    const rows: EndRow[] = ranked.map(sc => {
      const q = gs.players[sc.pid]
      const owned = q ? ownedCards(q) : []
      const ids = owned.map(baseId)
      const doubleLife = owned.filter(c => baseId(c) === 'rwDoubleLife').reduce(n => n + rwWorth('rwDoubleLife', ids), 0)
      const twin = ranked.find(x => x.pid !== sc.pid && x.vp === sc.vp)
      const tie = twin ? `ties ${twin.pid === me ? 'You' : gs.players[twin.pid]?.name ?? ''} · ${sc.superVillains > twin.superVillains ? 'more' : sc.superVillains < twin.superVillains ? 'fewer' : 'as many'} Super-Villains` : undefined
      return { pid: sc.pid, name: q?.name ?? '', seat: seatOf(sc.pid), you: sc.pid === me, rank: rankOf(sc.pid), vp: sc.vp, win: winners.includes(sc.pid),
        cards: owned.length, faceUp: owned.filter(isTransformed).length, svVp: owned.filter(c => cardOf(c).superVillain).reduce((n, c) => n + (cardOf(c).vp ?? 0), 0),
        doubleLife, weak: owned.filter(c => cardOf(c).type === 'weakness').length, ...(tie ? { tie } : {}) }
    })
    const w0 = winners[0] ? gs.players[winners[0]] : null
    const winner = w0 ? {
      seat: seatOf(winners[0]), initial: w0.name[0]?.toUpperCase() ?? '?',
      title: winners.length > 1 ? `${winnerNames.join(' & ')} share it!` : winnerNames[0] === 'YOU' ? 'You win!' : `${w0.name} wins!`,
      line: `${winnerScore?.vp ?? 0} VP · ${winnerScore?.superVillains ?? 0} Super-Villain${winnerScore?.superVillains === 1 ? '' : 's'}${tieBreak ? ' · ' + tieBreak.toLowerCase() : ''}`,
    } : null
    const seatsRw = gs.seatOrder.filter(id => gs.players[id]).map(id => ({ id, name: gs.players[id].name, seat: seatOf(id), isYou: id === me }))
    const breakdown = viewing && gs.players[viewing] ? (() => {
      const q = gs.players[viewing]
      const groups: EndGroup[] = vpGroups(q, false, true).filter(g => g.cards.length).map(g => {
        const flipped = g.cards.filter(isTransformed).map(c => cardOf(c).name)
        const dl = g.paid.find(x => baseId(x.card) === 'rwDoubleLife')
        return { id: g.id, label: g.label, vp: g.vp, cards: g.cards.map(c => ({ key: c, card: rwFace(gs, viewing, c) })),
          ...(g.id === 'backstories' ? { note: 'always 0' } : flipped.length ? { note: `${[...new Set(flipped)].join(', ')} face up` } : {}),
          ...(dl ? { chip: `Double Life · ${dl.why.replace(/ \(max 5\)/, '').replace('transformed cards', 'flipped')} · +${dl.vp}` } : {}) }
      })
      return (
        <>
          <RwBreakdown seats={seatsRw} title={`${viewing === me ? 'Your' : q.name + '’s'} ${rows.find(r => r.pid === viewing)?.vp ?? 0} VP`} seat={seatOf(viewing)} initial={q.name[0]?.toUpperCase() ?? '?'} you={viewing === me}
            groups={groups} onCard={setReading} onClose={() => setViewing(null)} />
          {reading ? (
            <div style={{ position: 'fixed', inset: 0, zIndex: 49 }}>
              <RwReadView card={rwFace(gs, viewing, reading, false)} back={{ label: 'Cards', onPress: () => setReading(null) }} where={(viewing === me ? 'Your' : q.name + '’s') + ' cards'} />
            </div>
          ) : null}
        </>
      )
    })() : null
    return (
      <RwTheme>
        <RwEndView why={gs.superVillains.length === 0 ? 'LAST SUPER-VILLAIN DOWN' : 'THE MAIN DECK RAN OUT'} winner={winner} rows={rows} host={dcAmHost}
          onRow={pid => setViewing(pid)} onLeave={() => setConfirming(dcAmHost ? 'close' : 'leave')} onAgain={again} />
        {breakdown}
        {confirming && (
          <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
            onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
        )}
        {!countDone && !reducedMotion ? (
          <FinalCount dark={false} winners={winners} me={me} tieBreak={tieBreak} onDone={() => setCountDone(true)}
            rows={gs.seatOrder.filter(id => gs.players[id]).map(id => ({ id, name: gs.players[id].name, seat: seatOf(id), groups: vpGroups(gs.players[id], false, true) }))} />
        ) : null}
        {talk.enabled ? <TalkLayer talk={talk} players={Object.fromEntries(gs.seatOrder.map(id => [id, { name: gs.players[id]?.name ?? '', hero: rwSeatHero(seatOf(id)) }]))} seatOrder={gs.seatOrder} me={me} covered={false} /> : null}
      </RwTheme>
    )
  }

  return (
    <DcNight.Provider value={jld}>
    <DcFrame>
      {jld ? (
        <>
          {/* README 10: the night band from the top, how it ended, who won (a tie says so), the rays disc */}
          <div style={{ flex: 'none', position: 'relative', overflow: 'hidden', margin: 'calc(-5px - var(--pg-safe-top, env(safe-area-inset-top, 0px))) -12px 0',
            padding: 'calc(14px + var(--pg-safe-top, env(safe-area-inset-top, 0px))) 12px 14px', minHeight: 150, background: night.band, borderBottom: '2px solid ' + night.mystic, color: color.card }}>
            <div aria-hidden style={{ position: 'absolute', right: -40, top: 'calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) - 10px)', width: 220, height: 220, borderRadius: '50%', overflow: 'hidden' }}>
              <RaysLayer a={night.ground} b="#173b3f" />
            </div>
            <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12, letterSpacing: '.1em', color: night.mystic }}>{gs.superVillains.length === 0 ? 'THE LAST SUPER-VILLAIN FELL' : 'THE LINE-UP RAN DRY'}</div>
              <Shout key={lit ? 'won' : 'count'} size={lit ? 46 : 38} className="dc-anim dc-slam dc-ease-snap" style={mo({ '--d': lit ? '240ms' : '200ms', '--k': 1.6 })}>
                {!lit ? 'THE FINAL COUNT' : winnerNames.length > 1 ? 'A TIE' : winnerNames[0] === 'YOU' ? 'YOU WIN' : `${winnerNames[0]} WINS`}
              </Shout>
              <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 14 }}>
                {winners.length === 1 ? [heroName(gs.players[winners[0]]?.hero ?? ''), (winnerScore?.vp ?? 0) + ' VP'].filter(Boolean).join(' · ') : winnerNames.join(' & ') + ' · ' + (winnerScore?.vp ?? 0) + ' VP each'}
              </div>
            </div>
          </div>
          {/* a card per player: total, chips (deck, score pile, Weaknesses), the Super-Villains they defeated; tap for their cards */}
          <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 2 }}>
            {(elapsed >= 1950 ? ranked : gs.seatOrder.map(id => scores.find(x => x.pid === id)).filter((x): x is NonNullable<typeof x> => !!x)).map((sc, i) => {
              const q = gs.players[sc.pid]
              const villains = (q?.scorePile ?? []).filter(c => cardOf(c).superVillain).map(c => cardOf(c).name)
              const chip = (text: string, bg: string, fg: string) => <span style={{ background: bg, color: fg, borderRadius: 4, padding: '2px 6px 1px', fontFamily: font.body, fontWeight: 700, fontSize: 11.5, whiteSpace: 'nowrap' }}>{text}</span>
              const win = winners.includes(sc.pid)
              const deckVp = sc.vp - (sc.pileVp ?? 0), pileVp = sc.pileVp ?? 0
              const deckNow = Math.round(deckVp * part(700, 500)), pileNow = Math.round(pileVp * part(1250 + 80 * i, 450))
              return (
                <div key={sc.pid} ref={el => { if (el) rowEls.current.set(sc.pid, el); else rowEls.current.delete(sc.pid) }} role="button" aria-label={'See ' + (q?.name ?? '') + '’s cards'} onClick={() => { setViewing(sc.pid); setTab('all') }}
                  className="dc-anim dc-rise dc-ease-out" style={{ position: 'relative', isolation: 'isolate', overflow: 'hidden', flex: 'none', minHeight: 84, display: 'flex', flexDirection: 'column', gap: 6, padding: '9px 11px', cursor: 'pointer',
                    background: color.card, color: color.ink, border: '2px solid ' + color.ink, borderRadius: 8, boxShadow: win && lit ? '0 0 0 3px ' + color.gold + ', 3px 3px 0 3px #000' : '3px 3px 0 #000',
                    opacity: lit && !win ? 0.6 : 1, transition: 'opacity .2s, box-shadow .2s', ...mo({ '--d': '260ms', '--t': `${400 + 60 * i}ms` }) }}>
                  {win && lit ? <>
                    <div aria-hidden className="dc-anim dc-fade-in" style={{ position: 'absolute', inset: 0, zIndex: -1, opacity: 0.35, ...mo({ '--d': '300ms', '--t': '0ms' }) }}><RaysLayer a={color.gold} b="#f7d96e" /></div>
                    <LineBurst at={{ x: 230, y: 16 }} n={12} r0={26} r1={80} />
                    <Stamp text="WINNER!" at={{ x: 230, y: 16 }} size={22} rb={-8} />
                  </> : null}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <HeroDisc hero={(q?.hero || undefined) as HeroId | undefined} size={30} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontFamily: font.display, fontSize: 20, lineHeight: 1, letterSpacing: '.03em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {rankOf(sc.pid)}. {(q?.name ?? '').toUpperCase()}{sc.pid === me ? ' · YOU' : ''}
                      </div>
                      <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{heroName(q?.hero ?? '')}</div>
                    </div>
                    <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 3, fontFamily: font.display, fontSize: 34, lineHeight: 1 }}><VpMark size={18} />{deckNow + pileNow}</div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {chip('Deck ' + deckNow, color.mutedOnInk, color.ink)}
                    {elapsed >= 1250 + 80 * i ? <span className="dc-anim dc-slam dc-ease-snap" style={{ display: 'inline-flex', ...mo({ '--d': '220ms', '--t': '0ms', '--k': 1.8 }) }}>{chip('⦿ Score pile ' + pileNow, night.mysticDeep, color.white)}</span> : chip('⦿ Score pile ' + 0, night.mysticDeep, color.white)}
                    {sc.weaknesses ? chip('Weakness ×' + sc.weaknesses + ' · −' + 2 * sc.weaknesses, color.muted, color.card) : null}
                  </div>
                  <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, lineHeight: 1.2, color: color.muted }}>
                    {villains.length ? 'Super-Villains: ' + villains.join(', ') : 'No Super-Villains'}
                  </div>
                </div>
              )
            })}
          </div>
        </>
      ) : (
        <>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 58 }}>
        <Shout size={66} className="dc-anim dc-slam dc-ease-snap" style={mo({ '--d': '240ms', '--k': 1.6 })}>THE END</Shout>
        <div style={{ color: color.ink, background: color.white, border: '2px solid ' + color.ink, boxShadow: shadow.tile, padding: '3px 8px', textAlign: 'center', fontFamily: font.display, fontSize: 14, lineHeight: 1 }}>
          {why.map(w => <div key={w}>{w}</div>)}
        </div>
      </div>

      <div className="dc-anim dc-slam dc-ease-snap" style={{ flex: 'none', position: 'relative', overflow: 'hidden', minHeight: 92, border: '2.5px solid ' + color.ink, borderRadius: radius.cover,
        boxShadow: '4px 4px 0 ' + color.ink, display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', ...mo({ '--d': '240ms', '--t': '1500ms', '--k': 1.5, '--ra': '-4deg' }) }}>
        {jld ? <RaysLayer a={night.ground} b="#173b3f" /> : <RaysLayer a={color.gold} b="#f7d96e" />}
        <div style={{ position: 'relative' }}><HeroDisc hero={(gs.players[winners[0]]?.hero || undefined) as HeroId | undefined} size={64} /></div>
        <div style={{ position: 'relative', minWidth: 0 }}>
          <div style={{ fontFamily: font.display, fontSize: winnerNames.length > 1 ? 30 : 40, lineHeight: 0.95, letterSpacing: '.03em' }}>
            {winnerNames.length > 1 ? `${winnerNames.join(' & ')} SHARE IT!` : winnerNames[0] === 'YOU' ? 'YOU WIN!' : `${winnerNames[0]} WINS!`}
          </div>
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 14 }}>
            {winners.length === 1 && gs.players[winners[0]]?.hero ? heroName(gs.players[winners[0]]?.hero ?? '') + ' · ' : ''}{winnerScore?.vp ?? 0} VP
            {(gs.bn || gs.wol) && winners.length === 1 ? ` · ${(gs.players[winners[0]]?.crypt ?? []).length} in the Crypt` : ''}
          </div>
        </div>
      </div>

      {/* Blackest Night (frame 9): the Crypt counts beside the deck; VP = deck + Crypt, then Weaknesses */}
      <div style={{ flex: 'none', display: 'grid', gridTemplateColumns: cols, gap: 4, padding: '0 8px', fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.08em', color: onGround.muted }}>
        {(gs.bn || gs.wol)
          ? <><div>#</div><div>PLAYER</div><div>DECK</div><div style={{ display: 'flex', alignItems: 'center', gap: 2 }}><CryptMark size={11} />CRYPT</div><div>WEAK</div><div>VILL.</div><div>VP</div></>
          : <><div>#</div><div>PLAYER</div><div>VP</div><div>VILLAINS</div><div>WEAK</div></>}
      </div>
      <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {ranked.map(s => {
          const p = gs.players[s.pid]
          const i = order.findIndex(x => x.pid === s.pid)
          const k = Math.max(0, Math.min(1, shown * order.length - i))
          return (
            <div key={s.pid} role="button" aria-label={'See ' + (p?.name ?? '') + '’s cards'} onClick={() => { setViewing(s.pid); setTab('all') }}
              className="dc-anim dc-rise dc-ease-out" style={{ flex: '1 1 0', minHeight: 50, maxHeight: 64, display: 'grid', gridTemplateColumns: cols, gap: 4, cursor: 'pointer',
              alignItems: 'center', padding: '0 8px', background: winners.includes(s.pid) ? color.gold : color.card, color: color.ink, border: '2px solid ' + color.ink, borderRadius: radius.tile, boxShadow: shadow.tile,
              ...mo({ '--d': '200ms', '--t': `${300 * i}ms` }) }}>
              <div style={{ fontFamily: font.display, fontSize: 20 }}>{rankOf(s.pid)}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                <HeroDisc hero={(p?.hero || undefined) as HeroId | undefined} size={(gs.bn || gs.wol) ? 26 : 30} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontFamily: font.display, fontSize: 18, letterSpacing: '.03em', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {(gs.bn || gs.wol) && s.pid === me ? 'YOU' : (p?.name ?? '').toUpperCase()}{s.pid === me && !(gs.bn || gs.wol) ? <span style={{ marginLeft: 5, background: color.ink, color: color.card, fontFamily: font.body, fontSize: 10.5, padding: '1px 4px' }}>YOU</span> : null}
                  </div>
                  <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 11, color: color.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {jld ? splitLine(s.pid) : [heroName(p?.hero ?? ''), fivesLine(s.pid), 'tap for cards'].filter(Boolean).join(' · ')}
                  </div>
                </div>
              </div>
              {(gs.bn || gs.wol) ? (() => {
                const crypt = vpOf(p?.crypt ?? [])
                const weak = -s.weaknesses
                return <>
                  <div style={{ fontFamily: font.display, fontSize: 20 }}>{s.vp - crypt - weak}</div>
                  <div style={{ justifySelf: 'start', background: color.ink, color: color.card, fontFamily: font.display, fontSize: 17, padding: '2px 6px 0', borderRadius: 3 }}>+{crypt}</div>
                  <div style={{ fontFamily: font.display, fontSize: 20 }}>{weak ? weak : '–'}</div>
                  <div style={{ fontFamily: font.display, fontSize: 20 }}>{s.superVillains}</div>
                  <div style={{ fontFamily: font.display, fontSize: 24 }}>{Math.round(s.vp * k)}</div>
                </>
              })() : <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 2, fontFamily: font.display, fontSize: 22 }}><VpMark size={14} />{Math.round(s.vp * k)}</div>
              <div style={{ fontFamily: font.display, fontSize: 20 }}>{s.superVillains}</div>
              <div style={{ fontFamily: font.display, fontSize: 20 }}>{s.weaknesses}</div>
              </>}
            </div>
          )
        })}
      </div>
      <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 600, fontSize: 12, color: onGround.muted, lineHeight: 1.3 }}>
        {jld
          ? 'VP counts every card in each deck and score pile, Weaknesses −2 each. Ties: more Super-Villains, then more cards in the deck. Tap a player to see their cards.'
          : (gs.bn || gs.wol) ? 'Crypt cards count like the rest of your cards. Weaknesses −1 each. A destroyed Weakness went back to its stack and isn’t counted.'
          : 'VP counts every card in each deck, Weaknesses −1 each. A tie goes to whoever defeated more Super-Villains. Tap a player to see their cards.'}
      </div>

        </>
      )}
      {viewing && gs.players[viewing] ? (() => {
        // Every card the player ends with, by type (Super-Villains apart), each kind once with ×N
        const cards = cardsOf(viewing)
        const group = (list: string[]) => {
          const m = new Map<string, { key: string; card: ReturnType<typeof faceOf>; count: number }>()
          for (const c of list) { const id = baseId(c); const g = m.get(id); if (g) g.count += 1; else m.set(id, { key: c, card: faceOf(c), count: 1 }) }
          return [...m.values()].sort((a, b) => b.card.cost - a.card.cost || a.card.name.localeCompare(b.card.name))
        }
        const fives = fivesOf(cards).map(f => `${faceOf(f.id).name}${f.copies > 1 ? ' ×' + f.copies : ''}: ${f.met ? 'met' : 'not met'}, ${f.others} other ${f.id === 'greenArrow' ? 'Heroes' : 'Equipment'} (needs 4)`)
        const score = scores.find(x => x.pid === viewing)
        const kinds: [string, string, (c: string) => boolean][] = [
          ['sv', 'Super-Villains', c => !!cardOf(c).superVillain],
          ...(['hero', 'villain', 'equipment', 'superPower', 'location', 'starter', 'weakness', 'none'] as const).map(t => [t, typeLabel[t] || 'No type', (c: string) => cardOf(c).type === t && !cardOf(c).superVillain] as [string, string, (c: string) => boolean]),
        ]
        const pile = gs.players[viewing].scorePile
        const tabs: PileTab[] = [
          { id: 'all', label: 'All', cards: group(cards), note: [`${cards.length} cards · ${score?.vp ?? 0} VP.`, ...fives].join(' ') },
          ...(jld && pile.length ? [{ id: 'pile', label: 'Score pile', cards: group(pile), note: `Sealed: ${score?.pileVp ?? 0} VP of the ${score?.vp ?? 0}.` }] : []),
          ...kinds.map(([id, label, is]) => ({ id, label, cards: group(cards.filter(is)) })).filter(t => t.cards.length),
        ]
        return (
          <>
            <PilesView title={(viewing === me ? 'YOUR' : gs.players[viewing].name.toUpperCase() + '’S') + ' CARDS'} tabs={tabs} tab={tab} onTab={setTab}
              onCard={setReading} onBack={() => setViewing(null)} />
            {reading ? (
              <div style={{ position: 'fixed', inset: 0, zIndex: 48 }}>
                <CardView card={faceOf(reading, false)} where={(gs.players[viewing].name + '’s cards').toUpperCase()} power={0} onBack={() => setReading(null)} />
              </div>
            ) : null}
          </>
        )
      })() : null}

      {winners.length ? Array.from({ length: 24 }, (_, i) => (
        <div key={i} aria-hidden className="dc-anim dc-fall dc-ease-in" style={{ position: 'absolute', top: -20, left: `${(i * 37) % 100}%`, width: 8, height: 12, background: CONFETTI[i % 4],
          border: '1px solid ' + color.ink, pointerEvents: 'none', ...mo({ '--d': `${1300 + (i * 97) % 900}ms`, '--t': `${1500 + (i * 53) % 400}ms`, '--dx': `${((i * 29) % 80) - 40}px`, '--rot': `${180 + (i * 41) % 360}deg` }) }} />
      )) : null}

      <BottomBar>
        <SecondaryButton onPress={() => setConfirming(dcAmHost ? 'close' : 'leave')}>{dcAmHost ? 'Close room' : 'Leave'}</SecondaryButton>
        {dcAmHost ? <PrimaryButton onPress={again}>PLAY AGAIN</PrimaryButton> : <WaitingButton>THE HOST DEALS AGAIN</WaitingButton>}
      </BottomBar>
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
      )}
    </DcFrame>
    {!countDone && !reducedMotion ? (
      <FinalCount dark={jld} winners={winners} me={me} tieBreak={tieBreak} onDone={() => setCountDone(true)}
        rows={gs.seatOrder.filter(id => gs.players[id]).map(id => ({ id, name: gs.players[id].name, hero: gs.players[id].hero, groups: gs.set === 'origins' ? orVpGroups(gs.players[id]) : vpGroups(gs.players[id], jld) }))} />
    ) : null}
    {talk.enabled ? <TalkLayer talk={talk} players={Object.fromEntries(gs.seatOrder.map(id => [id, { name: gs.players[id]?.name ?? '', hero: gs.players[id]?.hero || undefined }]))} seatOrder={gs.seatOrder} me={me} covered={false} /> : null}
    </DcNight.Provider>
  )
}
