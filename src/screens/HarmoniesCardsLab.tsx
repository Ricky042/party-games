// /#/harmonies-cards (the motion labs list): our own 16 animal cards, drawn by the game's real card at each size it
// uses, with what the twelve reworked in #216 and #217 first were. Nothing here is played or saved.
import { AnimalCard } from '../components/harmonies/Cards'
import { EXTRA_ANIMAL_CARDS } from '../data/harmoniesCards'
import { getGame } from '../design/games'
import { GameThemeProvider, useGameTheme } from '../design/theme'
import type { AnimalCard as Card, TokenColour } from '../types/harmonies'
import { LabPage, small } from './LabPage'

const W: TokenColour[] = ['water']
const FIELD: TokenColour[] = ['field']
const BUSH: TokenColour[] = ['foliage']
const TREE: TokenColour[] = ['trunk', 'foliage']
const TALL: TokenColour[] = ['trunk', 'trunk', 'foliage']
const M1: TokenColour[] = ['mountain']
const M2: TokenColour[] = ['mountain', 'mountain']
const M3: TokenColour[] = ['mountain', 'mountain', 'mountain']
const BUILDING: TokenColour[] = ['mountain', 'building']

type Shape = [number, number][]
const PAIR: Shape = [[0, 0], [1, 0]]
const LINE3: Shape = [[0, 0], [1, 0], [2, 0]]
const LINE4: Shape = [[0, 0], [1, 0], [2, 0], [3, 0]]
const BEND: Shape = [[0, 0], [1, 0], [-1, 1]]
const TRIANGLE: Shape = [[0, 0], [1, 0], [0, 1]]
const DIAMOND: Shape = [[0, 0], [0, 1], [1, 0], [-1, 1]]
const FORK: Shape = [[0, 0], [1, 0], [0, -1], [-1, 1]]

/** The twelve as they first were, before #216 and #217, to compare. */
const WAS: Record<string, { scores: number[]; shape: Shape; stacks: TokenColour[][] }> = {
  eel: { scores: [4, 9, 15], shape: LINE4, stacks: [W, W, W, W] },
  swan: { scores: [5, 12], shape: DIAMOND, stacks: [W, W, W, TREE] },
  lynx: { scores: [3, 7, 12], shape: PAIR, stacks: [M2, TREE] },
  ibex: { scores: [6, 13], shape: BEND, stacks: [M3, M2, M2] },
  pheasant: { scores: [5, 12], shape: FORK, stacks: [BUSH, FIELD, FIELD, TREE] },
  bison: { scores: [5, 11], shape: FORK, stacks: [FIELD, FIELD, FIELD, M1] },
  eagle: { scores: [7, 16], shape: LINE4, stacks: [M3, M2, M1, FIELD] },
  redFox: { scores: [5, 11], shape: TRIANGLE, stacks: [FIELD, TREE, TREE] },
  snowLeopard: { scores: [5, 12], shape: TRIANGLE, stacks: [M2, TALL, TALL] },
  marmot: { scores: [2, 5, 9, 14], shape: PAIR, stacks: [BUSH, M2] },
  elk: { scores: [6, 14], shape: DIAMOND, stacks: [TALL, BUSH, BUSH, BUSH] },
  woodpecker: { scores: [5, 11], shape: LINE3, stacks: [TALL, TALL, BUILDING] },
}

const wasCard = (card: Card): Card | null => {
  const was = WAS[card.id]
  return was && {
    ...card, scores: was.scores,
    pattern: was.shape.map(([dq, dr], i) => ({ dq, dr, stack: was.stacks[i], ...(i === 0 ? { animal: true } : {}) })),
  }
}

function Sized({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      {children}
      <span style={{ fontSize: 11, color: '#f6eedb' }}>{label}</span>
    </div>
  )
}

function CardRow({ card }: { card: Card }) {
  const { lamp } = useGameTheme()
  const was = wasCard(card)
  return (
    <div style={{ background: lamp.table, borderRadius: 12, padding: 12, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <AnimalCard card={card} size="large" />
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap', justifyContent: 'center' }}>
        <Sized label="Row"><AnimalCard card={card} size="mini" /></Sized>
        <Sized label="Held"><AnimalCard card={card} size="held" cubesLeft={card.scores.length} /></Sized>
        <Sized label="Short phones"><AnimalCard card={card} size="compact" /></Sized>
        {was && <Sized label="Used to be"><AnimalCard card={was} size="mini" dim /></Sized>}
      </div>
    </div>
  )
}

function Section({ title, cards }: { title: string; cards: Card[] }) {
  return (
    <section style={{ marginBottom: 20 }}>
      <h2 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 8px' }}>{title}</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 12 }}>
        {cards.map(c => <CardRow key={c.id} card={c} />)}
      </div>
    </section>
  )
}

export default function HarmoniesCardsLab() {
  return (
    <GameThemeProvider flavor={getGame('harmonies') ?? null}>
      <LabPage title="Harmonies: our cards" onBack={() => { window.location.hash = '#/labs' }}>
        <p style={{ ...small, margin: '0 0 14px' }}>The 16 animals of our own that join the deck at five and six players (at five, eight of them). The published cards haven’t changed.</p>
        <Section title="Reworked" cards={EXTRA_ANIMAL_CARDS.filter(c => WAS[c.id])} />
        <Section title="Unchanged" cards={EXTRA_ANIMAL_CARDS.filter(c => !WAS[c.id])} />
      </LabPage>
    </GameThemeProvider>
  )
}
