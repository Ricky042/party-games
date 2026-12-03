// The choices: a card's question (which to discard, destroy, devour, take back...) and the Reaction (a Defense from your
// hand, a Shield from the Battery, or take it).
import { useState } from 'react'
import type { LlAsk, LlPlayer, LlReact, LlState } from '../../types/lastLight'
import { CardFace } from '../dc/CardFace'
import { faceOf } from '../dc/view'
import { dcCard } from '../../data/dcCards'
import { llFoe } from '../../data/llFoes'
import { cardOf } from '../../utils/lastLight/ops'
import { LL_SHIELD, reactors } from '../../utils/lastLight/llLogic'
import { useBox } from './Hand'
import { Btn, Sheet } from './Sheet'
import { F, LL } from './llLook'

const VERB: Record<LlAsk['kind'], string> = {
  discard: 'Discard', destroy: 'Destroy', devour: 'Devour', resurrect: 'Take back', take: 'Take', play: 'Play', surveil: 'Discard', topdeck: 'Put on top',
}

function Grid({ cards, picked, onPick }: { cards: string[]; picked: string[]; onPick: (c: string) => void }) {
  const [ref, box] = useBox<HTMLDivElement>()
  const cols = box.w > 360 ? 3 : 2
  const w = Math.floor((box.w - (cols - 1) * 8) / cols)
  return (
    <div ref={ref} style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 8 }}>
      {cards.map(c => (
        <div key={c} style={{ height: Math.max(120, Math.round(w * 0.95)), display: 'flex' }}>
          <CardFace card={faceOf(c)} variant="tile" selectable selected={picked.includes(c)} onPress={() => onPick(c)} style={{ flex: 1 }} />
        </div>
      ))}
    </div>
  )
}

export function AskSheet({ ask, onAnswer }: { ask: LlAsk; onAnswer: (picks: string[]) => void }) {
  const [picked, setPicked] = useState<string[]>([])
  const pick = (c: string) => setPicked(ps => ps.includes(c) ? ps.filter(x => x !== c) : ask.max === 1 ? [c] : ps.length >= ask.max ? ps : [...ps, c])
  const ok = picked.length >= ask.min && picked.length <= ask.max
  const verb = VERB[ask.kind]
  const from = ask.src ? dcCard(ask.src.split('#')[0]).name : ''
  const sub = [
    from && `${from} asks.`,
    ask.min === ask.max ? `Pick ${ask.min}.` : ask.min === 0 ? `Pick up to ${ask.max}, or none.` : `Pick ${ask.min} to ${ask.max}.`,
    ask.kind === 'devour' && ask.need ? `A card that costs ${ask.need} or more sets off the Devour.` : '',
    ask.kind === 'surveil' ? 'The rest stay on top of your deck.' : '',
  ].filter(Boolean).join(' ')
  return (
    <Sheet title={ask.title} sub={sub} z={50}
      foot={<Btn lit disabled={!ok} onPress={() => onAnswer(picked)} style={{ flex: 1 }}>
        {picked.length === 0 ? (ask.min === 0 ? 'None' : verb) : `${verb} ${picked.length === 1 ? cardOf(picked[0]).name : picked.length + ' cards'}`}
      </Btn>}>
      <Grid cards={ask.cards} picked={picked} onPick={pick} />
    </Sheet>
  )
}

/** The Reaction: what's coming, and the ways to stop it. */
export function ReactSheet({ st, me, onReact }: { st: LlState; me: LlPlayer; onReact: (r: LlReact) => void }) {
  const foes = reactors(st)
  const defenses = me.hand.filter(c => !!cardOf(c).defense)
  return (
    <Sheet z={45} title={foes.length > 1 ? 'They strike back' : `${dcCard(foes[0] ?? '').name ?? ''} strikes back`}
      sub="Before the next round, the Reaction lands on each of you. Stop it with a Defense from your hand or a Shield from the Battery.">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {foes.map(f => (
          <div key={f} style={{ padding: '10px 12px', borderRadius: 12, background: 'rgba(255,95,111,.10)', boxShadow: 'inset 3px 0 0 #ff5f6f', fontSize: 15, lineHeight: 1.35 }}>
            <b style={{ fontFamily: F.disp }}>{dcCard(f).name}</b>: {llFoe(f).reactionText}
          </div>
        ))}
        {defenses.map(c => (
          <button key={c} type="button" className="ll-press" onClick={() => onReact(`defend:${c}`)}
            style={{ display: 'flex', alignItems: 'stretch', gap: 10, padding: 8, borderRadius: 12, background: 'rgba(243,235,255,.06)', boxShadow: `inset 0 0 0 1px ${LL.edge}`, textAlign: 'left' }}>
            <div style={{ width: 120, height: 120, flex: 'none', display: 'flex' }}><CardFace card={faceOf(c)} variant="tile" style={{ flex: 1 }} /></div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4 }}>
              <span style={{ fontFamily: F.num, fontWeight: 700, fontSize: 16, color: LL.ink }}>Defend with {cardOf(c).name}</span>
              <span style={{ fontSize: 13, color: LL.dim }}>Discard it from your hand; its Defense effect happens.</span>
            </div>
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
        <Btn style={{ flex: 1 }} disabled={st.battery < LL_SHIELD} onPress={() => onReact('shield')}>Shield · {LL_SHIELD} Charge</Btn>
        <Btn danger style={{ flex: 1 }} onPress={() => onReact('take')}>Take it</Btn>
      </div>
    </Sheet>
  )
}
