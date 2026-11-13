// Duel for Middle-earth, round 2: the map tab (M1), everything played (P1), a Landmark read (R2) and an Alliance
// token read (R3), as final_A/lotr/v2/frames-other.js draws them.
import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { Card, LotrState, Region, TokenPower } from '../../types/lotr'
import { CARDS, LANDMARKS, ONCE_TOKENS, REGIONS, REGION_NAMES, TOKENS, adjacent } from '../../data/lotrCards'
import { isPresent, landmarkPrice, opponentOf, unitsIn } from '../../utils/lotrLogic'
import { CardFace, Count, EMB, INK, LandmarkTile, MUT, Seal, Tok, chainMark, mapCol } from './Card'
import { Coin, Mark, RACE_MARK, REGION_MARK, SKILL_MARK } from './Parts'
import { LandmarkScene } from './art'
import { MapV2, boardOf } from './MapV2'
import { Head, Panel, ReadSheet, Rows, footY } from './Sheet'
import { an } from './motion'
import { Icon } from './icons'
import { barInfo } from './TableV2'
import { RACE_NAME, landmarkSentences } from './view'
import { TokenFormula } from './Reads'
import type { Frame } from './frame'

/** The header of a full-screen view (M1, P1): close (back at 375 × 667), the title, something on the right. */
export function ViewHead({ F, title, onClose, right }: { F: Frame; title: string; onClose: () => void; right?: ReactNode }) {
  return (
    <>
      <button className="abs" aria-label="Back to the table" onClick={onClose} style={{ left: 6, top: F.st + 2, width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', color: INK }}>
        <Icon name={F.c ? 'back' : 'x'} size={20} />
      </button>
      <span className="abs disp" style={{ left: 56, top: F.st + (F.c ? 10 : 12), fontSize: F.c ? 24 : 28, lineHeight: 1 }}>{title}</span>
      {right && <div className="abs" style={{ left: F.W - 108, top: F.st + (F.c ? 10 : 14), width: 92, display: 'flex', justifyContent: 'flex-end' }}>{right}</div>}
    </>
  )
}

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`

// ── M1, the map ──────────────────────────────────────────────────────────────────────────────────────────────
export function MapTab({ F, st, me, onClose, onLandmark, beat, who }: {
  F: Frame; st: LotrState; me: string; onClose: () => void; onLandmark: (id: string) => void
  /** a watcher's screen: `me` is the side shown at the foot, called by this name instead of "you" */
  who?: string
  /** a map beat playing in place, in the map's box */
  beat?: (g: { x: number; y: number; w: number; h: number }) => ReactNode
}) {
  const them = opponentOf(st, me)
  const [sel, setSel] = useState<Region>(() => REGIONS.find(r => isPresent(st, me, r)) ?? 'lindon')
  const top = F.st + (F.c ? 48 : 56)
  const pan = F.c ? 124 : F.big ? 172 : 166
  const mb = (F.c ? F.H - F.sb : F.H - F.sb - 46) - pan
  const tw = F.c ? 132 : F.big ? 172 : 150, th = Math.round(tw * 0.72)
  const mine = isPresent(st, me, sel), theirs = isPresent(st, them, sel)
  const lm = Object.values(LANDMARKS).find(l => l.region === sel)
  const lmShown = lm && (st.landmarksOpen.includes(lm.id) || st.seatOrder.some(p => st.players[p]?.landmarks.includes(lm.id)))
  const holding = (pid: string) => {
    const u = unitsIn(st, sel, pid), f = st.fortresses[sel].includes(pid)
    return [u ? plural(u, 'Unit') : '', f ? 'a Fortress' : ''].filter(Boolean).join(' and ')
  }
  const held = REGIONS.filter(r => isPresent(st, me, r)).length, heldThem = REGIONS.filter(r => isPresent(st, them, r)).length
  return (
    <>
      <div className="abs" style={{ left: 0, top: 0, width: F.W, height: F.H, background: '#1A1A1E' }} />
      {beat ? beat({ x: 0, y: top, w: F.W, h: mb - top }) : (
        <MapV2 x={0} y={top} w={F.W} h={mb - top} board={boardOf(st, me, them)} mySide={st.players[me].side ?? 'fellowship'} sel={[sel]}
          onRegion={setSel} />
      )}
      <ViewHead F={F} title="Middle-earth" onClose={onClose} right={<Count a={held} b={heldThem} icon={<Mark name="parts/banner" size={19} />} s={18} ca={mapCol(st.players[me].side)} cb={mapCol(st.players[opponentOf(st, me)]?.side)} />} />
      <div className="abs" style={{ left: 0, top: mb, width: F.W, height: F.H - mb, background: '#1A1A1E', borderTop: '1px solid rgba(243,238,228,.14)' }} />
      <div className="abs" style={{ left: 16, top: mb + 14, display: 'flex', alignItems: 'center', gap: 8 }}>
        <Mark name={REGION_MARK[sel]} size={24} color={INK} /><span className="disp" style={{ fontSize: F.c ? 24 : 30, lineHeight: 1 }}>{REGION_NAMES[sel]}</span>
      </div>
      <div className="abs" style={{ left: 16, top: mb + (F.c ? 48 : 56), width: F.W - (lmShown ? tw : 0) - 44, display: 'flex', flexDirection: 'column', gap: 6, font: "500 14px/20px 'Work Sans'", color: MUT }}>
        {mine && <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: INK }}><Tok side={st.players[me].side ?? 'fellowship'} s={18} />{who ? `${who}'s` : 'Yours'}: {holding(me)}</span>}
        {theirs && <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: INK }}><Tok side={st.players[them].side ?? 'sauron'} s={18} />{st.players[them].name}'s: {holding(them)}</span>}
        {!mine && !theirs && <span style={{ color: INK }}>No one holds it yet</span>}
        <span>Next to {REGIONS.filter(r => adjacent(sel, r)).map(r => REGION_NAMES[r]).join(', ')}</span>
      </div>
      {lm && lmShown && <LandmarkTile id={lm.id} x={F.W - 16 - tw} y={mb + 14} w={tw} h={th} onClick={() => onLandmark(lm.id)} />}
    </>
  )
}

