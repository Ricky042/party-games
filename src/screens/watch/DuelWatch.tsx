// 7 Wonders Duel, from the side of the table (docs/rooms.md, "Watching: real boards"): the game's own table (the
// structure with its face-down backs, the front line, both cities, the progress tokens) drawn from the public view's
// board. A watcher follows whoever is to move (their city is the near one) and can look at the other player's side;
// "Follow turn" goes back. The cards face down stay backs, as at a real table. Nothing here writes anything.
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Card, Wonder } from '../../types/duel'
import type { DuelWatch as DuelWatchTable } from '../../utils/spectate/boards/duel'
import { GUILD, duelStateOf } from '../../utils/spectate/boards/duel'
import { CARDS, PROGRESS, WONDERS } from '../../data/duelCards'
import { citySummary, scoreFor, shortName, slotViews } from '../../utils/duelLogic'
import { FrontRowTable } from '../../components/duel/Play'
import { CityView } from '../../components/duel/CityView'
import { TreeRead } from '../../components/duel/TreeRead'
import { WonderReadPanel } from '../../components/duel/Lift'
import { TokensPanel } from '../../components/duel/Views'
import { Btn, Panel, useSkin } from '../../components/duel/Scene'
import { LABEL_FONT } from '../../components/duel/glyphs'
import { TYPE } from '../../components/duel/skin'
import { watchLabel } from '../../components/WatchChip'
import { useFollow } from './follow'

const cardsOf = (ids: string[]) => ids.map(id => CARDS[id]).filter(Boolean) as Card[]

