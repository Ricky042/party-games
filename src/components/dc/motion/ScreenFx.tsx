// A way in and a way out for the screens drawn over the game outside the motion layer (the news sheet, NOT A SCRATCH!, the
// shown cards, the turn recap). Without it they appeared and vanished in one frame, and two in a row (a NOT A SCRATCH!
// then the news, one shown screen then the next) simply swapped. The way in is a short rise and fade; the way out keeps a
// copy of what was on screen, with its animations stopped, and fades it down over what is beneath. A new `key` on the
// same spot does both at once, so one screen turns into the next.
import { useLayoutEffect, useRef } from 'react'
import { ms, prefersReduced } from './timing'

const IN = 280, OUT = 220

export function ScreenFx({ children, fade, enter = true }: { children: React.ReactNode; fade?: boolean; enter?: boolean }) {
  const wrap = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const born = Date.now()
    const box = wrap.current
    const first = box?.firstElementChild as HTMLElement | null
    if (enter && first?.animate) {
      const reduced = prefersReduced() || !!fade
      first.style.willChange = 'transform, opacity'
      first.animate(
        reduced ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(22px)' }, { opacity: 1, transform: 'none' }],
        { duration: ms(reduced ? 120 : IN), easing: 'cubic-bezier(.2,.8,.2,1)' },
      )
    }
    return () => {
      // development's double mount runs this at once: nothing was seen, so nothing leaves
      if (Date.now() - born < 150) return
      const el = box?.firstElementChild as HTMLElement | null
      if (el) leave(el, !!fade)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return <div ref={wrap} style={{ display: 'contents' }}>{children}</div>
}

/** A still copy of `el`, fixed where it was, fading down; gone after. */
function leave(el: HTMLElement, fade: boolean) {
  const r = el.getBoundingClientRect()
  if (r.width < 2 || r.height < 2 || !el.animate) return
  const g = el.cloneNode(true) as HTMLElement
  // the motion layer and the news queue look the page over by these; the copy must not be taken for the screen
  for (const n of [g, ...g.querySelectorAll<HTMLElement>('*')]) {
    for (const a of [...n.attributes]) if (a.name.startsWith('data-dc')) n.removeAttribute(a.name)
    n.removeAttribute('id')
  }
  g.classList.add('dc-ghost')
  const z = getComputedStyle(el).zIndex
  Object.assign(g.style, {
    position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', right: 'auto', bottom: 'auto',
    margin: '0', pointerEvents: 'none', zIndex: z === 'auto' ? '59' : z,
  })
  document.body.appendChild(g)
  const reduced = prefersReduced() || fade
  const a = g.animate(
    reduced ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(14px)' }],
    { duration: ms(reduced ? 120 : OUT), easing: 'ease-in', fill: 'forwards' },
  )
  const done = () => g.remove()
  a.onfinish = done
  a.oncancel = done
  window.setTimeout(done, ms(OUT) + 400)
}
