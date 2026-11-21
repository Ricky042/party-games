// The wonder draft in the Nile look: four wonder cards on a hall stage, the pick order as pips, both players' trays.
// Same props as the DraftView it replaces; its hooks for the draft's motion are kept (data-offer on a card in the
// offer, data-wslot on a tray slot, listRef on the offer's grid).
import type { ReactNode, Ref } from 'react'
import type { Wonder } from '../../../types/duel'
import { NileShell, Svg } from './Shell'
import { wArt, wRow } from './gen/kit.js'
import { wonderRow } from './effectRows'
import { WONDER_KEY, emblemSvg, toneVars } from './ids'

const INK = '#fbeed8'

/** One wonder as the mockup draws it: its picture, name, printed cost and what it gives. */
export function WonderCardN({ wonder, cls = '', own, className }: { wonder: Wonder; cls?: string; own?: 'me' | 'opp'; className?: string }) {
  const art = wArt(WONDER_KEY[wonder.id] ?? 'pyramids', true)
  const eff = wonderRow(wonder)
  return (
    <div className={`wc wp ${cls} ${className ?? ''}`} data-w={wonder.id} style={toneVars(wonder.id)}>
      <div className="wa"><Svg html={art} />{own && <i className={`wown ${own}`}>{own === 'me' ? 'Y' : 'T'}</i>}</div>
      <div className="wn">{wonder.name.replace(/^The /, '')}</div>
      <div className="whair" />
      <div className="wcost"><Svg html={wRow([...wonder.cost], 150, 22, INK, 15)} /></div>
      <div className="weff"><Svg html={wRow(eff, 150, 22, INK, 17)} /></div>
      <div className="wm" aria-hidden><Svg html={emblemSvg(wonder.id)} /></div>
    </div>
  )
}

const bare = { background: 'none', border: 0, color: 'inherit', padding: 0, font: 'inherit', textAlign: 'inherit' } as const
// who picks, by how many Wonders are already taken in the round: F is the round's first picker
const PATTERN: Record<1 | 2, ('F' | 'O')[]> = { 1: ['F', 'O', 'O', 'F'], 2: ['O', 'F', 'F', 'O'] }

function Tray({ name, list, side, landed, onRead }: { name: string; list: Wonder[]; side: 'you' | 'them'; landed?: string; onRead?: (id: string) => void }) {
  return (
    <div className={`trow ${side === 'you' ? 'me' : 'opp'}`}>
      <b>{name}</b>
      {[0, 1, 2, 3].map(i => {
        const w = list[i]
        const common = { 'data-wslot': `${side}-${i}` } as const
        return w
          ? <button type="button" key={i} {...common} className={`ts full wt ${landed === w.id ? 'pg-7w-bump' : ''}`} data-sfx="read" aria-label={`Read ${w.name}`} onClick={() => onRead?.(w.id)} style={{ ...bare, ...toneVars(w.id), color: 'var(--k)', background: 'linear-gradient(180deg,var(--b1),var(--b2))', display: 'grid', placeItems: 'center' }}><span style={{ display: 'block', width: 22, height: 22 }}><Svg html={emblemSvg(w.id, 3)} /></span></button>
          : <div key={i} {...common} className="ts" />
      })}
      <small>{list.length}/4</small>
    </div>
  )
}

