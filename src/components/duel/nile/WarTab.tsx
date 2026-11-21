// The War tab: the military track as the mockup's war page (`warT`, from gen/kit.js): the dark road lit with glowing
// marker lines between the two walled capitals, camps with tents, flags and fires on either bank, thorn and ember
// silhouettes, the coin tokens on the road ("taken" once gone) and a "+4 / 5 TO CONQUEST" pill at the pawn. The mockup
// reads one global `S`; it is set from the real pawn, tokens and names before each draw. The pawn itself stays the
// app's own element (its walk is `pg-7w-pawn2`, the lost token's flight `pg-7w-token`), over the drawing.
import { memo, useId, useMemo } from 'react'
import type { CSSProperties } from 'react'
import { roadT, warWords } from './plan'
import { S, nxy, seed, setWar, warT } from './gen/kit.js'

/** A point on the road for a step -9…9 (positive towards their capital) in a W × H place. */
export const roadAt = (W: number, H: number, d: number): { x: number; y: number } => {
  const [x, y] = nxy(W, H, roadT(d))
  return { x, y }
}

/** The war page's drawing as an SVG string, for this pawn, the tokens still on the road and their name. */
export function warSvg(W: number, H: number, pawn: number, tokens: { at: number }[], theirName: string, prefix: string): string {
  seed(prefix)
  S.war = Math.max(-9, Math.min(9, pawn))
  S.opp.name = theirName
  // the game's tokens sit where the pawn collects them (±3, ±6); the mockup keys a token by the step before it
  setWar(tokens.map(t => ({ ...t, at: t.at - Math.sign(t.at) })), true)
  return warT(W, H, 'pass').replace('<svg viewBox', `<svg width="${W}" height="${H}" style="display:block;overflow:visible" viewBox`)
}

export const WarTab = memo(function WarTab({ W, H, pawn, tokens, theirName, pawnClass, pawnFrom, tokenClass, pawnDelay = 620, tokenDelay = 640, onTap }: {
  W: number; H: number; pawn: number; tokens: { at: number; coins: 2 | 5 }[]; theirName: string
  pawnClass?: string; pawnFrom?: number; tokenClass?: { at: number; className: string }
  /** when the pawn starts walking and the token lifts, in ms after this tab is drawn */
  pawnDelay?: number; tokenDelay?: number
  onTap?: () => void
}) {
  const id = 'w' + useId().replace(/[^A-Za-z0-9]/g, '')
  const lost = tokenClass ? tokens.find(t => t.at === tokenClass.at) : undefined
  const html = useMemo(() => warSvg(W, H, pawn, tokens.filter(t => t !== lost), theirName, id), [W, H, pawn, tokens, lost, theirName, id])
  const where = (d: number) => roadAt(W, H, d)
  const p = where(pawn)
  const from = pawnFrom !== undefined && pawnFrom !== pawn ? where(pawnFrom) : null
  const words = warWords(pawn, theirName)
  const q = lost ? where(lost.at) : null
  return (
    <div style={{ position: 'absolute', inset: 0 }} role="img" aria-label={`Military: ${words.lead}. ${words.sub}.`} onClick={onTap}>
      <div style={{ position: 'absolute', inset: 0 }} dangerouslySetInnerHTML={{ __html: html }} />
      {lost && q && (
        <span style={{ position: 'absolute', left: q.x - 15, top: q.y - 15, width: 30, height: 30, ['--7w-delay' as string]: tokenDelay + 'ms' } as CSSProperties}>
          <span className={tokenClass?.className} style={{ display: 'grid', placeItems: 'center', width: 30, height: 30, borderRadius: '50%', background: '#5a3418', boxShadow: '0 0 0 2px #ffbe5c, 0 0 14px #ffbe5c99', font: '800 13px system-ui', color: '#ffe8b8' }}>{lost.coins}</span>
        </span>
      )}
      {from && pawnClass && (
        <svg aria-hidden width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none', overflow: 'visible' }}>
          <line x1={from.x} y1={from.y - 12} x2={p.x} y2={p.y - 12} stroke="#ffd58a" strokeWidth={5} strokeLinecap="round" style={{ opacity: 0, animation: `pg-7w-trail 1100ms ease-out ${pawnDelay}ms both` }} />
        </svg>
      )}
      <span style={{ position: 'absolute', left: p.x - 13, top: p.y - 38, width: 26, height: 38, zIndex: 3 }}>
        <span aria-hidden style={{ position: 'absolute', left: -14, top: 22, width: 54, height: 22, borderRadius: '50%', background: 'radial-gradient(closest-side, #ffbe5ccc, #ffbe5c00)' }} />
        <span className={pawnClass ? 'pg-7w-pawn2' : undefined}
          style={{ position: 'absolute', inset: 0, ['--fx' as string]: from ? `${from.x - p.x}px` : '0px', ['--fy' as string]: from ? `${from.y - p.y}px` : '0px', ['--7w-delay' as string]: pawnDelay + 'ms', filter: 'drop-shadow(0 3px 4px #000a)' } as CSSProperties}>
          <svg width={26} height={38} viewBox="0 0 22 32" aria-hidden><path d="M10 2v28" stroke="#2A1210" strokeWidth={2.6} strokeLinecap="round" /><path d="M11 3h10l-3 5 3 5H11z" fill="#e5503a" stroke="#2A1210" strokeWidth={1.4} strokeLinejoin="round" /></svg>
        </span>
      </span>
    </div>
  )
})
