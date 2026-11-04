// The Rework's own beats (design_handoff_rework/README.md §7, design/Rework Motion.html: every row of each beat's timing
// table), played over the DC game's motion layer. The DC beats still fly the cards (a play, a buy, a draw, a refill, a
// reveal, an attack, a Weakness gained); these add the Rework's moments around them, from the log entries this phone
// hasn't shown: they kick one of motion-rework.css's keyframes on an element already on screen, or lay a piece (a word,
// a tag, a puff, a card back, speed lines) over it for its beat. Timings are at 1× (the layer plays them at PACE); under
// reduced motion the CSS turns every one into a 150 fade, decoration (rw-deco) is dropped, words still appear.
// Beats that start from a tap on this phone (M7's sweep, M18's pass, M19's card call) are drawn by their screens.
import type { DcState } from '../../../types/dc'
import { kickEl } from '../motion/anchors'
import type { Ease } from '../motion/anchors'
import { PACE } from '../motion/timing'
import { baseId } from '../../../utils/dcLogic'
import { rwSources } from '../../../data/dcRwCards'
import { dcCard } from '../../../data/dcCards'

type Entry = DcState['log'][number]
type Vars = Record<string, string | number>

const q = (sel: string) => document.querySelector<HTMLElement>(sel)
const qa = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)]
const esc = (s: string) => (typeof window.CSS?.escape === 'function' ? CSS.escape(s) : s)
/** The table mini of an instance (its key is inst@i). */
const tableOf = (inst: string) => q(`[data-dc^="table:${esc(inst)}@"]`)
const faceIn = (el: HTMLElement | null) => (el?.firstElementChild as HTMLElement | null) ?? null
const BURST = '[data-dc="burst"]'

/** The layer pieces go on: beside the ghosts, so they share the motion layer's speed (--dc-speed) and reduced scope. */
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

type At = HTMLElement | DOMRect | null | undefined
const rectOf = (at: At) => (!at ? null : at instanceof HTMLElement ? at.getBoundingClientRect() : at)

/** Lay `el` over `at` (its centre, or its box with `cover`) for `life` ms, then take it away. */
function place(at: At, el: HTMLElement, life: number, o: { cover?: boolean; dy?: number; dx?: number } = {}) {
  const l = layer(), r = rectOf(at)
  if (!l || !r) return null
  const base = l.getBoundingClientRect()
  const wrap = document.createElement('div')
  Object.assign(wrap.style, o.cover
    ? { position: 'absolute', left: r.left - base.left + 'px', top: r.top - base.top + 'px', width: r.width + 'px', height: r.height + 'px' }
    : { position: 'absolute', left: r.left - base.left + r.width / 2 + (o.dx ?? 0) + 'px', top: r.top - base.top + r.height / 2 + (o.dy ?? 0) + 'px', transform: 'translate(-50%,-50%)' })
  wrap.appendChild(el)
  l.appendChild(wrap)
  window.setTimeout(() => wrap.remove(), life * PACE)
  return wrap
}

/** Animate `el` with one of motion-rework.css's keyframes (rw-<kf>), restarting it. */
function anim(el: HTMLElement | null | undefined, kf: string, d: number, t = 0, ease: Ease = 'out', vars: Vars = {}, cls = '') {
  if (!el) return
  ;[...el.classList].filter(c => c.startsWith('rw-') && c !== 'rw-cell' && c !== 'rw-deco' && c !== 'rw-out').forEach(c => el.classList.remove(c))
  kickEl(el, 'x', d, t, ease, vars)
  el.classList.remove('dc-x')
  el.classList.add('rw-' + kf)
  if (cls) cls.split(' ').forEach(c => el.classList.add(c))
}

const css = (el: HTMLElement, st: Partial<CSSStyleDeclaration>) => { Object.assign(el.style, st); return el }

/** A word slammed over `at`: gold with an ink stroke by default; `stamp`: the stamp's red, boxed; `card`: card colour.
 *  `float`: drifts up and fades (rwFloat) instead of slamming. */