// ── P1, everything played ────────────────────────────────────────────────────────────────────────────────────
const ORDER = ['grey', 'yellow', 'blue', 'green', 'red', 'purple'] as const

function PlayedSide({ F, st, pid, me, cw, onCard, onToken, onLandmark, who }: {
  F: Frame; st: LotrState; pid: string; me: string; cw: number; who?: string
  onCard: (c: Card) => void; onToken: (t: TokenPower, owner: string) => void; onLandmark: (id: string) => void
}) {
  const p = st.players[pid]
  const info = barInfo(st, pid)
  const ch = Math.round(cw * 1.3)
  const cards = [...p.cards].sort((a, b) => ORDER.indexOf(CARDS[a].colour) - ORDER.indexOf(CARDS[b].colour))
  const tw = F.c ? 100 : 120, tht = F.c ? 62 : 74
  return (
    <div style={{ padding: '0 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Tok side={p.side ?? 'fellowship'} s={28} /><b style={{ font: "700 17px 'Work Sans'", flex: 1 }}>{p.name}{pid === me && !who ? ' · you' : ''}</b><Coin n={p.coins} size={28} />
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
        {info.skills.map(([s, n]) => <span key={s} className="chip" style={{ height: 30 }}><Mark name={SKILL_MARK[s]} size={15} />{n > 1 ? n : ''}</span>)}
        {info.choices.map((c, i) => <span key={`c${i}`} className="chip" style={{ height: 30, gap: 3 }}>{c.map(s => <Mark key={s} name={SKILL_MARK[s]} size={13} />)}</span>)}
        {info.chains.length > 0 && <span className="chip" style={{ height: 30 }}>{info.chains.map((c, i) => <Mark key={i} name={chainMark(c)} size={15} />)}</span>}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 6px', marginTop: 12 }}>
        {cards.length === 0 && <span style={{ font: "500 14px/20px 'Work Sans'", color: MUT }}>No cards played yet</span>}
        {cards.map((id, i) => (
          <span key={`${id}${i}`} style={{ position: 'relative', width: cw, height: ch }}>
            <CardFace c={CARDS[id]} x={0} y={0} w={cw} h={ch} wh={ch - 6} ph={Math.round(cw * 0.28)} bare onClick={() => onCard(CARDS[id])} label={id} />
          </span>
        ))}
      </div>
      {(p.landmarks.length > 0 || p.tokens.length > 0) && (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginTop: 12 }}>
          {p.landmarks.map(id => <span key={id} style={{ position: 'relative', width: tw, height: tht }}><LandmarkTile id={id} x={0} y={0} w={tw} h={tht} onClick={() => onLandmark(id)} /></span>)}
          {p.tokens.map(t => (
            <button key={t} onClick={() => onToken(t, p.name)} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Seal race={t === 'hobbitsEagle' ? 'eagle' : TOKENS[t].race} s={F.c ? 44 : 52} />
              <span style={{ font: "500 13px/18px 'Work Sans'", color: MUT, textAlign: 'left' }}>{RACE_NAME[TOKENS[t].race]}<br />Alliance</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function PlayedTab({ F, st, me, onClose, onCard, onToken, onLandmark, who }: {
  F: Frame; st: LotrState; me: string; onClose: () => void
  /** a watcher's screen: nobody is "you" */
  who?: string
  onCard: (c: Card) => void; onToken: (t: TokenPower, owner: string) => void; onLandmark: (id: string) => void
}) {
  const them = opponentOf(st, me)
  const cw = F.c ? 36 : F.big ? 44 : 40
  const bodyTop = F.st + (F.c ? 56 : 72)
  const bodyB = F.c ? F.H - F.sb : F.H - F.sb - 46
  return (
    <>
      <div className="abs" style={{ left: 0, top: 0, width: F.W, height: F.H, background: '#1A1A1E' }} />
      <ViewHead F={F} title="Everything played" onClose={onClose} />
      <div className="abs" style={{ left: 0, top: bodyTop, width: F.W, height: bodyB - bodyTop, overflowY: 'auto', paddingBottom: 16 }}>
        <PlayedSide F={F} st={st} pid={me} me={me} cw={cw} onCard={onCard} onToken={onToken} onLandmark={onLandmark} who={who} />
        <div style={{ margin: F.c ? '12px 16px' : '16px', height: 1, background: 'rgba(243,238,228,.14)' }} />
        <PlayedSide F={F} st={st} pid={them} me={me} cw={cw} onCard={onCard} onToken={onToken} onLandmark={onLandmark} who={who} />
      </div>
    </>
  )
}

// ── LM1, the Landmarks (v3 item 1) ───────────────────────────────────────────────────────────────────────────
/** What a Landmark gives, in marks: its fortress, then units, coins, movements, Quest steps, a grey card lost, and so on. */
export function LandmarkGives({ id, s, side }: { id: string; s: number; side: 'fellowship' | 'sauron' }) {
  const lm = LANDMARKS[id]
  const txt: CSSProperties = { display: 'flex', alignItems: 'center', font: `800 ${s - 4}px 'Work Sans'` }
  const out: ReactNode[] = [<Mark key="f" name="parts/fortress" size={s} />]
  if (lm.units) out.push(<span key="u" style={txt}><Mark name={side === 'sauron' ? 'parts/unitSauron' : 'parts/unitFellowship'} size={s} />{lm.units}</span>)
  lm.effects.forEach((e, i) => {
    if (e.kind === 'coins') out.push(<Coin key={i} n={e.n} size={s} />)
    if (e.kind === 'moves') for (let k = 0; k < e.n; k++) out.push(<Mark key={`${i}${k}`} name="parts/maneuverMove" size={s} />)
    if (e.kind === 'quest') out.push(<span key={i} style={txt}>{e.n}<Mark name="parts/ring" size={s} /></span>)
    if (e.kind === 'discardGrey') out.push(
      <span key={i} style={{ position: 'relative', display: 'flex', width: s * 0.7, height: s, borderRadius: 2, background: '#A7A398', border: '1px solid #1E1C1A', alignItems: 'center', justifyContent: 'center' }}><Icon name="x" size={Math.round(s * 0.6)} color="#1E1C1A" /></span>)
    // the two the frames don't draw: a card from the discard (Barad-dûr), an Alliance token of any Race (Grey Havens)
    if (e.kind === 'fromDiscard') out.push(<span key={i} style={{ display: 'flex', width: s * 0.7, height: s, borderRadius: 2, background: '#3A3A44', boxShadow: 'inset 0 0 0 1px #8A8A98', alignItems: 'center', justifyContent: 'center', color: INK }}><Icon name="back" size={Math.round(s * 0.55)} style={{ transform: 'rotate(90deg)' }} /></span>)
    if (e.kind === 'raceTokens') out.push(<span key={i} className="seal" style={{ width: s + 2, height: s + 2, borderWidth: 1.5 }}><Mark name="races/eagle" size={Math.round(s * 0.55)} /></span>)
  })
  return <>{out}</>
}

/** One face-up Landmark as a full landscape card: picture to the edges, its name on a scrim, what it gives, its cost. */
function LandmarkCard({ F, st, me, id, x, y, w, h, onRead, who }: { F: Frame; st: LotrState; me: string; id: string; x: number; y: number; w: number; h: number; onRead: () => void; who?: string }) {
  const lm = LANDMARKS[id]
  const p = landmarkPrice(st, me, id)
  const short = p.total > st.players[me].coins
  const strip = F.c ? 36 : 42, ms = F.c ? 15 : 18
  return (
    <button className="tile" data-lm={id} onClick={onRead} aria-label={`${lm.name}, ${REGION_NAMES[lm.region]}: ${p.total ? `${p.total} coins` : 'free'} for ${who ?? 'you'}`}
      style={{ left: x, top: y, width: w, height: h, overflow: 'visible' }}>
      <div className="tw" style={{ left: 0, right: 0, top: 0, bottom: strip, borderRadius: '3px 3px 0 0' }}>
        <LandmarkScene id={id} />
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 46, background: 'linear-gradient(rgba(8,9,15,0),rgba(8,9,15,.82))' }} />
        <div style={{ position: 'absolute', left: 10, right: 10, bottom: 8, display: 'flex', alignItems: 'center', gap: 8, color: INK }}>
          <Mark name={REGION_MARK[lm.region]} size={F.c ? 16 : 18} color={INK} />
          <span className="disp" style={{ fontSize: F.c ? 20 : 23, lineHeight: 1 }}>{lm.name}</span>
          <span style={{ marginLeft: 'auto', font: "700 11px/1 'Work Sans'", letterSpacing: '.1em', textTransform: 'uppercase', color: MUT }}>{REGION_NAMES[lm.region]}</span>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: strip, display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px', color: '#1E1C1A' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><LandmarkGives id={id} s={ms + 2} side={st.players[me].side ?? 'fellowship'} /></span>
        <i style={{ width: 1, height: strip - 14, background: '#1E1C1A', opacity: 0.3 }} />
        <span style={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>{lm.skills.map((k, i) => <Mark key={i} name={SKILL_MARK[k]} size={ms} />)}</span>
      </div>
      <div data-badge style={{ position: 'absolute', right: 12, bottom: -13, height: 26, padding: '0 6px 0 10px', borderRadius: 13, display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', zIndex: 3,
        font: "700 12px/1 'Work Sans'", ...(short ? { background: '#1A1A1E', color: MUT, boxShadow: '0 0 0 1.5px rgba(243,238,228,.38)' } : { background: '#1E1C1A', color: INK, boxShadow: '0 0 0 2px #1A1A1E' }) }}>
        For {who ?? 'you'} {p.total ? <Coin n={p.total} size={18} /> : <b style={{ paddingRight: 4 }}>Free</b>}
      </div>
    </button>
  )
}

export function LandmarksView({ F, st, me, onClose, onRead, who }: { F: Frame; st: LotrState; me: string; onClose: () => void; onRead: (id: string) => void
  /** a watcher's screen: prices are for the side shown at the foot, called by this name instead of "you" */
  who?: string }) {
  const W = F.W
  const them = opponentOf(st, me)
  const forts = REGIONS.filter(r => st.fortresses[r].includes(me)).length
  const open = st.landmarksOpen
  const y0 = F.st + (F.c ? 50 : 62)
  const built = st.seatOrder.flatMap(pid => (st.players[pid]?.landmarks ?? []).map(id => ({ pid, id })))
  // Built holds two chips a row (design drew one row); the cards above share what's left
  const bottom = F.c ? F.H - 12 : F.H - F.sb - 46 - 8, bh = F.c ? 58 : 72, rows = Math.max(1, Math.ceil(built.length / 2))
  const by = bottom - bh - (rows - 1) * (bh - 24 + 8)
  const top = y0 + (F.c ? 46 : 52), gap = F.c ? 20 : 24, ch = Math.floor((by - 14 - top - 2 * gap) / 3)
  const root = useRef<HTMLDivElement>(null)
  // M55: the three cards slide up 24 px and fade in, 70 apart (340 settle at 60); each badge pops (240 land at 360);
  // the Built chips fade in (200 at 460)
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    el.querySelectorAll('[data-lm]').forEach((c, i) => {
      an(c, [{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 340, 60 + i * 70, 'settle')
      an(c.querySelector('[data-badge]'), [{ transform: 'scale(0)' }, { transform: 'scale(1.1)', offset: 0.6 }, { transform: 'scale(1)' }], 240, 360 + i * 70, 'land')
    })
    an(el.querySelector('[data-built]'), [{ opacity: 0 }, { opacity: 1 }], 200, 460, 'linear')
  }, [])
  return (
    <div ref={root}>
      <div className="abs" style={{ left: 0, top: 0, width: W, height: F.H, background: '#1A1A1E' }} />
      <ViewHead F={F} title="Landmarks" onClose={onClose} right={<Coin n={st.players[me].coins} size={26} />} />
      <div className="abs" style={{ left: 16, top: y0, width: W - 32, font: "500 14px/20px 'Work Sans'", color: MUT, textWrap: 'pretty' } as CSSProperties}>
        {!open.length ? 'None face up until the next chapter.'
          : who ? `${open.length} to build. Each costs 1 coin more for every fortress its builder has: ${who} has ${forts}.`
          : `${open.length} to build. Each costs 1 coin more for every fortress you have: you have ${forts}.`}
      </div>
      {open.map((id, i) => <LandmarkCard key={id} F={F} st={st} me={me} id={id} x={16} y={top + i * (ch + gap)} w={W - 32} h={ch} onRead={() => onRead(id)} who={who} />)}
      <div className="abs" data-built style={{ left: 16, top: by, width: W - 32 }}>
        <div className="fl" style={{ marginBottom: 8 }}>Built</div>
        {built.length === 0 && <div style={{ font: "500 14px/20px 'Work Sans'", color: MUT }}>None yet</div>}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {built.map(({ pid, id }) => (
            <button key={id} onClick={() => onRead(id)} style={{ flex: '1 1 40%', minWidth: 0, display: 'flex', alignItems: 'center', gap: 8, height: bh - 24, padding: '0 8px 0 0', borderRadius: 8, background: '#26262E' }}>
              <span style={{ position: 'relative', width: F.c ? 40 : 48, height: '100%', flex: 'none' }}>
                <span style={{ position: 'absolute', inset: 0, borderRadius: '8px 0 0 8px', overflow: 'hidden' }}><LandmarkScene id={id} /></span>
                <span style={{ position: 'absolute', right: -8, bottom: 4, display: 'flex' }}><Tok side={st.players[pid].side ?? 'fellowship'} s={18} /></span>
              </span>
              <span style={{ minWidth: 0, paddingLeft: 6, font: "600 13px/16px 'Work Sans'", color: INK, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textAlign: 'left' }}>
                {LANDMARKS[id].name}<br /><span style={{ color: MUT, fontWeight: 500 }}>{pid === me ? who ?? 'You' : st.players[them]?.name} · {REGION_NAMES[LANDMARKS[id].region]}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/** VW1: at 375 the tab bar folds into one button that opens this short list. */
export function ViewsList({ F, st, me, onPick, onClose }: { F: Frame; st: LotrState; me: string; onPick: (t: 'map' | 'played' | 'landmarks') => void; onClose: () => void }) {
  const them = opponentOf(st, me)
  const top = F.H - (F.c ? 12 : F.sb + 12) - (F.c ? 250 : 262)
  const held = REGIONS.filter(r => isPresent(st, me, r)).length, heldThem = REGIONS.filter(r => isPresent(st, them, r)).length
  const prices = st.landmarksOpen.map(id => landmarkPrice(st, me, id).total)
  const row = (t: 'map' | 'played' | 'landmarks', icon: ReactNode, title: string, sub: string, right: ReactNode) => (
    <button key={t} data-view={t} className="opt" onClick={() => onPick(t)}>
      <span style={{ width: 28, display: 'flex', justifyContent: 'center', color: INK }}>{icon}</span>
      <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>{title}<small>{sub}</small></div>
      <span style={{ display: 'flex', gap: 4, alignItems: 'center' }}>{right}</span>
    </button>
  )
  return (
    <Panel F={F} top={top} onDim={onClose}>
      <div style={{ position: 'absolute', left: 16, right: 16, top: 22 }}>
        <Head F={F} title="Views" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
          {row('map', <Icon name="map" />, 'The map', `You hold ${held} Region${held === 1 ? '' : 's'}, ${st.players[them]?.name} ${heldThem}`,
            <Count a={held} b={heldThem} icon={<Mark name="parts/banner" size={16} />} s={15} ca={mapCol(st.players[me].side)} cb={mapCol(st.players[them]?.side)} />)}
          {row('played', <Icon name="played" />, 'Everything played', `Your ${st.players[me].cards.length} cards, ${st.players[them]?.name}'s ${st.players[them]?.cards.length ?? 0}`, null)}
          {row('landmarks', <Icon name="lm" />, 'Landmarks', st.landmarksOpen.length ? `${st.landmarksOpen.length} to build · from ${Math.min(...prices)} coin${Math.min(...prices) === 1 ? '' : 's'}` : 'None to build this chapter',
            st.landmarksOpen.map(id => <span key={id} style={{ position: 'relative', width: 34, height: 24, borderRadius: 3, overflow: 'hidden', flex: 'none', boxShadow: '0 0 0 1px #1E1C1A' }}><LandmarkScene id={id} /></span>))}
        </div>
      </div>
    </Panel>
  )
}

// ── R2, a Landmark ───────────────────────────────────────────────────────────────────────────────────────────
export function LandmarkReadV2({ F, st, me, id, canTake, onBuild, onClose }: { F: Frame; st: LotrState; me: string; id: string; canTake: boolean; onBuild: () => void; onClose: () => void }) {
  const lm = LANDMARKS[id]
  const s = landmarkSentences(st, me, id)
  const them = opponentOf(st, me)
  const region = REGION_NAMES[lm.region]
  const status = isPresent(st, me, lm.region)
    ? `${region} is already yours: the fortress keeps it, whatever happens to your units.`
    : isPresent(st, them, lm.region) ? `${st.players[them].name} holds ${region} now. Your fortress there makes it yours too.` : `No one holds ${region} yet: the fortress makes it yours.`
  const rows: [ReactNode, ReactNode][] = [
    [<Mark name="parts/fortress" size={18} />, s.places],
    [<Mark name={SKILL_MARK[lm.skills[0]]} size={18} />, <>{s.cost} <b style={s.short ? { color: EMB } : undefined}>{s.short ? `You're ${plural(s.short, 'coin')} short.` : s.total ? `For you: ${plural(s.total, 'coin')}.` : 'For you: free.'}</b></>],
  ]
  if (!F.c) rows.push([<Mark name="parts/banner" size={18} />, status])
  return (
    <ReadSheet F={F} onClose={onClose}
      head={<Head F={F} title={lm.name} sub={F.c ? null : `A Landmark · ${region}`} onClose={onClose} />}
      body={<Rows rows={rows} />}
      foot={canTake ? <>
        <button className="bt s" style={{ flex: '0 0 128px' }} aria-label="Back" onClick={onClose}><Icon name="back" /></button>
        <button className="bt p" data-build disabled={s.short > 0} onClick={onBuild}>{s.short ? `Short by ${s.short}` : s.total ? `Build · ${plural(s.total, 'coin')}` : 'Build · free'}</button>
      </> : undefined}
      above={(y0, avail) => {
        const band = F.c ? 34 : 40, cost = F.c ? 40 : 48, unitsH = F.c ? 0 : 34, h = avail, ah = h - band - cost - unitsH - 6
        const unitMark = st.players[me].side === 'sauron' ? 'parts/unitSauron' : 'parts/unitFellowship'
        return (
          <div className="tile" style={{ left: 16, top: y0, width: F.W - 32, height: h, animation: 'lotr-rise 260ms cubic-bezier(.2,.8,.2,1) both' }}>
            <div className="tw" style={{ bottom: 'auto', height: ah }}><LandmarkScene id={id} /></div>
            <div style={{ position: 'absolute', left: 0, right: 0, top: ah + 3, height: band, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, font: `400 ${F.c ? 20 : 24}px/1 'Libre Caslon Display',serif` }}>
              <Mark name={REGION_MARK[lm.region]} size={F.c ? 16 : 20} />{lm.name}
            </div>
            <div style={{ position: 'absolute', left: 10, right: 10, top: ah + 3 + band, height: cost, borderTop: '1px solid rgba(30,28,26,.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
              {lm.skills.map((k, i) => <Mark key={i} name={SKILL_MARK[k]} size={F.c ? 18 : 22} />)}
              <span style={{ marginLeft: 8, font: "700 13px 'Work Sans'", display: 'flex', alignItems: 'center', gap: 3 }}>+<Coin n={1} size={18} /> each fortress</span>
            </div>
            {unitsH > 0 && (
              <div style={{ position: 'absolute', left: 10, right: 10, top: ah + 3 + band + cost, height: unitsH, borderTop: '1px solid rgba(30,28,26,.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, font: "700 13px 'Work Sans'" }}>
                <Mark name="parts/fortress" size={18} />Fortress
                {!!lm.units && <><span style={{ width: 10 }} /><Mark name={unitMark} size={18} />×{lm.units} Units</>}
              </div>
            )}
          </div>
        )
      }} />
  )
}

// ── R3, an Alliance token ────────────────────────────────────────────────────────────────────────────────────
export function TokenReadV2({ F, t, owner, onClose }: { F: Frame; t: TokenPower; owner: string; onClose: () => void }) {
  const tok = TOKENS[t]
  const s = F.c ? 84 : 104
  const top = F.H - F.sb - 12 - 52 - (F.c ? 300 : F.big ? 350 : 340)
  const once = ONCE_TOKENS.includes(t)
  return (
    <>
      <Panel F={F} top={top} onDim={onClose}>
        <div style={{ position: 'absolute', left: 16, right: 16, top: 24, display: 'flex', flexDirection: 'column', gap: F.c ? 12 : 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <span className="seal on" style={{ width: s, height: s }}><Mark name={RACE_MARK[t === 'hobbitsEagle' ? 'eagle' : tok.race]} size={s * 0.4} /><b>{RACE_NAME[tok.race]}</b></span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="disp" style={{ fontSize: F.c ? 24 : 28, lineHeight: 1.1 }}>{RACE_NAME[tok.race]} Alliance</div>
              <div style={{ font: "500 14px/20px 'Work Sans'", color: MUT, marginTop: 4 }}>{owner}'s token · {once ? 'acted once' : 'lasts the game'}</div>
            </div>
            <button aria-label="Close" onClick={onClose} style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' }}><Icon name="x" size={20} /></button>
          </div>
          <div style={{ height: F.c ? 52 : 60, borderRadius: 10, background: '#26262E', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, color: INK }}>
            <TokenFormula t={t} />
            {t === 'hobbitsEagle' && <span style={{ font: "700 15px 'Work Sans'" }}>1 of the 6 Races</span>}
          </div>
          <div style={{ font: `500 ${F.c ? 16 : 17}px/${F.c ? 23 : 25}px 'Work Sans'`, color: INK }}>{tok.text}</div>
          <div style={{ font: "500 14px/20px 'Work Sans'", color: MUT }}>
            {t === 'hobbitsEagle' ? 'Other Alliance tokens are powers, not Race symbols.' : once ? 'Its power acted once, when it was taken. Tokens are not Race symbols.' : 'Its power lasts the game. Tokens are not Race symbols, except the Eagle.'}
          </div>
        </div>
      </Panel>
      <div className="abs" style={{ left: 16, top: footY(F), width: F.W - 32, display: 'flex', zIndex: 12 }}><button className="bt p" onClick={onClose}>Close</button></div>
    </>
  )
}