export function DuelWatch({ w, code, watchers, onLeave, onTable }: { w: DuelWatchTable; code: string; watchers: number; onLeave: () => void; onTable: () => void }) {
  const skin = useSkin()
  const { shown, following, onPick, follow } = useFollow(w.turn, w.order)
  const [camera, setCamera] = useState<'table' | 'you' | 'them'>('table')
  const [menu, setMenu] = useState(false)
  const [readToken, setReadToken] = useState<string | null>(null)
  const [readWonder, setReadWonder] = useState<string | null>(null)
  const [treeRead, setTreeRead] = useState<number | null>(null)

  const st = useMemo(() => duelStateOf(w), [w])
  const other = w.order.find(k => k !== shown) ?? ''
  const me = w.seats[shown], them = w.seats[other]
  if (!me || !them) return null
  const dir = shown === w.order[0] ? 1 : -1
  const turnName = shortName(w.seats[w.turn].name)

  // the structure as drawn: a face-down place is a back (a Guild's, if it is one), and no price for anyone
  const slots = slotViews(st, shown).map(s => {
    const { cost: _cost, cover: _cover, ...rest } = s
    return { ...rest, accessible: s.accessible, ...(w.slots[s.index] === GUILD ? { guild: true } : {}) }
  })
  const tokens = w.progress.map(id => PROGRESS[id]).filter(Boolean)
  const builtOf = (s: typeof me) => s.wonders.filter(x => x.built).map(x => WONDERS[x.id]).filter(Boolean) as Wonder[]

  const cityOf = (k: string, side: 'you' | 'them') => {
    const s = w.seats[k]
    const sum = citySummary(st, k, shown)
    const score = scoreFor(st, k)
    return (
      <CityView city={sum} side={side} cards={cardsOf(s.city)} progress={s.progress.map(id => PROGRESS[id]).filter(Boolean)}
        wonders={s.wonders.filter(x => WONDERS[x.id]).map(x => ({ wonder: WONDERS[x.id], state: x.built ? 'built' as const : x.out ? 'out' as const : 'open' as const, cost: null }))}
        points={[['Points', score.total], ['Blue', score.blue], ['Shields', sum.shields], ['Coins', s.coins]]}
        onBack={() => setCamera('table')} onReadWonder={setReadWonder} />
    )
  }

  let reading: ReactNode = null
  const readOwner = readWonder ? w.order.find(k => w.seats[k].wonders.some(x => x.id === readWonder)) : undefined
  if (readWonder && readOwner && WONDERS[readWonder]) {
    const x = w.seats[readOwner].wonders.find(y => y.id === readWonder)!
    reading = <WonderReadPanel wonder={WONDERS[readWonder]} theirName={shortName(w.seats[readOwner].name)} state={x.built ? 'built' : x.out ? 'out' : 'open'}
      owner={`${shortName(w.seats[readOwner].name)}’s`} cost={null} onClose={() => setReadWonder(null)} />
  }

  const treeSlot = treeRead !== null ? st.structure[treeRead] : null
  const treeCard = treeSlot && treeSlot.faceUp && !treeSlot.taken ? CARDS[treeSlot.cardId] : null
  const covering = treeSlot ? treeSlot.coveredBy.filter(j => !st.structure[j].taken).length : 0

  const pill = (label: string, go: () => void) => (
    <button type="button" className="pg-focus pg-press" onClick={go}
      style={{ ...LABEL_FONT, fontSize: TYPE.small, fontWeight: 700, minHeight: 30, padding: '2px 12px', borderRadius: 999, border: 'none', cursor: 'pointer', background: skin.secondary.bg, color: skin.secondary.ink, boxShadow: `inset 0 0 0 1.5px ${skin.secondary.edge}`, touchAction: 'manipulation', whiteSpace: 'nowrap' }}>{label}</button>
  )
  const prompt = (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, maxWidth: '100%' }}>
      <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>
        {following ? (w.seats[w.turn].away ? `${turnName} is away` : `${turnName} is choosing…`) : `Looking at ${shortName(me.name)}’s side`}
      </span>
      {following ? pill(`See ${shortName(them.name)}`, () => onPick(other)) : pill('Follow turn', follow)}
    </span>
  )

  return (
    <FrontRowTable
      age={w.age} code={code}
      you={citySummary(st, shown, shown)} them={citySummary(st, other, shown)}
      yourCards={cardsOf(me.city)} theirCards={cardsOf(them.city)}
      yourWonders={builtOf(me)} theirWonders={builtOf(them)}
      slots={slots} pawn={dir * w.pawn} tokens={w.tokens.map(t => ({ ...t, at: dir * t.at }))}
      yourTurn={shown === w.turn} prompt={prompt}
      camera={camera} onCity={who => setCamera(c => (c === who ? 'table' : who))}
      yourCity={cityOf(shown, 'you')} theirCity={cityOf(other, 'them')}
      onMenu={() => setMenu(true)}
      onTree={i => setTreeRead(i)} treeOut={treeCard && treeRead !== null ? treeRead : undefined}
      progress={tokens} onToken={setReadToken}
      full={treeCard && treeRead !== null ? (
        <TreeRead key={treeRead} age={w.age} slots={slots} i={treeRead} card={treeCard}
          line={covering ? `Still under ${covering} card${covering === 1 ? '' : 's'}.` : 'Nothing is over it.'} onClosed={() => setTreeRead(null)} />
      ) : undefined}
    >
      {readToken && tokens.length > 0 && <TokensPanel tokens={tokens} tapped={readToken} onClose={() => setReadToken(null)} />}
      {reading}
      {menu && (
        <Panel title="Watching" onClose={() => setMenu(false)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <p style={{ ...LABEL_FONT, fontSize: TYPE.small, margin: '0 2px 4px', color: skin.plateInkSoft }}>
              {watchLabel({ watchers: Math.max(1, watchers), off: false })}. You follow whoever is to move; tap their rival’s plate or See to look at the other side. Face-down cards stay face down: only the backs show. {w.discard} on the discard pile.
            </p>
            <Btn label="Scores and what happened" sub="The list of players and the log of plays." onClick={() => { setMenu(false); onTable() }} />
            <Btn label={<span style={{ color: skin.danger }}>Stop watching</span>} sub="Back to the games." onClick={onLeave} />
          </div>
        </Panel>
      )}
    </FrontRowTable>
  )
}