export function word(at: At, text: string, o: { size?: number; delay?: number; hold?: number; tone?: 'gold' | 'stamp' | 'card'; dy?: number; dx?: number; float?: boolean; sink?: number } = {}) {
  const size = o.size ?? 30
  const el = document.createElement('div')
  el.textContent = text
  const tone = o.tone ?? 'gold'
  css(el, {
    fontFamily: "'Bangers', system-ui", fontSize: size + 'px', lineHeight: '1', whiteSpace: 'nowrap', letterSpacing: '.03em',
    ...(tone === 'stamp'
      ? { color: '#b30006', border: '3px solid #b30006', borderRadius: '4px', padding: '2px 8px 0', background: 'rgba(248,245,236,.75)' }
      : { color: tone === 'card' ? '#f8f5ec' : '#f4cd4b', WebkitTextStroke: (size >= 40 ? 2 : 1.5) + 'px #1a1b2b', textShadow: '3px 3px 0 #1a1b2b', paintOrder: 'stroke fill' }),
  } as Partial<CSSStyleDeclaration>)
  const delay = o.delay ?? 0, hold = o.hold ?? 900
  anim(el, o.float ? 'float' : 'slam', o.float ? 600 : 220, delay, o.float ? 'out' : 'snap')
  const out = o.sink ? 200 : 150
  place(at, el, delay + (o.float ? 600 : 220 + hold + out), { dy: o.dy, dx: o.dx })
  // at the end of its hold it fades away (NEW PACK! sinks, 200); a floating word has faded already
  if (!o.float) window.setTimeout(() => { anim(el, 'fade-out', out, 0, 'in', {}, 'rw-out'); el.style.animationFillMode = 'forwards' }, (delay + 220 + hold) * PACE)
}

/** A bonus tag ("+1 · DRAW 1") flying from `from` to `to` (rwTag), 320 Out. */
function tag(from: At, to: At, text: string, delay: number) {
  const a = rectOf(from), b = rectOf(to)
  if (!a || !b) return
  const el = document.createElement('div')
  el.textContent = text
  css(el, { fontFamily: "'Barlow Condensed', system-ui", fontWeight: '800', fontSize: '15px', lineHeight: '1', padding: '3px 6px', background: '#f4cd4b', color: '#1a1b2b',
    border: '2px solid #1a1b2b', borderRadius: '3px', whiteSpace: 'nowrap', boxShadow: '2px 2px 0 #1a1b2b' })
  anim(el, 'tag', 320, delay, 'out', { '--tx': b.left + b.width / 2 - (a.left + a.width / 2) + 'px', '--ty': b.top + b.height / 2 - (a.top + a.height / 2) + 'px' }, 'rw-out')
  place(a, el, delay + 320)
}

/** A flash over a card's face: cobalt (a flip), gold (Mimic's pick, a lock opening). */
function flash(at: At, colour: string, d: number, t: number) {
  const el = css(document.createElement('div'), { position: 'absolute', inset: '0', background: colour, borderRadius: '6px', mixBlendMode: 'screen' })
  el.classList.add('rw-deco')
  anim(el, 'flash', d, t, 'linear')
  place(at, el, t + d, { cover: true })
}

/** An ink puff behind a card (a flip back). */
function puff(at: At, t: number) {
  const r = rectOf(at)
  if (!r) return
  const s = Math.max(r.width, r.height) * 1.1
  const el = css(document.createElement('div'), { width: s + 'px', height: s + 'px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(26,27,43,.85) 30%, rgba(26,27,43,0) 70%)' })
  el.classList.add('rw-deco')
  anim(el, 'puff', 360, t, 'out')
  place(r, el, t + 360)
}

/** Speed lines streaking out of `at` (Accelerate): five, each its own length. */
function lines(at: At, t: number) {
  const box = css(document.createElement('div'), { position: 'relative', width: '120px', height: '40px' })
  box.classList.add('rw-deco')
  for (let i = 0; i < 5; i++) {
    const ln = css(document.createElement('i'), { position: 'absolute', left: '0', top: 4 + i * 8 + 'px', width: 60 + (i % 3) * 25 + 'px', height: '2.5px', background: '#f4cd4b', transformOrigin: 'left center', borderRadius: '2px' })
    anim(ln, 'lines', 240, t + i * 20, 'out')
    box.appendChild(ln)
  }
  place(at, box, t + 340, { dx: 60 })
}

