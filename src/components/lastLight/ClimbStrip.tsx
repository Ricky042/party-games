// The climb along the top: a chip for each foe of the Ascent (the one on now lit, those passed stamped BEATEN or GOT
// AWAY, the next one tappable to read), and the Battery: the shared lantern with its Charge.
import type { LlState } from '../../types/lastLight'
import { dcCard } from '../../data/dcCards'
import { artImageUrl } from '../dc/CardArt'
import { batteryShown } from '../../utils/lastLight/llLogic'
import { corpsLight, corpsOfId, F, LL } from './llLook'

export function Lantern({ size = 22, lit = true }: { size?: number; lit?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ flex: 'none', overflow: 'visible' }}>
      {lit && <circle cx="12" cy="13" r="10" fill={LL.flame} opacity=".16" />}
      <path d="M8.5 4.5h7l1.5 2h-10z" fill={LL.foil} />
      <rect x="7" y="6.5" width="10" height="11" rx="2" fill="#2a1838" stroke={LL.foil} strokeWidth="1.4" />
      {lit && <path className="ll-flame" d="M12 8.6c2.1 2.2 2.8 3.6 2.8 4.8a2.8 2.8 0 0 1-5.6 0c0-1.2.7-2.6 2.8-4.8z" fill={LL.flame} />}
      <path d="M6.5 17.5h11l-1.4 2.2H7.9z" fill={LL.foil} />
    </svg>
  )
}

export function Battery({ st }: { st: LlState }) {
  const n = batteryShown(st)
  return (
    <div aria-label={`Battery: ${n} Charge`} style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 4, padding: '0 10px 0 6px', height: 34, borderRadius: 17, background: 'rgba(255,226,160,.10)', boxShadow: 'inset 0 0 0 1px rgba(255,226,160,.35)' }}>
      <Lantern lit={n > 0} />
      <span style={{ fontFamily: F.num, fontWeight: 700, fontSize: 17, color: LL.flame }}>{n}</span>
    </div>
  )
}

export function ClimbStrip({ st, onRead }: { st: LlState; onRead: (foe: string) => void }) {
  return (
    <div style={{ height: 44, flex: 'none', display: 'flex', alignItems: 'center', gap: 6, padding: '0 10px' }}>
      <ol aria-label="The Ascent" style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 0, margin: 0, padding: 0, listStyle: 'none' }}>
        {st.ascent.map((a, i) => {
          const now = i === st.at && !!st.fight
          const passed = i < st.at || (i === st.at && (st.phase === 'won' || st.phase === 'lost' || st.phase === 'respite'))
          const away = st.escaped.includes(a.foe)
          const beat = st.beaten.includes(a.foe)
          const light = corpsLight(corpsOfId(a.foe))
          const boss = i === st.ascent.length - 1 || (st.ascent[i + 1] && st.ascent[i + 1].sector !== a.sector)
          const s = boss ? 34 : 28
          return (
            <li key={i} style={{ display: 'flex', alignItems: 'center' }}>
              {i > 0 && <span aria-hidden style={{ width: 14, height: 2, background: passed || now ? 'rgba(243,235,255,.4)' : 'rgba(243,235,255,.12)' }} />}
              <button type="button" className="ll-press" onClick={() => onRead(a.foe)} aria-label={`${dcCard(a.foe).name}${beat ? ', beaten' : away ? ', got away' : now ? ', now' : ''}`}
                style={{ position: 'relative', width: s, height: s, borderRadius: s / 2, overflow: 'hidden', flex: 'none',
                  boxShadow: now ? `0 0 0 2px ${light}, 0 0 14px ${light}` : `0 0 0 1.5px ${passed ? 'rgba(243,235,255,.25)' : 'rgba(243,235,255,.35)'}` }}>
                <img src={artImageUrl(a.foe)} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 20%', filter: passed ? 'grayscale(1) brightness(.45)' : i > st.at ? 'brightness(.6)' : undefined }} />
                {(beat || away) && (
                  <span aria-hidden style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.num, fontWeight: 700, fontSize: 15, color: beat ? LL.good : LL.danger }}>{beat ? '✓' : '›'}</span>
                )}
              </button>
            </li>
          )
        })}
      </ol>
      <Battery st={st} />
    </div>
  )
}