export function NileDraft({ round, offer, taken = [], picked = [], yours, theirs, theirName, yourPick, picks, onPick, onTake, onMenu, onRead, theirAway, children, flying, heading, landed, onGo, listRef }: {
  round: 1 | 2; pick?: number; offer: Wonder[]; taken?: string[]; picked?: string[]
  yours: Wonder[]; theirs: Wonder[]; theirName: string; yourPick: boolean; picks: 1 | 2; code?: string
  onPick?: (id: string) => void; onTake?: () => void; onMenu?: () => void; children?: ReactNode
  onRead?: (id: string) => void; theirAway?: boolean; flying?: string; heading?: string; landed?: string; onGo?: () => void; listRef?: Ref<HTMLDivElement>
}) {
  const left = offer.filter(w => !taken.includes(w.id))
  const idx = 4 - offer.length
  const youAreF = PATTERN[round][Math.min(idx, 3)] === 'F' ? yourPick : !yourPick
  const order = PATTERN[round].map(p => (p === 'F') === youAreF ? 'me' : 'opp')
  const ready = !heading && picked.length === Math.min(picks, left.length)
  return (
    <NileShell kind={onGo ? 'skyline' : 'hall'} cls="draft" overlay={children}>
      <div className="dhead">
        <button type="button" data-sfx="menuOpen" className="back" aria-label="Menu" onClick={onMenu}>‹</button>
        <div><i>{onGo ? 'Draft complete' : `Wonder draft · round ${round} of 2`}</i><b>{onGo ? 'Your four wonders' : heading ?? (yourPick ? (picks === 2 ? 'Choose two' : 'Your pick') : `${theirName} is choosing…`)}</b></div>
      </div>
      {onGo ? (
        <>
          <div className="wg3 mine">{yours.map(w => <button type="button" data-sfx="read" key={w.id} onClick={() => onRead?.(w.id)} style={bare}><WonderCardN wonder={w} /></button>)}</div>
          <div className="dr2"><b>{theirName}</b>{theirs.map(w => <button type="button" data-sfx="read" key={w.id} className="dt wp" onClick={() => onRead?.(w.id)} style={{ ...bare, ...toneVars(w.id) }}><Svg html={wArt(WONDER_KEY[w.id] ?? 'pyramids', true)} /><span>{w.name.replace(/^The /, '')}</span></button>)}</div>
          <div className="lfoot"><button type="button" data-sfx="startGame" className="go" onClick={onGo}>Begin Age I</button></div>
        </>
      ) : (
        <>
          <div className="pips">{order.map((o, i) => <span key={i} className={`${o} ${i < idx ? 'done' : ''} ${i === idx ? 'now' : ''}`}>{o === 'me' ? 'Y' : 'T'}</span>)}<small>{left.length} left in this round</small></div>
          <div className={`wgrid${left.length === 1 ? ' one' : ''}`} ref={listRef}>
            {offer.map(w => taken.includes(w.id)
              ? (left.length === 1 ? null : <div key={w.id} className="wc gone" />)
              : <div key={w.id} data-offer={w.id} style={{ visibility: flying === w.id ? 'hidden' : undefined, display: 'flex', minHeight: 0 }}>
                  <button type="button" data-sfx="none" aria-pressed={picked.includes(w.id)} aria-label={`${w.name}`} disabled={!yourPick || !!heading} onClick={() => onPick?.(w.id)} style={{ ...bare, display: 'flex', flex: 1, minWidth: 0 }}>
                    <WonderCardN wonder={w} cls={picked.includes(w.id) ? 'sel' : ''} className="fillcell" />
                  </button>
                </div>)}
          </div>
          <div className="trays"><Tray name="You" list={yours} side="you" landed={landed} onRead={onRead} /><Tray name={theirName} list={theirs} side="them" landed={landed} onRead={onRead} /></div>
          <div className="lfoot">
            {yourPick
              ? <button type="button" data-sfx="confirm" className={`go ${ready ? '' : 'off'}`} disabled={!ready} onClick={onTake}>{picked.length ? `Take ${picked.map(id => offer.find(w => w.id === id)?.name.replace(/^The /, '')).join(' and ')}` : picks === 2 ? 'Choose two' : 'Tap a wonder to choose'}</button>
              : <button type="button" className="go off" disabled>{theirAway ? `${theirName} is away · waiting for them` : `Waiting for ${theirName}`}</button>}
          </div>
        </>
      )}
    </NileShell>
  )
}
