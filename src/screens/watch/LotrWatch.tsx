// Duel for Middle-earth, from the side of the table (docs/rooms.md, "Watching: real boards"): the game's own table
// (the sky with its braziers and the road, both bars, the chapter's layout with its face-down backs, the front cards
// with their prices) and its views (the map, everything played, the Landmarks), drawn from the public view's board. A
// watcher follows whoever is to move (their bar is the near one, prices are theirs) and can look from the other side;
// "Follow turn" goes back. Face-down cards stay backs, as at a real table. Nothing here writes anything.
import { useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Card, TokenPower } from '../../types/lotr'
import type { LotrWatch as LotrWatchTable } from '../../utils/spectate/boards/lotr'
import { lotrStateOf } from '../../utils/spectate/boards/lotr'
import { CARDS, LANDMARKS, RACES, REGIONS, REGION_NAMES } from '../../data/lotrCards'
import { cardPrice, isAvailable, isPresent, raceSymbols, revealsIfTaken } from '../../utils/lotrLogic'
import { Bowl, DangerStrip, FrontCardV2, MenuDots, PlayerBar, Road, Sky, Structure, Tabs, barInfo, findDanger, tableGeom } from '../../components/lotr/TableV2'
import type { Lit, Tab } from '../../components/lotr/TableV2'
import { CardFace, Count, EMB, MUT, chainMark, flameCol, sideLit } from '../../components/lotr/Card'
import { Mark, RACE_MARK, REGION_MARK, SKILL_MARK } from '../../components/lotr/Parts'
import { Icon } from '../../components/lotr/icons'
import { useFrame } from '../../components/lotr/frame'
import { Head, Panel, ReadSheet, Rows } from '../../components/lotr/Sheet'
import { LandmarksView, MapTab, PlayedTab, TokenReadV2 } from '../../components/lotr/ViewsV2'
import { RoadRead } from '../../components/lotr/RoadV3'
import { LandmarkScene } from '../../components/lotr/art'
import { CHAIN_NAME, cardEffect, cardKind, cardTitle, landmarkSentences } from '../../components/lotr/view'
import { watchLabel } from '../../components/WatchChip'
import { useFollow } from './follow'

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`

export function LotrWatch({ w, watchers, onLeave, onTable }: { w: LotrWatchTable; code: string; watchers: number; onLeave: () => void; onTable: () => void }) {
  const F = useFrame()
  const { shown, following, onPick, follow } = useFollow(w.turn, w.order)
  const [tab, setTab] = useState<Tab>('table')
  const [read, setRead] = useState<{ c: Card; i: number | null } | null>(null)
  const [landmark, setLandmark] = useState<string | null>(null)
  const [token, setToken] = useState<{ t: TokenPower; owner: string } | null>(null)
  const [menu, setMenu] = useState(false)
  const [views, setViews] = useState(false)
  const [road, setRoad] = useState(false)
  const dangerSeen = useRef<string | null>(null)

  const st = useMemo(() => lotrStateOf(w), [w])
  const other = w.order.find(k => k !== shown) ?? ''
  const me = st.players[shown], them = st.players[other]
  if (!me || !them || !me.side || !them.side) return null
  const meSide = me.side, themSide = them.side
  const turnName = w.seats[w.turn]?.name ?? ''

  // the sky: braziers, counts, the road
  const races = (pid: string) => new Set(raceSymbols(st.players[pid]).races)
  const eagle = (pid: string) => (raceSymbols(st.players[pid]).eagle ? 1 : 0)
  const myR = races(shown), thR = races(other)
  const raceLit = (r: (typeof RACES)[number]): Lit => (myR.has(r) ? sideLit(meSide) : thR.has(r) ? sideLit(themSide) : '')
  const regLit = (r: (typeof REGIONS)[number]): Lit => (isPresent(st, shown, r) ? sideLit(meSide) : isPresent(st, other, r) ? sideLit(themSide) : '')
  const fellowship = meSide === 'fellowship' ? shown : other
  const sauron = meSide === 'fellowship' ? other : shown
  const fQuest = st.players[fellowship]?.quest ?? 0
  const gap = 14 - (st.players[sauron]?.quest ?? 0)
  const danger = findDanger(st, shown, other)
  if (!danger) dangerSeen.current = null

  const front = st.layout.map((s, i) => ({ s, i })).filter(({ s, i }) => isAvailable(st, i) && s.faceUp)
    .sort((a, b) => a.s.x - b.s.x || a.s.row - b.s.row).map(({ i }) => i)
  const g = tableGeom(F, Math.max(1, front.length), !!danger)
  const x0 = F.c ? 92 : F.big ? 118 : 104
  const stp = Math.min(46, (F.W - x0 - 30) / 6.6)
  const myTurn = shown === w.turn

  const pill = (label: string, go: () => void) => (
    <button type="button" className="chip" onClick={go}
      style={{ flex: 'none', height: 32, padding: '0 12px', font: "700 13px/1 'Work Sans'", whiteSpace: 'nowrap', boxShadow: '0 0 0 1px rgba(243,238,228,.28)', cursor: 'pointer' }}>{label}</button>
  )
  const swap = following ? pill(`See ${them.name.split(/\s+/)[0] || 'them'}`, () => onPick(other)) : pill('Follow turn', follow)
  const say = following ? (w.seats[w.turn]?.away ? `${turnName} is away` : `${turnName} is choosing`) : `Looking from ${me.name}’s side`

  const table = (
    <>
      <Sky F={F} h={g.sky} chapter={st.chapter} />
      <div className="abs" style={{ left: 0, top: g.sky, width: F.W, height: F.H - g.sky, background: '#1A1A1E' }} />

      {/* the far side: tap it (or See) to look from there */}
      <PlayerBar F={F} y={g.ob} h={g.obH} ts={F.c ? 28 : 32} side={themSide} name={them.name} on={!myTurn} info={barInfo(st, other)} coinKey={other}
        away={w.seats[other].away} right={<>{swap}<MenuDots onClick={() => setMenu(true)} /></>} />
      <button type="button" aria-label={`Look from ${them.name}’s side`} onClick={() => onPick(other)} className="abs"
        style={{ left: 0, top: g.ob, width: Math.max(80, F.W - 200), height: g.obH, zIndex: 5, background: 'none', border: 0, cursor: 'pointer' }} />

      <div className="abs" style={{ left: 16, top: g.b1 + 12 }} role="group" aria-label={`Races: ${me.name} ${myR.size + eagle(shown)}, ${them.name} ${thR.size + eagle(other)}, of 6`}>
        <Count a={myR.size + eagle(shown)} b={thR.size + eagle(other)} icon={<Icon name="people" />} s={F.c ? 18 : 21} ca={flameCol(meSide)} cb={flameCol(themSide)} />
      </div>
      {RACES.map((r, i) => (
        <Bowl key={r} id={r} x={x0 + i * stp} y={g.b1} mark={RACE_MARK[r]} lit={raceLit(r)} shared={myR.has(r) && thR.has(r) ? flameCol(themSide) : undefined}
          extra={danger?.races?.includes(r) ? (danger.who === 'them' ? 'want' : 'mywant') : undefined} />
      ))}
      <div className="abs" style={{ left: 16, top: g.b2 + 12 }} role="group" aria-label={`Regions: ${me.name} ${REGIONS.filter(r => isPresent(st, shown, r)).length}, ${them.name} ${REGIONS.filter(r => isPresent(st, other, r)).length}, of 7`}>
        <Count a={REGIONS.filter(r => isPresent(st, shown, r)).length} b={REGIONS.filter(r => isPresent(st, other, r)).length} icon={<Mark name="parts/banner" size={(F.c ? 18 : 21) + 1} />} s={F.c ? 18 : 21} ca={flameCol(meSide)} cb={flameCol(themSide)} />
      </div>
      {REGIONS.map((r, i) => (
        <Bowl key={r} id={r} x={x0 - 10 + i * stp} y={g.b2} mark={REGION_MARK[r]} lit={regLit(r)} shared={isPresent(st, shown, r) && isPresent(st, other, r) ? flameCol(themSide) : undefined}
          extra={danger?.region === r ? (danger.who === 'them' ? 'want' : 'mywant') : undefined} />
      ))}

      <Road F={F} y0={g.road} fr={Math.max(0, Math.min(14, fQuest))} gap={gap} danger={gap <= 1} onTap={() => setRoad(true)} />

      {/* the layout: face-down cards stay backs; any face-up one can be read */}
      <Structure F={F} g={g} st={st} onPick={i => setRead({ c: CARDS[st.layout[i].cardId], i })} />

      {danger && <DangerStrip F={F} g={g} d={danger} seen={dangerSeen} />}

      {front.map((i, k) => {
        const c = CARDS[st.layout[i].cardId]
        const price = cardPrice(st, shown, c)
        return (
          <FrontCardV2 key={`${st.chapter}-${i}`} F={F} g={g} k={k} c={c} slot={i} mine={myTurn}
            price={price.total} short={price.total > me.coins} chainFree={!!price.chained} flips={revealsIfTaken(st, i)}
            label={`${cardTitle(c)}, ${price.total === 0 ? 'free' : `${price.total} coins`} for ${me.name}`} onClick={() => setRead({ c, i })} />
        )
      })}

      {/* the near side: the seat being followed */}
      <PlayerBar F={F} y={g.bar} h={g.barH} ts={F.c ? 30 : 34} side={meSide} name={me.name} on={myTurn} bottom info={barInfo(st, shown)} coinKey={shown}
        away={w.seats[shown].away}
        right={F.c ? (
          <button aria-label="Views" onClick={() => setViews(true)} style={{ position: 'relative', width: 44, height: 44, borderRadius: 8, border: '1.5px solid rgba(243,238,228,.38)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: 4 }}>
            <Icon name="views" />{w.landmarks.length > 0 && <em className="vb">{w.landmarks.length}</em>}
          </button>
        ) : undefined} />
    </>
  )

  // a card, as a watcher reads it: what it does, what it costs the side being followed, what taking it turns over
  let reading: ReactNode = null
  if (read) {
    const c = read.c
    const price = cardPrice(st, shown, c)
    const parts = [c.coins ? plural(c.coins, 'coin') : '', ...(c.skills ?? []).length ? [`${c.skills!.length} skill${c.skills!.length === 1 ? '' : 's'}`] : []].filter(Boolean)
    const cost = price.chained ? `${me.name} holds the ${CHAIN_NAME[c.chainFrom ?? ''] ?? 'chain'}: it costs them nothing.`
      : `${parts.length ? `Costs ${parts.join(' and ')}.` : 'No cost.'} For ${me.name}: ${price.total ? plural(price.total, 'coin') : 'free'}.`
    const open = read.i != null && isAvailable(st, read.i)
    const turns = read.i != null && open ? revealsIfTaken(st, read.i) : 0
    const rows: [ReactNode, ReactNode][] = [
      [<span className={`t-${c.colour}`} style={{ width: 16, height: 22, borderRadius: 2, background: 'var(--tc)', border: '1px solid #08090F', display: 'inline-block' }} />, cardEffect(c, meSide === 'fellowship')],
      [<Mark name={c.skills?.[0] ? SKILL_MARK[c.skills[0]] : 'parts/coin'} size={18} />, cost],
    ]
    if (!F.c && c.chainTo) rows.push([<Mark name={chainMark(c.chainTo)} size={18} />, <>Gives the <b>{CHAIN_NAME[c.chainTo]}</b>. A later card showing it costs nothing.</>])
    if (read.i != null) rows.push([<i className="bk" style={{ width: 12, height: 16, color: '#F3EEE4' }} />, open
      ? (turns ? <>Taking it turns over <b>{plural(turns, 'face-down card')}</b>.</> : 'It can be taken now.')
      : 'Still covered: it can’t be taken yet.'])
    reading = (
      <ReadSheet F={F} onClose={() => setRead(null)}
        head={<Head F={F} title={cardTitle(c)} sub={F.c ? null : cardKind(c)} onClose={() => setRead(null)} />}
        body={<Rows rows={rows} enter />}
        above={(y0, avail) => {
          const cw = Math.min(F.W - 80, Math.round(avail / 1.45)), chh = Math.round(cw * 1.45)
          return <div className="abs" style={{ left: (F.W - cw) / 2, top: y0 + (avail - chh) / 2, width: cw, height: chh, animation: 'lotr-rise 260ms cubic-bezier(.2,.8,.2,1) both' }}>
            <CardFace c={c} x={0} y={0} w={cw} h={chh} wh="fit" />
          </div>
        }} />
    )
  }

  // a Landmark: what it does, what it costs the side being followed, who built it
  let lmRead: ReactNode = null
  if (landmark && LANDMARKS[landmark]) {
    const lm = LANDMARKS[landmark]
    const s = landmarkSentences(st, shown, landmark)
    const by = w.order.find(k => w.seats[k].landmarks.includes(landmark))
    const rows: [ReactNode, ReactNode][] = [
      [<Mark name="parts/fortress" size={18} />, s.places],
      [<Mark name={SKILL_MARK[lm.skills[0]]} size={18} />, by ? `Built by ${w.seats[by].name}.` : <>Costs its six skills, plus 1 coin for each fortress its builder already has. <b>For {me.name}: {s.total ? plural(s.total, 'coin') : 'free'}.</b></>],
    ]
    lmRead = (
      <ReadSheet F={F} onClose={() => setLandmark(null)}
        head={<Head F={F} title={lm.name} sub={F.c ? null : `A Landmark · ${REGION_NAMES[lm.region]}`} onClose={() => setLandmark(null)} />}
        body={<Rows rows={rows} />}
        above={(y0, avail) => {
          const band = F.c ? 34 : 40, cost = F.c ? 40 : 48, ah = avail - band - cost - 6
          return (
            <div className="tile" style={{ left: 16, top: y0, width: F.W - 32, height: avail, animation: 'lotr-rise 260ms cubic-bezier(.2,.8,.2,1) both' }}>
              <div className="tw" style={{ bottom: 'auto', height: ah }}><LandmarkScene id={landmark} /></div>
              <div style={{ position: 'absolute', left: 0, right: 0, top: ah + 3, height: band, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, font: `400 ${F.c ? 20 : 24}px/1 'Libre Caslon Display',serif` }}>
                <Mark name={REGION_MARK[lm.region]} size={F.c ? 16 : 20} />{lm.name}
              </div>
              <div style={{ position: 'absolute', left: 10, right: 10, top: ah + 3 + band, height: cost, borderTop: '1px solid rgba(30,28,26,.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                {lm.skills.map((k, i) => <Mark key={i} name={SKILL_MARK[k]} size={F.c ? 18 : 22} />)}
              </div>
            </div>
          )
        }} />
    )
  }

  const opt = (icon: ReactNode, label: ReactNode, go: () => void, danger?: boolean) => (
    <button className="opt" onClick={go} style={danger ? { borderColor: EMB } : undefined}>
      <span style={{ width: 28, display: 'flex', justifyContent: 'center' }}>{icon}</span><div style={danger ? { color: EMB } : undefined}>{label}</div>
    </button>
  )

  return (
    <div className="lotr" style={{ height: 'var(--pg-app-h)' }}>
      <div className="v2">
        <div className="abs" style={{ inset: 0 }}>
          {tab === 'table' && table}
          {tab === 'map' && <MapTab key={shown} F={F} st={st} me={shown} who={me.name} onClose={() => setTab('table')} onLandmark={setLandmark} />}
          {tab === 'landmarks' && <LandmarksView F={F} st={st} me={shown} who={me.name} onClose={() => setTab('table')} onRead={setLandmark} />}
          {tab === 'played' && <PlayedTab F={F} st={st} me={shown} who={me.name} onClose={() => setTab('table')} onCard={c => setRead({ c, i: null })}
            onToken={(t, owner) => setToken({ t, owner })} onLandmark={setLandmark} />}
        </div>
        <Tabs F={F} on={tab} badge={w.landmarks.length} onTab={setTab} />
        <span className="pg-sr" role="status">{say}</span>

        {reading}
        {lmRead}
        {token && <TokenReadV2 F={F} t={token.t} owner={token.owner} onClose={() => setToken(null)} />}
        {road && <RoadRead F={F} fr={Math.max(0, Math.min(14, fQuest))} gap={gap} onClose={() => setRoad(false)} />}

        {/* at 375 × 667 the tabs fold into one button and this short list */}
        {views && (
          <Panel F={F} top={F.H - F.sb - 12 - 250} onDim={() => setViews(false)}>
            <div style={{ position: 'absolute', left: 16, right: 16, top: 22 }}>
              <Head F={F} title="Views" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
                {opt(<Icon name="map" />, 'The map', () => { setViews(false); setTab('map') })}
                {opt(<Icon name="played" />, 'Everything played', () => { setViews(false); setTab('played') })}
                {opt(<Icon name="lm" />, `Landmarks · ${w.landmarks.length} to build`, () => { setViews(false); setTab('landmarks') })}
              </div>
            </div>
          </Panel>
        )}

        {menu && (
          <Panel F={F} top={F.H - F.sb - 12 - (F.c ? 350 : 376)} onDim={() => setMenu(false)}>
            <div style={{ position: 'absolute', left: 16, right: 16, top: 24 }}>
              <Head F={F} title="Watching" sub={`${watchLabel({ watchers: Math.max(1, watchers), off: false })} · ${say}`} />
              <p style={{ font: "500 14px/20px 'Work Sans'", color: MUT, margin: '10px 0 0' }}>
                You follow whoever is to move; See looks from the other side. {plural(w.discard, 'card')} in the discard.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
                {opt(<Icon name="table" />, 'Back to the game', () => setMenu(false))}
                {opt(<Icon name="played" />, 'Scores and what happened', () => { setMenu(false); onTable() })}
                <span style={{ height: 6 }} />
                {opt(<Icon name="x" size={18} color={EMB} />, 'Stop watching', onLeave, true)}
              </div>
            </div>
          </Panel>
        )}
      </div>
    </div>
  )
}
