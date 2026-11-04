// The Rework's own beats (design_handoff_rework/README.md §7, design/Rework Motion.html), played over the DC game's
// motion layer: the DC beats still fly the cards (a play, a buy, a draw, a refill, a reveal, an attack); these add the
// Rework's moments on top, from the log entries this phone hasn't shown. Each kicks one of motion-rework.css's keyframes
// on an element already on screen, or puts a word (FLIPPED!, ZOOM!, NEW PACK!…) over it for its beat. Timings are at
// 1× (the layer plays them at PACE); under reduced motion the CSS turns every one into a 150 fade, words still appear.
import type { DcState } from '../../../types/dc'
import { kickEl } from '../motion/anchors'
import type { Ease } from '../motion/anchors'
import { PACE } from '../motion/timing'
import { baseId } from '../../../utils/dcLogic'
import { rwSources } from '../../../data/dcRwCards'
import { dcCard } from '../../../data/dcCards'

type Entry = DcState['log'][number]

const q = (sel: string) => document.querySelector<HTMLElement>(sel)
const esc = (s: string) => (typeof window.CSS?.escape === 'function' ? CSS.escape(s) : s)
/** The table mini of an instance (its key is inst@i). */
const tableOf = (inst: string) => q(`[data-dc^="table:${esc(inst)}@"]`)

/** The layer words go on: beside the ghosts, so they share the motion layer's speed (--dc-speed) and its reduced scope. */
function layer(): HTMLElement | null {
  const root = q('[data-dc-ghosts]')?.parentElement
  if (!root) return null
  let l = root.querySelector<HTMLElement>(':scope > [data-rw-words]')
  if (!l) {
    l = document.createElement('div')
    l.setAttribute('data-rw-words', '')
    l.setAttribute('aria-hidden', 'true')
    Object.assign(l.style, { position: 'absolute', inset: '0', zIndex: '44', pointerEvents: 'none', overflow: 'hidden' })
    root.appendChild(l)
  }
  return l
}

/** A word slammed over `at` (gold on ink by default; `stamp`: the stamp's red; `card`: card colour), for `hold` ms. */
export function word(at: HTMLElement | DOMRect | null, text: string, o: { size?: number; delay?: number; hold?: number; tone?: 'gold' | 'stamp' | 'card'; dy?: number } = {}) {
  const l = layer()
  if (!l || !at) return
  const r = at instanceof HTMLElement ? at.getBoundingClientRect() : at
  const base = l.getBoundingClientRect()
  const size = o.size ?? 30
  const el = document.createElement('div')
  const tone = o.tone ?? 'gold'
  Object.assign(el.style, {
    position: 'absolute', left: r.left - base.left + r.width / 2 + 'px', top: r.top - base.top + r.height / 2 + (o.dy ?? 0) + 'px', transform: 'translate(-50%,-50%)',
  })
  const inner = document.createElement('div')
  inner.textContent = text
  inner.className = 'dc-anim rw-slam dc-ease-snap'
  Object.assign(inner.style, {
    fontFamily: "'Bangers', system-ui", fontSize: size + 'px', lineHeight: '1', whiteSpace: 'nowrap', letterSpacing: '.03em',
    ...(tone === 'stamp'
      ? { color: '#b30006', border: '3px solid #b30006', borderRadius: '4px', padding: '2px 8px 0', background: 'rgba(248,245,236,.75)' }
      : { color: tone === 'card' ? '#f8f5ec' : '#f4cd4b', WebkitTextStroke: (size >= 40 ? 2 : 1.5) + 'px #1a1b2b', textShadow: '3px 3px 0 #1a1b2b', paintOrder: 'stroke fill' }),
  } as Partial<CSSStyleDeclaration>)
  inner.style.setProperty('--d', '220ms')
  inner.style.setProperty('--t', (o.delay ?? 0) + 'ms')
  el.appendChild(inner)
  l.appendChild(el)
  window.setTimeout(() => el.remove(), ((o.delay ?? 0) + 220 + (o.hold ?? 900)) * PACE)
}

const kick = (el: HTMLElement | null | undefined, kf: string, d: number, t = 0, ease: Ease = 'out', vars: Record<string, string | number> = {}) => {
  if (!el) return
  ;[...el.classList].filter(c => c.startsWith('rw-') && c !== 'rw-cell').forEach(c => el.classList.remove(c))
  kickEl(el, 'x', d, t, ease, vars)
  el.classList.remove('dc-x')
  el.classList.add('rw-' + kf)
}