/** A face-down card over a Pack cell that turns away (rwFlipHalfA) to show the cell (M6's flip, two halves). */
function backOver(cell: HTMLElement, t: number) {
  const el = css(document.createElement('div'), { position: 'absolute', inset: '0', borderRadius: '6px', border: '2px solid #1a1b2b', boxSizing: 'border-box',
    background: '#141d5e', backgroundImage: 'repeating-linear-gradient(45deg, rgba(201,205,224,.16) 0 1.5px, transparent 1.5px 6px)' })
  anim(el, 'flip-half-a', 140, t, 'in')
  el.style.animationFillMode = 'forwards'
  place(cell, el, t + 160, { cover: true })
}

/** The padlock's shackle swinging open over the Super-Villain tile (M15). */
function shackle(at: At) {
  const el = document.createElement('div')
  el.innerHTML = '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M6 10.5h12v11H6Z" fill="#1a1b2b" stroke="#f8f5ec" stroke-width="2" stroke-linejoin="round"/><path class="s" d="M8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5" fill="none" stroke="#f8f5ec" stroke-width="2.4" stroke-linecap="round"/></svg>'
  const s = el.querySelector<SVGElement>('.s') as unknown as HTMLElement
  css(s, { transformBox: 'fill-box', transformOrigin: 'right bottom' } as Partial<CSSStyleDeclaration>)
  anim(s, 'shackle', 180, 0, 'snap')
  s.style.animationFillMode = 'forwards'
  place(at, el, 900, { dx: 30 })
}

const fxShort = (note?: string) => (note ?? '').replace(/ Power/g, '').replace(/, Draw (\d+)/, ' · DRAW $1').replace(/^Draw (\d+)/, 'DRAW $1').toUpperCase()

