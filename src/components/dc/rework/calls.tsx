// Every choice a Rework card asks for, as its card call (design_handoff_rework/README.md §3, screens 17, 22–24): the
// keyword shouted, whose card it is, the card on stage, and the choices as comic panels. Read from the prompt the
// engine wrote (src/utils/dc/rework.ts); nothing here decides anything.
import type { DcPrompt, DcState } from '../../../types/dc'
import type { CardFaceData } from '../types'
import type { CallChoice, CardCallProps } from './RwTakeovers'
import { CorruptArt, MimicStage, MimicStrip, MutateStage } from './RwTakeovers'
import { RwMini } from './cards'
import { rwFace } from '../view'
import { dcCard } from '../../../data/dcCards'
import { baseId, cardOf } from '../../../utils/dcLogic'
import { frontInst, fxLabel } from '../../../utils/dc/rework'
import type { Src } from './parts'

type Built = Omit<CardCallProps, 'selected' | 'onToggle' | 'onConfirm' | 'onRead' | 'onLook'> & { min: number; max: number }

const nameOf = (st: DcState, pid: string, me: string) => (pid === me ? 'YOUR' : (st.players[pid]?.name ?? '').toUpperCase() + '’S')
const shortFx = (label: string) => label.replace(/ Power/g, '').replace(/, Draw (\d+)/, ' · DRAW $1').replace(/^Draw (\d+)/, 'DRAW $1')
const fxWords = (label: string) => label.replace(/^\+\d+ Power, Draw \d+$/, 'Power and a card').replace(/^\+\d+ Power$/, 'Power').replace(/^Draw (\d+)$/, '$1 card' + (label.endsWith(' 1') ? '' : 's'))