/** Play the Rework's beats for these new entries. `me`: this phone's player. */
export function playRwBeats(st: DcState, me: string, fresh: Entry[]) {
  if (!fresh.length) return
  let conquer = 0
  for (const e of fresh) {
    switch (e.kind) {
      // M2 · a source lit: its coin on the wheel pops in; the Pack's matching pips get their ring
      case 'play': {
        if (!e.card || st.turn?.pid !== e.by) break
        const srcs = rwSources(dcCard(baseId(e.card)))
        for (const s of srcs) kick(q(`[data-rw="wheel:${s}"]`), 'ring', 260, 380, 'snap')
        document.querySelectorAll<HTMLElement>('[data-rw="pip-lit"]').forEach((el, i) => kick(el, 'ring', 160, 700 + i * 40, 'snap'))
        break
      }
      // M3 · the flip: the table card turns in on its back, a cobalt flash, FLIPPED!
      case 'transform': {
        if (!e.to || !e.card) break
        const inst = `${e.to}#${e.card.split('#')[1]}`
        const el = tableOf(inst)
        kick(el?.firstElementChild as HTMLElement, 'turn-b', 260, 0, 'out')
        word(el, 'FLIPPED!', { size: 22, delay: 220, tone: 'stamp', hold: 700 })
        break
      }
      // M4 · flipped back: the front turns in, FLIPPED BACK in card colour
      case 'revert': {
        if (!e.to || !e.card) break
        const el = tableOf(`${e.to}#${e.card.split('#')[1]}`)
        kick(el?.firstElementChild as HTMLElement, 'turn-back-b', 240, 0, 'out')
        word(el ?? q(`[data-dc="seat:${esc(e.by)}"]`), 'FLIPPED BACK', { size: 18, delay: 240, tone: 'card', hold: 700 })
        break
      }
      // M5 · bought: the gap fades in and stays
      case 'buy':
        if (e.from === 'lineUp' && e.slot !== undefined) kick(q(`[data-dc="lineUp:${e.slot}"]`), 'fade', 200, 400)
        break
      // M6 · a new Pack (every phone): NEW PACK! over it, the cells dealt in reading order
      case 'refill': {
        const slots = e.slots ?? []
        if (!slots.length || slots.length < st.lineUp.length) break
        slots.forEach((s, i) => kick(q(`[data-dc="lineUp:${s}"]`), 'deal-in', 260, 120 + 90 * i, 'out', { '--dx': '0px', '--dy': '-40px' }))
        const grid = q('[data-dc="lineUp:0"]')?.parentElement ?? null
        word(grid, 'NEW PACK!', { size: 46, hold: 1100 })
        break
      }
      // M8 · a Ritual set aside: its chip pulses in
      case 'ritual':
        if (e.card) kick(q(`[data-dc="location:${esc(baseId(e.card))}"]`), 'chip-pulse', 400, 380)
        break
      case 'discard':
        if (e.note === 'Ritual resolved' && e.by === me) word(q('[data-dc="burst"]'), 'RITUAL!', { size: 26, delay: 200 })
        break
      // M10 · a Mod attached: CLICK! on the Equipment
      case 'mod':
        if (e.to) {
          const el = q(`[data-dc^="table:${esc(e.to)}#"]`)
          kick(el?.firstElementChild as HTMLElement, 'tuck', 360, 0, 'out')
          word(el, 'CLICK!', { size: 22, delay: 300, hold: 600 })
        }
        break
      // M11 · a Training counter: the badge pops, "+1 counter" floats off
      case 'counter':
        if (e.card) {
          const el = tableOf(e.card)
          word(el, '+1 COUNTER', { size: 15, delay: 100, tone: 'card', dy: -30, hold: 500 })
        }
        break
      // M12 · Accelerate: the card zooms onto the table, ZOOM!
      case 'accelerate': {
        if (!e.card) break
        const el = tableOf(e.card)
        kick(el?.firstElementChild as HTMLElement, 'zoom', 260, 120, 'out')
        word(el, 'ZOOM!', { size: 30, delay: 300, hold: 700, dy: -40 })
        break
      }
      // M13 · Mimic: COPY! on the Mimic card
      case 'mimic':
        if (e.card) word(tableOf(e.card), 'COPY!', { size: 22, delay: 440, hold: 700 })
        break
      // M14 · Rampage: RAMPAGE!, the burst shakes
      case 'rampage':
        word(e.card ? tableOf(e.card) : null, 'RAMPAGE!', { size: 30, delay: 260, hold: 800, dy: -36 })
        kick(q('[data-dc="burst"]'), 'shake', 300, 260, 'shake')
        break
      // M15 · Conquer: each Conquer card stamps CONQUER!, 120 apart
      case 'conquer':
        if (e.card) word(tableOf(e.card) ?? q('[data-dc="superVillain"]'), 'CONQUER!', { size: 20, delay: 120 * conquer++, tone: 'stamp', hold: 800 })
        break
      // M17 · Mutate both: BOTH!
      case 'mutate':
        if (e.note === 'both' && e.card) word(tableOf(e.card), 'BOTH!', { size: 26, delay: 200, hold: 700 })
        break
    }
  }
}

/** M1 · the Backstories dealt: DEALT! over the first turn's screen. */
export function playDealt() {
  word(q('[data-dc="table"]') ?? q('[data-dc="page"]'), 'DEALT!', { size: 54, delay: 480, hold: 900 })
}

/** M15 · Hush unlocked: the padlock's shackle swings open, a gold flash on the tile. */
export function playUnlocked() {
  const el = q('[data-dc="superVillain"]')
  kick(el, 'press', 300, 0, 'out')
  word(el, 'UNLOCKED!', { size: 20, delay: 0, hold: 700 })
}
