// The Wingspan Pocket look gallery at /#/wingspan-looks: each look as a live miniature (the local table in an iframe at
// phone size, scaled down), side by side and scrollable, with what each look is and a button that saves it and opens
// the lobby in it. Tapping a miniature opens the full local table in that look and remembers it too.
import { useState } from 'react'
import { LOOK_IDS, LOOKS, setLook, useWsLook } from '../components/wingspan/looks'
import type { LookId } from '../components/wingspan/looks'

const PHONE_W = 390
const PHONE_H = 844
const SCALE = 0.56

const ABOUT: Record<LookId, { feel: string; points: string[] }> = {
  pokedex: { feel: 'The baseline: a handheld scanner.', points: ['Dark teal glass with a red shell', 'Dot-matrix numerals and scanlines', 'Cards are glass tiles with the art bleeding off the bottom'] },
  notebook: { feel: 'A trainer’s field notes.', points: ['Cream paper, blue grid, one red pen', 'Cards are tilted polaroids with washi tape', 'Hand-written names, stamped tags and sticker seats'] },
  menu: { feel: 'A classic handheld RPG menu.', points: ['Cream dialog boxes, pixel type, a ▶ cursor', 'HP-bar meters for eggs and XP', 'Boxed portrait tags for the seats'] },
  holo: { feel: 'Holographic trading cards.', points: ['Violet foil with gold bevels', 'Rarity stars that follow a card’s points', 'Glossy pills and a gold winner’s edge'] },
  neon: { feel: 'A hacker arcade at night.', points: ['Magenta, cyan and acid-yellow neon tubes', 'Notched angular cards, glitch-split titles', 'Hex-stamped type chips, outlined neon slabs'] },
  woodblock: { feel: 'A quiet ukiyo-e print.', points: ['Washi paper, indigo and vermilion, black key-lines', 'Wave bands, title cartouches, red hanko seals', 'Brush display type over a calm serif'] },
  meadow: { feel: 'A soft watercolour meadow.', points: ['Painted pastels with paper grain, no hard lines', 'Cloud cards that bob when picked', 'Grass and flower sprigs, leaf-framed seats'] },
  comic: { feel: 'Loud pop-art comic panels.', points: ['Halftone dots, thick outlines, flat primaries', 'Caption-box names and burst point badges', 'Skewed sticker buttons with hard shadows'] },
  swiss: { feel: 'Calm International Style.', points: ['Paper, black and one orange-red, a visible grid', 'Huge numerals, tiny tracked labels, no shadows', 'Black bar buttons, an orange bar for the turn'] },
}

function Frame({ id, base }: { id: LookId; base: string }) {
  const [ready, setReady] = useState(false)
  const L = LOOKS[id]
  return (
    <>
      <iframe title={`${L.name} preview`} src={`${base}#/wingspan-table/play?look=${id}&preview=1`} tabIndex={-1} onLoad={() => setReady(true)}
        style={{ width: PHONE_W, height: PHONE_H, border: 0, transform: `scale(${SCALE})`, transformOrigin: '0 0', pointerEvents: 'none', background: L.c.glass, opacity: ready ? 1 : 0 }} />
      {!ready && (
        <div role="status" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: L.c.glass, color: L.c.ink, fontSize: 13, fontWeight: 700 }}>
          Loading {L.name}…
        </div>
      )}
    </>
  )
}

export default function WingspanLooks() {
  const cur = useWsLook()
  const base = `${window.location.pathname}${window.location.search}`
  const use = (id: LookId) => { setLook(id); window.location.hash = `#/wingspan-table?look=${id}` }
  return (
    <div style={{ position: 'fixed', inset: 0, overflowY: 'auto', background: '#101114', color: '#F3F1EA', fontFamily: "'Figtree', system-ui, sans-serif", padding: '20px 0 28px', boxSizing: 'border-box' }}>
      <div style={{ padding: '0 16px 12px' }}>
        <div style={{ fontSize: 22, fontWeight: 800 }}>Wingspan Pocket looks</div>
        <div style={{ fontSize: 13, color: '#CFCABD', marginTop: 4 }}>Tap a miniature to open the full local table in that look, or use the button under it. The look you pick is kept for the real game too. Current: <b>{cur.name}</b>.</div>
      </div>
      <div style={{ display: 'flex', gap: 16, overflowX: 'auto', padding: '4px 16px 8px', scrollSnapType: 'x proximity', alignItems: 'flex-start' }}>
        {LOOK_IDS.map(id => {
          const L = LOOKS[id]
          const A = ABOUT[id]
          return (
            <div key={id} style={{ flex: 'none', width: PHONE_W * SCALE + 16, scrollSnapAlign: 'start', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <a href={`#/wingspan-table/play?look=${id}`} aria-label={`Open the table in the ${L.name} look`} style={{ textDecoration: 'none', color: 'inherit' }}>
                <div style={{ width: PHONE_W * SCALE + 16, height: PHONE_H * SCALE + 16, boxSizing: 'border-box', padding: 8, borderRadius: 26, background: '#000', border: `2px solid ${id === cur.id ? '#fff' : '#3a3a42'}` }}>
                  <div style={{ width: PHONE_W * SCALE, height: PHONE_H * SCALE, borderRadius: 18, overflow: 'hidden', position: 'relative' }}>
                    <Frame id={id} base={base} />
                  </div>
                </div>
              </a>
              <div style={{ fontSize: 17, fontWeight: 800 }}>{L.name}{id === cur.id ? ' · current' : ''}</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#E4DFD0' }}>{A.feel}</div>
              <div style={{ fontSize: 12.5, lineHeight: 1.3, color: '#CFCABD' }}>{L.blurb}</div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, lineHeight: 1.4, color: '#CFCABD' }}>
                {A.points.map(t => <li key={t}>{t}</li>)}
              </ul>
              <button type="button" onClick={() => use(id)}
                style={{ appearance: 'none', minHeight: 44, borderRadius: 10, border: '2px solid #fff', background: id === cur.id ? '#fff' : 'transparent', color: id === cur.id ? '#101114' : '#fff', fontWeight: 800, fontSize: 14, cursor: 'pointer' }}>Use this look</button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