/** Play the Rework's beats for these new entries. `me`: this phone's player. */
export function playRwBeats(st: DcState, me: string, fresh: Entry[]) {
  if (!fresh.length) return
  let conquer = 0, mutateTags = 0
  const turnPid = st.turn?.pid
  const ownLocations = turnPid ? st.players[turnPid]?.locations ?? [] : []
  let kept = 0
  for (const e of fresh) {
    switch (e.kind) {
      case 'play': {
        if (!e.card || turnPid !== e.by) break
        // M9 · a kept Deployed card drops from its chip onto the table and plays again, 120 apart
        if (ownLocations.includes(e.card) && dcCard(baseId(e.card)).rw?.deploy) anim(faceIn(tableOf(e.card)), 'drop', 300, 240 + 120 * kept++, 'out')
        // M2 · a source lit: its coin on the wheel rings and pops; the note line says it; the Pack's matching prices
        // strike their printed cost in; matched pips get their gold ring, 40 apart
        const srcs = rwSources(dcCard(baseId(e.card)))
        for (const s of srcs) for (const el of qa(`[data-rw="wheel:${s}"]`)) anim(el, 'ring', 260, 380, 'snap')
        if (srcs.length) anim(q('[data-rw="note"]'), 'fade', 150, 420, 'out')
        qa('[data-rw="struck"]').forEach(el => anim(el, 'strike', 160, 640, 'out'))
        qa('[data-rw="pip-lit"]').forEach((el, i) => anim(el, 'ring', 160, 700 + i * 40, 'snap'))
        break
      }
      // M3 · the flip: the table card lifts, turns, its back turns in and settles; a cobalt flash; FLIPPED! (and 30 ms of
      // haptic); the toast drops in (its own component)
      case 'transform': {
        if (!e.to || !e.card) break
        const el = tableOf(`${e.to}#${e.card.split('#')[1]}`)
        anim(faceIn(el), 'turn-b', 260, 560, 'out')
        flash(el, '#2337a8', 300, 560)
        word(el, 'FLIPPED!', { size: 22, delay: 780, tone: 'stamp', hold: 700 })
        if (e.by === me) window.setTimeout(() => { try { navigator.vibrate?.(30) } catch { /* none */ } }, 780 * PACE)
        break
      }
      // M4 · flipped back: the front turns in the other way, an ink puff behind it, FLIPPED BACK in card colour; off
      // the table (a discard pile), it plays on the owner's seat
      case 'revert': {
        if (!e.to || !e.card) break
        const el = tableOf(`${e.to}#${e.card.split('#')[1]}`) ?? q(`[data-dc="seat:${esc(e.by)}"]`)
        puff(el, 200)
        anim(faceIn(el), 'turn-back-b', 240, 200, 'out')
        word(el, 'FLIPPED BACK', { size: 18, delay: 440, tone: 'card', hold: 700 })
        break
      }
      // M5 · bought: the dashed gap fades in and stays; the Pack's count ticks (the DC beat flies the copy and stamps)
      case 'buy':
        if (e.from === 'lineUp' && e.slot !== undefined) anim(q(`[data-dc="lineUp:${e.slot}"]`), 'fade', 200, 400, 'out')
        break
      // M6 · a new Pack (every phone): NEW PACK! slams; each card leaves the deck counter face down in reading order
      // (120 + 90 n), flips face up in two halves (+260), and NEW PACK! sinks (+1100)
      case 'refill': {
        const slots = e.slots ?? []
        if (!slots.length || slots.length < st.lineUp.length) break
        const deck = rectOf(q('[data-dc="mainDeck"]'))
        slots.forEach((s, i) => {
          const cell = q(`[data-dc="lineUp:${s}"]`)
          if (!cell) return
          const r = cell.getBoundingClientRect()
          const from = deck ? { '--dx': deck.left - r.left + 'px', '--dy': deck.top - r.top + 'px' } : { '--dx': '0px', '--dy': '-40px' }
          const t = 120 + 90 * i
          anim(cell, 'deal-in', 260, t, 'out', from)
          window.setTimeout(() => { backOver(cell, 0); anim(faceIn(cell), 'flip-half-b', 140, 140, 'out') }, (t + 260) * PACE)
        })
        const grid = q('[data-dc="lineUp:0"]')?.parentElement ?? null
        word(grid, 'NEW PACK!', { size: 46, hold: 1100 - 220, sink: 200 })
        break
      }
      // M8 · a Ritual set aside: the card shrinks into its chip (the chip pulses), the hourglass turns half
      case 'ritual':
        if (e.card) {
          const chip = q(`[data-dc="location:${esc(baseId(e.card))}"]`)
          anim(chip, 'chip-pulse', 380, 0, 'in')
          anim(chip?.querySelector<HTMLElement>('[data-rw="hourglass"]'), 'hour', 300, 380, 'out')
        }
        break
      // M8 · a Ritual resolved at the start of the turn: RITUAL!, its bonus tag flies to the Power
      case 'discard':
        if (e.note === 'Ritual resolved' && e.card) {
          const at = e.by === me ? q(BURST) ?? q('[data-dc="page"]') : q(`[data-dc="seat:${esc(e.by)}"]`)
          word(at, 'RITUAL!', { size: 26, delay: 200 })
          const bonus = dcCard(baseId(e.card)).rw?.ritual
          if (bonus?.length && e.by === me) tag(q('[data-dc="page"]'), q(BURST), fxShort(bonus.map(f => (f.op === 'power' ? `+${f.n} Power` : f.op === 'draw' ? `Draw ${f.n}` : '')).filter(Boolean).join(', ')), 420)
        }
        break
      // M10 · a Mod attached: it tucks under the Equipment, CLICK!, its tab slides out
      case 'mod':
        if (e.to) {
          const el = q(`[data-dc^="table:${esc(e.to)}#"]`)
          anim(faceIn(el), 'tuck', 360, 0, 'out')
          word(el, 'CLICK!', { size: 22, delay: 300, hold: 600 })
          anim(el?.querySelector<HTMLElement>('[data-rw="modTab"]'), 'drop', 200, 360, 'out')
        }
        break
      // M11 · a Training counter: the badge's chevrons pop 1.3 → 1, "+1 counter" floats off
      case 'counter':
        if (e.card) {
          const el = tableOf(e.card)
          anim(el?.querySelector<HTMLElement>('[data-rw="trn"]'), 'chev', 200, 0, 'snap')
          word(el, '+1 COUNTER', { size: 15, delay: 100, tone: 'card', dy: -30, float: true })
        }
        break
      // M12 · Accelerate: speed lines from the deck counter, the top card shoots onto the table, ZOOM!
      case 'accelerate': {
        lines(q('[data-dc="deck"]') ?? q(BURST), 0)
        if (!e.card) break
        const el = tableOf(e.card)
        anim(faceIn(el), 'zoom', 260, 120, 'out')
        word(el, 'ZOOM!', { size: 30, delay: 300, hold: 700, dy: -40 })
        break
      }
      // M13 · Mimic: the chosen Pack card flashes gold, a dashed copy of its text flies to the Mimic card, COPY!
      case 'mimic': {
        if (!e.card) break
        const target = tableOf(e.card)
        const slot = e.to ? qa('[data-dc^="lineUp:"]').find(x => x.getAttribute('aria-label') === dcCard(e.to!).name) ?? null : null
        if (slot) {
          flash(slot, '#f4cd4b', 200, 0)
          const a = slot.getBoundingClientRect(), b = rectOf(target)
          const ghost = css(document.createElement('div'), { width: a.width + 'px', height: a.height + 'px', border: '2.5px dashed #f4cd4b', borderRadius: '6px', background: 'rgba(26,27,43,.4)' })
          if (b) anim(ghost, 'ghost', 360, 120, 'out', { '--tx': b.left - a.left + 'px', '--ty': b.top - a.top + 'px' }, 'rw-out')
          place(a, ghost, 480, { cover: true })
        }
        word(target, 'COPY!', { size: 22, delay: 440, hold: 700 })
        break
      }
      // M14 · Rampage: its meter fills to X and turns gold ✓; RAMPAGE! slams, the burst shakes; its bonus tag flies to the burst
      case 'rampage': {
        const el = e.card ? tableOf(e.card) : null
        anim(el?.querySelector<HTMLElement>('[data-rw="meterFill"]'), 'fill', 240, 0, 'out', { '--f0': 0.4 })
        anim(el?.querySelector<HTMLElement>('[data-rw="meter"]'), 'fade', 120, 240, 'linear')
        word(el, 'RAMPAGE!', { size: 30, delay: 260, hold: 800, dy: -36 })
        anim(q(BURST), 'shake', 300, 260, 'shake')
        if (e.note) tag(el, q(BURST), fxShort(e.note), 480)
        break
      }
      // M15 · Conquer, after KA-BOOM (the DC defeat beat): each Conquer card stamps CONQUER! 120 apart, its tag to the burst
      case 'conquer': {
        const el = e.card ? tableOf(e.card) : null
        const t = 1100 + 120 * conquer++
        word(el ?? q('[data-dc="superVillain"]'), 'CONQUER!', { size: 20, delay: t, tone: 'stamp', hold: 800 })
        if (e.note) tag(el ?? q('[data-dc="superVillain"]'), q(BURST), fxShort(e.note), t + 180)
        break
      }
      // M16 · Corrupt: the Weakness drops in with UGH and a puff (the DC beat); the bonus tag goes where it lands
      case 'corrupt':
        if (e.note) tag(e.card ? tableOf(e.card) : q('[data-dc="page"]'), /draw/i.test(e.note) ? q('[data-dc="deck"]') ?? q(BURST) : q(BURST), fxShort(e.note), 800)
        break
      // M17 · Mutate both: BOTH! slams; the two bonus tags fly one after the other
      case 'mutate':
        if (e.note === 'both' && e.card) {
          const el = tableOf(e.card)
          word(el, 'BOTH!', { size: 26, delay: 200, hold: 700 })
          const fx = dcCard(baseId(e.card)).rw?.fx.find(f => f.op === 'mutate') as { a: { op: string; n?: number }[]; b: { op: string; n?: number }[] } | undefined
          const lab = (l: { op: string; n?: number }[]) => l.map(f => (f.op === 'power' ? `+${f.n}` : f.op === 'draw' ? `DRAW ${f.n}` : '')).filter(Boolean).join(' · ')
          if (fx) { tag(el, q(BURST), 'A ' + lab(fx.a), 420 + 120 * mutateTags++); tag(el, q(BURST), 'B ' + lab(fx.b), 420 + 120 * mutateTags++) }
        }
        break
    }
  }
}