/** The card call for `pr`, asked of `me`. `selected` is the pick so far (for Mimic's ghost and the bar). */
export function buildCall(st: DcState, me: string, pr: DcPrompt, selected: string[], h: { pick: (key: string) => void; skip: () => void }): Built {
  const src = pr.show?.[0] ?? null
  const asking = pr.cardId.startsWith('_') ? null : pr.cardId
  const sourceInst = src && baseId(src) === asking ? src : asking ? asking + '#0' : null
  const source = sourceInst ? rwFace(st, pr.by || me, sourceInst, false) : undefined
  const tone: Src | 'flip' = (source?.rw?.src[0] ?? 'colourless') as Src
  const fa = pr.by === '' && !!asking && !!cardOf(asking + '#0').superVillain
  const caption = asking ? `${dcCard(asking).name.toUpperCase()} · ${fa ? 'FIRST APPEARANCE' : pr.by === me ? 'YOUR CARD' : nameOf(st, pr.by, me) + (cardOf(asking + '#0').attack ? ' ATTACK' : ' CARD')}` : 'YOUR TURN'
  const tile = (c: string): CallChoice => ({ key: c, card: rwFace(st, me, c) })
  const pick1 = pr.kind === 'choose' && selected[0] ? cardOf(selected[0]).name.toUpperCase() : ''
  const base = { caption, source, tone, min: pr.min, max: pr.max }

  // ── options ──
  if (pr.kind === 'option') {
    const opts = pr.options ?? []
    // Corrupt: the Weakness deal, or stay clean
    if (/· Corrupt:/.test(pr.text) && src) {
      const then = opts.find(o => o.id === 'yes')?.label.replace(/^Gain a Weakness: /, '') ?? ''
      const rest = fxLabel((cardOf(src).rw?.fx ?? []).filter(f => f.op !== 'corrupt'))
      const weak = st.players[me] ? [...st.players[me].hand, ...st.players[me].deck, ...st.players[me].discard].filter(c => cardOf(c).type === 'weakness').length : 0
      const all = [rest, then].filter(Boolean).join(', ')
      const choices: CallChoice[] = [
        { key: 'yes', title: 'Corrupt', art: <CorruptArt what={shortFx(then).toUpperCase()} />, big: shortFx(all).toUpperCase(), line: `A Weakness to your discard pile (−1 VP at the end), then ${then.toLowerCase()}.` },
        { key: 'no', title: 'Stay clean', big: rest ? shortFx(rest) : '—', line: rest ? `Just the ${rest}. No Weakness.` : 'No Weakness.' },
      ]
      return { ...base, word: 'CORRUPT?', question: 'Take a Weakness for the power?', choices, min: 1, max: 1,
        footer: `You own ${weak} Weakness${weak === 1 ? '' : 'es'} · ${st.weaknesses.length} left in the stack`,
        confirmLabel: selected[0] === 'yes' ? `CORRUPT · ${shortFx(then).toUpperCase()}` : selected[0] === 'no' ? 'STAY CLEAN' : null }
    }
    // Mutate: A or B (both only with another Metahuman card played, which never asks)
    if (/· Mutate:/.test(pr.text) && source) {
      const choices: CallChoice[] = opts.map(o => ({ key: o.id, title: o.id.toUpperCase(), big: shortFx(o.label).toUpperCase(), line: fxWords(o.label) }))
      choices.push({ key: 'both', title: 'Both!', line: 'Play another Metahuman card first to take A, then B.', off: true, offLine: 'Both needs another Metahuman card played this turn.', wide: true })
      return { ...base, word: 'MUTATE!', choices, min: 1, max: 1, stage: <MutateStage source={source} />,
        confirmLabel: selected[0] ? `TAKE ${selected[0].toUpperCase()} · ${shortFx(opts.find(o => o.id === selected[0])?.label ?? '').toUpperCase()}` : null }
    }
    // Transform, chosen as the card is played (rework.ts askTransform): play it, or pay to flip it into your hand
    if (opts.some(o => o.id === 'transform') && src) {
      const backId = cardOf(src).rw?.transform?.to ?? ''
      const cost = Number(/Transform for (\d+)/.exec(opts.find(o => o.id === 'transform')!.label)?.[1] ?? 0)
      const now = fxLabel(cardOf(src).rw?.fx ?? [])
      const later = fxLabel(dcCard(backId).rw?.fx ?? [])
      const choices: CallChoice[] = [
        { key: 'play', title: 'Play it', big: now ? shortFx(now).toUpperCase() : '—', line: `${cardOf(src).name}’s effect, now.` },
        { key: 'transform', title: `Transform · ${cost}`, art: <RwMini card={rwFace(st, me, `${backId}#${src.split('#')[1]}`)} w={52} h={76} />,
          line: `Pay ${cost}: ${dcCard(backId).name} goes into your hand. Play it for ${later ? later.toLowerCase().replace(/^\+/, '+') : 'its effect'}.` },
      ]
      return { ...base, word: 'TRANSFORM?', choices, min: 1, max: 1,
        confirmLabel: selected[0] === 'transform' ? `TRANSFORM · PAY ${cost}` : selected[0] === 'play' ? `PLAY ${cardOf(src).name.toUpperCase()}` : null }
    }
    // Shazam!: flip back for a bonus, or keep it
    if (opts.some(o => o.label.startsWith('Flip back:'))) {
      const choices: CallChoice[] = opts.map(o => ({ key: o.id, title: o.id === 'yes' ? 'Flip back' : 'Keep it', big: o.id === 'yes' ? shortFx(o.label.replace(/^Flip back: /, '')).toUpperCase() : '↻',
        line: o.id === 'yes' && src ? `${cardOf(src).name} turns back into ${dcCard(baseId(frontInst(src))).name}; you can flip it again later.` : o.label }))
      return { ...base, word: 'FLIP BACK?', tone: 'flip' as const, choices, min: 1, max: 1, confirmLabel: selected[0] ? (selected[0] === 'yes' ? 'FLIP BACK' : 'KEEP IT') : null }
    }
    // a look at the deck (Peek), a First Appearance's either-or, anything else: one panel per option
    const shown = pr.show?.[0] && pr.show[0] !== src ? pr.show[0] : null
    const choices: CallChoice[] = opts.map(o => ({ key: o.id, title: o.label, ...(shown && o.id === 'discard' ? { art: <RwMini card={rwFace(st, me, shown)} w={52} h={76} /> } : {}) }))
    return { ...base, word: fa ? 'FIRST APPEARANCE!' : 'YOUR CALL', question: pr.text.replace(/^[^:]+: /, ''), choices, min: 1, max: 1,
      confirmLabel: selected[0] ? (opts.find(o => o.id === selected[0])?.label ?? '').toUpperCase() : null }
  }

  // ── cards ──
  const verb = pr.verb ?? 'PICK'
  // Mimic: pick a Pack card; its text resolves for you
  if (verb === 'COPY' && source) {
    const x = Number(/Mimic (\d+)/.exec(pr.text)?.[1] ?? 0)
    const pack = st.lineUp.filter(Boolean).map(c => ({ key: c, card: rwFace(st, me, c),
      ...(pr.cards.includes(c) ? {} : { why: cardOf(c).cost > x ? `COSTS ${cardOf(c).cost}` : 'MIMIC' }) }))
    const copying = selected[0] ? rwFace(st, me, selected[0]) : undefined
    return { ...base, word: `MIMIC ${x}`, choices: [], min: 0, max: 1, stage: <MimicStage source={source} copying={copying} />,
      strip: <MimicStrip x={x} cards={pack} selected={selected[0]} onPick={h.pick} />,
      onSkip: { label: 'Copy nothing', onPress: h.skip },
      confirmLabel: copying ? `COPY ${copying.name.toUpperCase()}` : null }
  }
  // flip back (The Riddler, a First Appearance): chrome on ink, the backs offered
  if (verb === 'FLIP BACK') {
    const choices: CallChoice[] = pr.cards.map(c => {
      const front = dcCard(baseId(frontInst(c))).name
      return { key: c, title: cardOf(c).name, line: `→ ${front} · ${pileWord(st, me, c)}`, art: <RwMini card={rwFace(st, me, c)} w={40} h={58} /> }
    })
    return { ...base, word: 'FLIP BACK!', tone: 'flip' as const, choices, min: 1, max: 1,
      question: 'Choose a transformed card. It turns back; you can flip it again later.',
      confirmLabel: pick1 ? `FLIP BACK ${pick1}` : null }
  }
  const words: Record<string, string> = { DISCARD: 'DISCARD', DESTROY: 'DESTROY?', TRANSFORM: 'QUICK CHANGE!', TOP: 'ON TOP', ATTACH: 'ATTACH TO', 'LOSE 1': 'LOSE A COUNTER', KEEP: 'KEEP' }
  const n = pr.min === pr.max ? pr.max : pr.max
  const word = verb === 'DISCARD' || verb === 'TOP' ? `${words[verb]} ${n}` : words[verb] ?? verb
  const choices = pr.cards.map(tile)
  const label = !selected.length ? null
    : verb === 'ATTACH' ? `ATTACH TO ${pick1}`
      : verb === 'TRANSFORM' ? `FLIP ${pick1} FREE`
        : selected.length === 1 ? `${verb} ${pick1}` : `${verb} ${selected.length}`
  const ready = selected.length >= pr.min && selected.length <= pr.max && selected.length > 0
  return { ...base, word, question: pr.text.replace(/^[^:]+: /, ''), choices, min: pr.min, max: pr.max,
    confirmLabel: ready ? label : null,
    ...(pr.min === 0 ? { onSkip: { label: verb === 'DESTROY' ? 'Keep all' : 'Skip', onPress: h.skip } } : {}) }
}

/** Where a card is, from its owner's side: "in your discard pile". */
function pileWord(st: DcState, me: string, inst: string): string {
  const p = st.players[me]
  if (!p) return ''
  if (p.discard.includes(inst)) return 'in your discard pile'
  if (p.hand.includes(inst)) return 'in your hand'
  if (p.deck.includes(inst)) return 'in your deck'
  if (p.locations.includes(inst) || st.turn?.played.includes(inst)) return 'in play'
  return ''
}

export type { CardFaceData }
