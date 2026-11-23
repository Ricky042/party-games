import { useEffect, useState } from 'react'

/** /#/viewport: prints what this phone reports about its screen, for chasing layouts that hide under system bars. */
export default function ViewportProbe() {
  const [, tick] = useState(0)
  useEffect(() => {
    const on = () => tick(n => n + 1)
    window.addEventListener('resize', on)
    window.visualViewport?.addEventListener('resize', on)
    const id = window.setInterval(on, 1000)
    return () => {
      window.removeEventListener('resize', on)
      window.visualViewport?.removeEventListener('resize', on)
      window.clearInterval(id)
    }
  }, [])

  const probe = (css: string) => {
    const el = document.createElement('div')
    el.style.cssText = `position:fixed;visibility:hidden;pointer-events:none;${css}`
    document.body.appendChild(el)
    const h = el.getBoundingClientRect().height
    el.remove()
    return Math.round(h)
  }
  const envProbe = (side: string) => {
    const el = document.createElement('div')
    el.style.cssText = `position:fixed;visibility:hidden;padding-${side}:env(safe-area-inset-${side},0px)`
    document.body.appendChild(el)
    const v = parseFloat(getComputedStyle(el).getPropertyValue(`padding-${side}`)) || 0
    el.remove()
    return v
  }
  const root = getComputedStyle(document.documentElement)
  const rows: [string, string | number][] = [
    ['build', 'probe v1'],
    ['innerHeight', window.innerHeight],
    ['innerWidth', window.innerWidth],
    ['visualViewport h', Math.round(window.visualViewport?.height ?? 0)],
    ['documentElement clientHeight', document.documentElement.clientHeight],
    ['screen h / w', `${window.screen.height} / ${window.screen.width}`],
    ['100vh', probe('top:0;height:100vh')],
    ['100dvh', probe('top:0;height:100dvh')],
    ['100svh', probe('top:0;height:100svh')],
    ['100lvh', probe('top:0;height:100lvh')],
    ['fixed inset:0', probe('inset:0')],
    ['--pg-app-h', root.getPropertyValue('--pg-app-h') || '(none)'],
    ['safe top / bottom', `${envProbe('top')} / ${envProbe('bottom')}`],
    ['standalone', String(window.matchMedia('(display-mode: standalone)').matches)],
    ['devicePixelRatio', window.devicePixelRatio],
    ['scrollY', Math.round(window.scrollY)],
    ['userAgent', navigator.userAgent],
  ]
  return (
    <div style={{ minHeight: '100vh', background: '#fff', color: '#000', padding: 16, font: '15px/1.5 monospace' }}>
      <h2 style={{ margin: '0 0 8px' }}>Viewport probe</h2>
      {rows.map(([k, v]) => (
        <div key={k} style={{ borderBottom: '1px solid #ddd', padding: '2px 0', wordBreak: 'break-all' }}>
          <b>{k}:</b> {v}
        </div>
      ))}
      <div style={{ height: 40, marginTop: 12, background: 'red', color: '#fff', textAlign: 'center' }}>bottom marker (scroll down if needed)</div>
    </div>
  )
}