/** M1 · the Backstories dealt (the last player keeps; the first turn begins on every phone): rays fade in and turn 8°
 *  once, DEALT! slams, the hand fans in, 50 apart. */
export function playDealt() {
  const page = q('[data-dc="page"]')
  const rays = css(document.createElement('div'), { position: 'absolute', inset: '-30%', background: 'repeating-conic-gradient(from -4deg, rgba(35,55,168,.35) 0deg 8deg, rgba(20,29,94,.35) 8deg 16deg)' })
  rays.classList.add('rw-deco')
  anim(rays, 'fade', 900, 0, 'linear')
  const wrapAt = page ? page.getBoundingClientRect() : null
  if (wrapAt) { const w = place(wrapAt, rays, 1600, { cover: true }); if (w) w.style.overflow = 'hidden' }
  word(q('[data-dc="table"]') ?? page, 'DEALT!', { size: 54, delay: 480, hold: 900 })
  qa('[data-dc^="hand:"]').forEach((el, i) => anim(el, 'deal-in', 240, 700 + 50 * i, 'out', { '--dx': '0px', '--dy': '60px' }))
}

/** M15 · Hush unlocked: the shackle swings open, a gold flash on the tile, its action turns to DEFEAT / +N. */
export function playUnlocked() {
  const el = q('[data-dc="superVillain"]')
  shackle(el)
  flash(el, '#f4cd4b', 300, 0)
  anim(el, 'press', 150, 180, 'out')
  word(el, 'UNLOCKED!', { size: 20, delay: 180, hold: 700 })
}

/** M7 · clearing the Pack, on your phone before the write: each card left sweeps to the main deck's bottom in reading
 *  order (260 In at 120 + 60 n), the gaps fade out after. Returns how long it takes (ms at 1×); then M6 plays. */
export function playClearSweep(): number {
  const deck = rectOf(q('[data-dc="mainDeck"]'))
  const cells = qa('[data-dc^="lineUp:"]')
  let n = 0
  for (const cell of cells) {
    const r = cell.getBoundingClientRect()
    if (cell.getAttribute('role') === 'button') {
      anim(cell, 'sweep', 260, 120 + 60 * n++, 'in', deck ? { '--dx': deck.left - r.left + 'px', '--dy': deck.top - r.top + 'px' } : { '--dx': '0px', '--dy': '200px' }, 'rw-out')
      cell.style.animationFillMode = 'forwards'
    }
  }
  const end = 120 + 60 * Math.max(0, n - 1) + 260
  for (const cell of cells) if (cell.getAttribute('role') !== 'button') { anim(cell, 'fade-out', 150, end, 'linear', {}, 'rw-out'); cell.style.animationFillMode = 'forwards' }
  return end + 150
}

/** A copy of each of these elements as drawn now, with its box: for a beat that plays after they're gone (M18). */
export function keepCopies(els: HTMLElement[]) {
  return els.map(el => {
    const k = el.cloneNode(true) as HTMLElement
    k.removeAttribute('data-dc')
    k.querySelectorAll('[data-dc]').forEach(x => x.removeAttribute('data-dc'))
    return { rect: el.getBoundingClientRect(), copy: k }
  })
}

/** M18 · the draft pass: your two unkept cards slide off toward the left neighbour's seat (320 In). */
export function playPassOut(cards: { rect: DOMRect; copy: HTMLElement }[], toward: string) {
  const seat = rectOf(q(`[data-dc="seat:${esc(toward)}"]`))
  for (const c of cards) {
    css(c.copy, { width: c.rect.width + 'px', height: c.rect.height + 'px' })
    const wrap = css(document.createElement('div'), { width: c.rect.width + 'px', height: c.rect.height + 'px' })
    wrap.appendChild(c.copy)
    anim(wrap, seat ? 'ghost' : 'pass-out', 320, 0, 'in', seat ? { '--tx': seat.left - c.rect.left + 'px', '--ty': seat.top - c.rect.top + 'px' } : {}, 'rw-out')
    wrap.style.animationFillMode = 'forwards'
    place(c.rect, wrap, 340, { cover: true })
  }
}
