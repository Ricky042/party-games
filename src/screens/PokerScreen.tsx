import { useState, useEffect } from 'react'
import {
  RANKS, SUITS, SUIT_COLORS, POSITION_NAMES,
  cardRank, cardSuit, makeCard, cardColor,
  runMonteCarlo, getGtoRecommendation, describeHand,
  type Card, type GtoResult,
} from '../utils/pokerEngine'

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtBet(n: number): string {
  if (n === 0) return '0'
  if (n >= 100) return `$${Math.round(n)}`
  if (n >= 10)  return `$${n.toFixed(1)}`
  return `$${n.toFixed(2)}`
}

const ACTION_COLOR: Record<string, string> = {
  RAISE: '#c9a84c', CALL: '#60a5fa', CHECK: '#8878a8', FOLD: '#ef4444',
  BLUFF: '#a855f7', 'CHECK-RAISE': '#f97316',
}

// ── Card picker ───────────────────────────────────────────────────────────────

function CardPicker({ selected, blocked, maxCards, title, onToggle, onDone }: {
  selected: Card[]; blocked: Card[]; maxCards: number
  title: string; onToggle: (c: Card) => void; onDone: () => void
}) {
  const sel = new Set(selected), blk = new Set(blocked)
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,.78)', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }} onClick={onDone}>
      <div style={{ background: '#13101e', borderRadius: '20px 20px 0 0', padding: '18px 14px', paddingBottom: 'max(20px, var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#f0dca0', letterSpacing: 1 }}>{title} ({selected.length}/{maxCards})</p>
          <button onClick={onDone} style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: '#c9a84c', padding: '5px 14px', borderRadius: 8, border: '1px solid rgba(201,168,76,.4)', background: 'rgba(201,168,76,.08)' }}>Done</button>
        </div>
        <div style={{ display: 'flex', marginBottom: 4 }}>
          <div style={{ width: 22, flexShrink: 0 }} />
          <div style={{ display: 'flex', gap: 3, overflowX: 'auto' }}>
            {RANKS.map((r, i) => <div key={i} style={{ width: 30, flexShrink: 0, textAlign: 'center', fontFamily: 'Georgia, serif', fontSize: 10, color: 'rgba(136,120,168,.5)' }}>{r}</div>)}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {([3, 2, 1, 0] as const).map(si => (
            <div key={si} style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
              <span style={{ width: 22, flexShrink: 0, textAlign: 'center', fontFamily: 'Georgia, serif', fontSize: 16, color: SUIT_COLORS[si] }}>{SUITS[si]}</span>
              <div style={{ display: 'flex', gap: 3, overflowX: 'auto' }}>
                {RANKS.map((_, ri) => {
                  const card = makeCard(ri, si)
                  const isSel = sel.has(card), isBlk = blk.has(card)
                  const canAdd = selected.length < maxCards || isSel
                  const disabled = isBlk || (!isSel && !canAdd)
                  return (
                    <button key={ri} onClick={() => !disabled && onToggle(card)} style={{ width: 30, height: 38, borderRadius: 6, flexShrink: 0, background: isSel ? 'rgba(201,168,76,.25)' : isBlk ? 'rgba(239,68,68,.08)' : 'rgba(255,255,255,.07)', border: isSel ? '1.5px solid #c9a84c' : isBlk ? '1px solid rgba(239,68,68,.25)' : '1px solid rgba(255,255,255,.1)', color: isBlk ? 'rgba(239,68,68,.35)' : isSel ? '#f0dca0' : SUIT_COLORS[si], fontFamily: 'Georgia, serif', fontWeight: isSel ? 700 : 400, fontSize: 13, opacity: disabled && !isBlk ? 0.3 : 1, cursor: disabled ? 'default' : 'pointer', touchAction: 'manipulation' }}>
                      {RANKS[ri]}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Player node ───────────────────────────────────────────────────────────────

function PlayerNode({ posName, isMe, isDealer, isActive, stack, bet, onBetChange,
  folded, onFoldToggle, onSetTurn, callAmount,
  action, onFold, onCall, onCheck, onRaise }: {
  posName: string; isMe: boolean; isDealer: boolean; isActive: boolean
  stack: string; bet: string; onBetChange: (v: string) => void
  folded: boolean; onFoldToggle: () => void; onSetTurn: () => void
  callAmount: number
  action?: Pick<GtoResult, 'action' | 'betSize'> | null
  onFold: () => void; onCall: () => void; onCheck: () => void; onRaise: () => void
}) {
  const w = isMe ? 88 : 74
  const stackNum = parseFloat(stack) || 0
  const isAllIn  = stackNum <= 0 && parseFloat(bet) > 0

  const borderColor = isActive ? 'rgba(249,115,22,.85)'
    : isMe ? 'rgba(201,168,76,.5)' : 'rgba(255,255,255,.13)'
  const borderWidth = isActive || isMe ? '1.5px' : '1px'
  const glow = isActive
    ? '0 0 16px rgba(249,115,22,.45)'
    : isMe ? '0 0 14px rgba(201,168,76,.18)' : '0 2px 8px rgba(0,0,0,.5)'

  return (
    <div
      onClick={!folded && !isActive ? onSetTurn : undefined}
      style={{
        width: w, borderRadius: 10, padding: '5px 5px 4px',
        background: isMe ? 'rgba(201,168,76,.14)' : 'rgba(14,12,24,.88)',
        border: `${borderWidth} solid ${borderColor}`,
        opacity: folded ? 0.38 : 1,
        display: 'flex', flexDirection: 'column', gap: 3,
        boxShadow: glow,
        cursor: !folded && !isActive ? 'pointer' : 'default',
        transition: 'border-color .2s, box-shadow .2s',
      }}
    >
      {/* Label + stack row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 16 }}>
        <div>
          <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 9, color: isMe ? '#c9a84c' : 'rgba(136,120,168,.8)', letterSpacing: 0.3 }}>
            {posName}{isMe ? ' ★' : ''}
          </span>
          {!folded && (
            <span style={{ display: 'block', fontFamily: '"Courier New", monospace', fontSize: 8, color: 'rgba(136,120,168,.5)', lineHeight: 1, marginTop: 1 }}>
              ${stackNum > 0 ? stackNum.toFixed(2) : '0'}
            </span>
          )}
        </div>
        {isDealer && (
          <div style={{ width: 14, height: 14, borderRadius: '50%', flexShrink: 0, background: 'linear-gradient(135deg,#e2c97e,#c9a84c)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 6, fontFamily: '"Cinzel",serif', fontWeight: 900, color: '#16101f' }}>D</div>
        )}
      </div>

      {/* Bet input / fold status */}
      {folded ? (
        <div style={{ height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 9, color: '#ef4444', letterSpacing: 1.5 }}>FOLD</span>
        </div>
      ) : isAllIn ? (
        <div style={{ height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 9, color: '#c9a84c', letterSpacing: 1 }}>ALL-IN</span>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: 'rgba(136,120,168,.55)' }}>$</span>
          <input
            type="number" inputMode="decimal" step="0.05" min="0"
            value={bet}
            onChange={e => onBetChange(e.target.value)}
            onClick={e => e.stopPropagation()}
            style={{ flex: 1, height: 22, borderRadius: 5, padding: '2px 4px', background: 'rgba(255,255,255,.08)', border: '1px solid rgba(255,255,255,.12)', color: '#f0dca0', fontFamily: '"Courier New", monospace', fontSize: 12, outline: 'none', textAlign: 'right', minWidth: 0, boxSizing: 'border-box' as const }}
          />
        </div>
      )}

      {/* Action buttons when it's this player's turn */}
      {isActive && !folded && !isAllIn && (
        <div style={{ display: 'flex', gap: 2 }}>
          <button onClick={e => { e.stopPropagation(); onFold() }}
            style={{ flex: 1, height: 18, borderRadius: 4, fontSize: 7, fontFamily: 'Georgia, serif', background: 'rgba(239,68,68,.15)', border: '1px solid rgba(239,68,68,.35)', color: '#ef4444', cursor: 'pointer', touchAction: 'manipulation', letterSpacing: 0.3 }}>
            fold
          </button>
          {callAmount > 0 ? (
            <button onClick={e => { e.stopPropagation(); onCall() }}
              style={{ flex: 1, height: 18, borderRadius: 4, fontSize: 7, fontFamily: 'Georgia, serif', background: 'rgba(96,165,250,.15)', border: '1px solid rgba(96,165,250,.35)', color: '#60a5fa', cursor: 'pointer', touchAction: 'manipulation', letterSpacing: 0.3 }}>
              call
            </button>
          ) : (
            <button onClick={e => { e.stopPropagation(); onCheck() }}
              style={{ flex: 1, height: 18, borderRadius: 4, fontSize: 7, fontFamily: 'Georgia, serif', background: 'rgba(136,120,168,.15)', border: '1px solid rgba(136,120,168,.35)', color: '#8878a8', cursor: 'pointer', touchAction: 'manipulation', letterSpacing: 0.3 }}>
              chk
            </button>
          )}
          <button onClick={e => { e.stopPropagation(); onRaise() }}
            style={{ flex: 1, height: 18, borderRadius: 4, fontSize: 7, fontFamily: 'Georgia, serif', background: 'rgba(201,168,76,.15)', border: '1px solid rgba(201,168,76,.35)', color: '#c9a84c', cursor: 'pointer', touchAction: 'manipulation', letterSpacing: 0.3 }}>
            bet↑
          </button>
        </div>
      )}

      {/* Non-active fold toggle (manual mark only, no turn advance) */}
      {!isActive && !folded && !isAllIn && !isMe && (
        <button onClick={e => { e.stopPropagation(); onFoldToggle() }}
          style={{ height: 18, borderRadius: 4, fontSize: 7, fontFamily: 'Georgia, serif', background: 'rgba(239,68,68,.08)', border: '1px solid rgba(239,68,68,.22)', color: 'rgba(239,68,68,.6)', cursor: 'pointer', touchAction: 'manipulation' }}>
          fold ✗
        </button>
      )}
      {!isActive && folded && !isMe && (
        <button onClick={e => { e.stopPropagation(); onFoldToggle() }}
          style={{ height: 18, borderRadius: 4, fontSize: 7, fontFamily: 'Georgia, serif', background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.1)', color: '#8878a8', cursor: 'pointer', touchAction: 'manipulation' }}>
          undo
        </button>
      )}

      {/* GTO action chip — shown for me always */}
      {isMe && !folded && (
        action ? (
          <div style={{ height: 20, borderRadius: 5, display: 'flex', alignItems: 'center', justifyContent: 'center', background: `${ACTION_COLOR[action.action]}14`, border: `1px solid ${ACTION_COLOR[action.action]}45` }}>
            <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 8, fontWeight: 700, color: ACTION_COLOR[action.action], letterSpacing: 0.3, whiteSpace: 'nowrap' }}>
              {action.action}{action.betSize !== undefined ? ` ${fmtBet(action.betSize)}` : ''}
            </span>
          </div>
        ) : (
          <div style={{ height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ fontFamily: 'Georgia, serif', fontSize: 9, color: 'rgba(136,120,168,.3)' }}>· · ·</span>
          </div>
        )
      )}
    </div>
  )
}

// ── Result panel ──────────────────────────────────────────────────────────────

const ACTION_CFG: Record<string, { color: string; bg: string; border: string; label: string }> = {
  FOLD:          { color: '#ef4444', bg: 'rgba(239,68,68,.12)',   border: 'rgba(239,68,68,.4)',   label: 'FOLD' },
  CHECK:         { color: '#8878a8', bg: 'rgba(136,120,168,.1)',  border: 'rgba(136,120,168,.35)', label: 'CHECK' },
  CALL:          { color: '#60a5fa', bg: 'rgba(96,165,250,.12)',  border: 'rgba(96,165,250,.4)',   label: 'CALL' },
  RAISE:         { color: '#c9a84c', bg: 'rgba(201,168,76,.12)',  border: 'rgba(201,168,76,.4)',   label: 'RAISE / BET' },
  BLUFF:         { color: '#a855f7', bg: 'rgba(168,85,247,.12)',  border: 'rgba(168,85,247,.4)',   label: 'BLUFF' },
  'CHECK-RAISE': { color: '#f97316', bg: 'rgba(249,115,22,.12)',  border: 'rgba(249,115,22,.4)',   label: 'CHECK-RAISE' },
}

function ResultPanel({ result }: { result: GtoResult }) {
  const cfg = ACTION_CFG[result.action] ?? ACTION_CFG['CHECK']
  const loss = Math.max(0, 1 - result.equity - result.tieRate)
  const drawDesc = result.drawInfo?.desc
  const spr = result.spr
  return (
    <div style={{ borderRadius: 16, padding: 16, background: 'rgba(28,18,56,.5)', border: '1px solid rgba(201,168,76,.15)', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div>
        <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 7 }}>EQUITY</p>
        <div style={{ height: 10, borderRadius: 5, background: 'rgba(255,255,255,.08)', overflow: 'hidden', display: 'flex' }}>
          <div style={{ width: `${result.equity * 100}%`, background: '#22c55e', transition: 'width .35s' }} />
          <div style={{ width: `${result.tieRate * 100}%`, background: '#f59e0b', transition: 'width .35s' }} />
          <div style={{ width: `${loss * 100}%`, background: '#ef4444', transition: 'width .35s' }} />
        </div>
        <div style={{ display: 'flex', gap: 14, marginTop: 6 }}>
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#22c55e' }}>Win {(result.equity * 100).toFixed(0)}%</span>
          {result.tieRate > 0.005 && <span style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#f59e0b' }}>Tie {(result.tieRate * 100).toFixed(0)}%</span>}
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#ef4444' }}>Lose {(loss * 100).toFixed(0)}%</span>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {result.handName && (
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8' }}>
            Hand: <span style={{ color: '#f0dca0' }}>{result.handName}</span>
          </span>
        )}
        {drawDesc && (
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 11, padding: '2px 7px', borderRadius: 6, background: 'rgba(168,85,247,.12)', border: '1px solid rgba(168,85,247,.3)', color: '#c084fc' }}>
            {drawDesc} ({result.drawInfo!.outs} outs)
          </span>
        )}
        {spr !== undefined && spr < 99 && (
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 11, padding: '2px 7px', borderRadius: 6, background: spr < 4 ? 'rgba(239,68,68,.1)' : 'rgba(255,255,255,.05)', border: spr < 4 ? '1px solid rgba(239,68,68,.3)' : '1px solid rgba(255,255,255,.1)', color: spr < 4 ? '#fca5a5' : '#8878a8' }}>
            SPR {spr.toFixed(1)}
          </span>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ padding: '9px 22px', borderRadius: 10, background: cfg.bg, border: `1.5px solid ${cfg.border}`, fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 18, color: cfg.color, letterSpacing: 2, flexShrink: 0 }}>
          {cfg.label}
        </div>
        {result.betSize !== undefined && <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 16, color: '#f0dca0' }}>{fmtBet(result.betSize)}</p>}
      </div>
      <p style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: '#8878a8', lineHeight: 1.65 }}>{result.reasoning}</p>
    </div>
  )
}

// ── Main screen ───────────────────────────────────────────────────────────────

const DEFAULT_STACKS = Array(9).fill('10')

export function PokerScreen({ onBack }: { onBack: () => void }) {
  const [holeCards, setHoleCards]       = useState<Card[]>([])
  const [boardCards, setBoardCards]     = useState<Card[]>([])
  const [picking, setPicking]           = useState<'hole' | 'board' | null>(null)
  const [numPlayers, setNumPlayers]     = useState(6)
  const [myPosition, setMyPosition]     = useState(0)
  const [playerBets, setPlayerBets]     = useState<string[]>(Array(9).fill('0'))
  const [playerFolded, setPlayerFolded] = useState<boolean[]>(Array(9).fill(false))
  const [playerStacks, setPlayerStacks] = useState<string[]>([...DEFAULT_STACKS])
  const [currentTurn, setCurrentTurn]   = useState(0)
  const [result, setResult]             = useState<GtoResult | null>(null)

  const positions  = POSITION_NAMES[numPlayers] ?? []

  // Derived financials
  const betsNum    = playerBets.slice(0, numPlayers).map(v => parseFloat(v) || 0)
  const totalPot   = betsNum.reduce((s, v) => s + v, 0)
  const maxBet     = betsNum.length ? Math.max(...betsNum) : 0
  const toCall     = Math.max(0, maxBet - (betsNum[myPosition] ?? 0))
  const activeCount = Math.max(2, playerFolded.slice(0, numPlayers).filter(f => !f).length)

  const handDesc   = holeCards.length === 2 ? describeHand(holeCards, boardCards) : ''
  const boardStage = boardCards.length === 3 ? 'Flop' : boardCards.length === 4 ? 'Turn' : boardCards.length === 5 ? 'River' : ''

  // Auto-calculate GTO recommendation
  useEffect(() => {
    if (holeCards.length < 2) { setResult(null); return }
    const timer = setTimeout(() => {
      const { equity, tieRate } = runMonteCarlo(holeCards, boardCards, activeCount)
      const rec = getGtoRecommendation({
        hole: holeCards, board: boardCards,
        numPlayers, activePlayers: activeCount,
        pot: totalPot, callAmount: toCall,
        myStack: parseFloat(playerStacks[myPosition]) || 10,
        myPosition, equity, tieRate,
      })
      setResult(rec)
    }, 350)
    return () => clearTimeout(timer)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holeCards, boardCards, numPlayers, myPosition, playerStacks[myPosition], totalPot, toCall, activeCount])

  // ── Turn helpers ─────────────────────────────────────────────────────────────

  function nextActiveSeat(from: number, folded: boolean[]): number {
    let next = (from + 1) % numPlayers
    for (let i = 0; i < numPlayers - 1; i++) {
      if (!folded[next]) return next
      next = (next + 1) % numPlayers
    }
    return next
  }

  function doFold(seatIdx: number) {
    const newFolded = playerFolded.map((f, i) => i === seatIdx || f)
    setPlayerFolded(newFolded)
    setCurrentTurn(nextActiveSeat(seatIdx, newFolded))
  }

  function doCall(seatIdx: number) {
    const extra = Math.max(0, maxBet - betsNum[seatIdx])
    if (extra > 0) {
      setPlayerBets(prev => { const n = [...prev]; n[seatIdx] = (betsNum[seatIdx] + extra).toFixed(2); return n })
      setPlayerStacks(prev => { const n = [...prev]; n[seatIdx] = Math.max(0, (parseFloat(prev[seatIdx]) || 0) - extra).toFixed(2); return n })
    }
    setCurrentTurn(nextActiveSeat(seatIdx, playerFolded))
  }

  function doCheck(seatIdx: number) {
    setCurrentTurn(nextActiveSeat(seatIdx, playerFolded))
  }

  function doRaise(seatIdx: number) {
    const newBet = parseFloat(playerBets[seatIdx]) || 0
    const extra  = Math.max(0, newBet - betsNum[seatIdx])
    if (extra > 0) {
      setPlayerStacks(prev => { const n = [...prev]; n[seatIdx] = Math.max(0, (parseFloat(prev[seatIdx]) || 0) - extra).toFixed(2); return n })
    }
    setCurrentTurn(nextActiveSeat(seatIdx, playerFolded))
  }

  // ── Misc helpers ─────────────────────────────────────────────────────────────

  function updateBet(i: number, v: string) {
    setPlayerBets(prev => { const n = [...prev]; n[i] = v; return n })
  }
  function toggleFold(i: number) {
    setPlayerFolded(prev => { const n = [...prev]; n[i] = !n[i]; return n })
  }
  function updateStack(i: number, v: string) {
    setPlayerStacks(prev => { const n = [...prev]; n[i] = v; return n })
  }
  function toggleHole(card: Card) {
    setHoleCards(prev => prev.includes(card) ? prev.filter(c => c !== card) : prev.length >= 2 ? prev : [...prev, card])
  }
  function toggleBoard(card: Card) {
    setBoardCards(prev => prev.includes(card) ? prev.filter(c => c !== card) : prev.length >= 5 ? prev : [...prev, card])
  }

  function resetBets() {
    setPlayerBets(Array(9).fill('0'))
    setPlayerFolded(Array(9).fill(false))
    setCurrentTurn(0)
  }

  function newHand() {
    setPlayerBets(Array(9).fill('0'))
    setPlayerFolded(Array(9).fill(false))
    setPlayerStacks([...DEFAULT_STACKS])
    setCurrentTurn(0)
    setHoleCards([])
    setBoardCards([])
    setResult(null)
  }

  // Table geometry
  const CY = 135, RY = 96

  return (
    <div className="min-h-dvh flex flex-col" style={{ background: '#0c0b10', paddingTop: 'var(--pg-safe-top, env(safe-area-inset-top, 0px))', paddingBottom: 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))' }}>

      {/* Header */}
      <div style={{ padding: '14px 18px 8px', display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0 }}>
        <button onClick={onBack} style={{ fontFamily: 'Georgia, serif', fontSize: 20, color: 'rgba(201,168,76,.8)', touchAction: 'manipulation' }}>←</button>
        <div style={{ flex: 1 }}>
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 18, color: '#f0dca0', letterSpacing: 2 }}>GTO POKER</p>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8', letterSpacing: 2 }}>EQUITY CALCULATOR</p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={resetBets} style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8', padding: '5px 10px', borderRadius: 8, border: '1px solid rgba(255,255,255,.12)', background: 'rgba(255,255,255,.05)', touchAction: 'manipulation' }}>
            new street
          </button>
          <button onClick={newHand} style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#c9a84c', padding: '5px 10px', borderRadius: 8, border: '1px solid rgba(201,168,76,.3)', background: 'rgba(201,168,76,.08)', touchAction: 'manipulation' }}>
            new hand
          </button>
        </div>
      </div>

      {/* Scrollable body */}
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 18 }}>

        {/* Player count + position selectors */}
        <div style={{ padding: '0 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 8 }}>Players</p>
            <div style={{ display: 'flex', gap: 6 }}>
              {[2,3,4,5,6,7,8,9].map(n => (
                <button key={n} onClick={() => { setNumPlayers(n); setMyPosition(0); setPlayerBets(Array(9).fill('0')); setPlayerFolded(Array(9).fill(false)); setPlayerStacks([...DEFAULT_STACKS]); setCurrentTurn(0); setResult(null) }}
                  style={{ width: 36, height: 36, borderRadius: 9, background: numPlayers===n ? 'rgba(201,168,76,.2)' : 'rgba(255,255,255,.06)', border: numPlayers===n ? '1.5px solid #c9a84c' : '1px solid rgba(255,255,255,.1)', color: numPlayers===n ? '#f0dca0' : '#8878a8', fontFamily: '"Cinzel",serif', fontWeight: numPlayers===n ? 700 : 400, fontSize: 14, touchAction: 'manipulation' }}>
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 8 }}>My Seat</p>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              {positions.map((pos, idx) => (
                <button key={pos} onClick={() => { setMyPosition(idx); setResult(null) }}
                  style={{ padding: '6px 10px', borderRadius: 9, background: myPosition===idx ? 'rgba(201,168,76,.2)' : 'rgba(255,255,255,.06)', border: myPosition===idx ? '1.5px solid #c9a84c' : '1px solid rgba(255,255,255,.1)', color: myPosition===idx ? '#f0dca0' : '#8878a8', fontFamily: '"Cinzel",serif', fontWeight: myPosition===idx ? 700 : 400, fontSize: 11, letterSpacing: 1, touchAction: 'manipulation' }}>
                  {pos}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ── Poker table ── */}
        <div style={{ position: 'relative', width: '100%', height: 300, overflow: 'visible', flexShrink: 0 }}>

          {/* Felt oval */}
          <div style={{ position: 'absolute', left: '18%', top: 32, width: '64%', height: 152, borderRadius: '50%', background: 'radial-gradient(ellipse at 50% 35%, #0d200d, #060e06)', border: '2px solid rgba(34,197,94,.18)', boxShadow: 'inset 0 0 35px rgba(0,0,0,.6), 0 6px 24px rgba(0,0,0,.5)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
            <div style={{ textAlign: 'center', lineHeight: 1.2 }}>
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 8, color: 'rgba(34,197,94,.5)', letterSpacing: 2, textTransform: 'uppercase' }}>POT</p>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 16, color: '#d1fae5', fontWeight: 700, marginTop: 1 }}>
                {fmtBet(totalPot)}
              </p>
              {toCall > 0 && (
                <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, color: '#60a5fa', marginTop: 1 }}>call {fmtBet(toCall)}</p>
              )}
            </div>

            {/* Board cards */}
            <button onClick={() => setPicking('board')} style={{ display: 'flex', gap: 3, alignItems: 'center', background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.06)', borderRadius: 7, padding: '3px 6px', cursor: 'pointer', touchAction: 'manipulation' }}>
              {[0,1,2,3,4].map(i => (
                <div key={i} style={{ width: 20, height: 28, borderRadius: 3, background: boardCards[i] !== undefined ? '#f5f5f5' : 'rgba(255,255,255,.07)', border: boardCards[i] !== undefined ? '1px solid rgba(201,168,76,.4)' : '1px dashed rgba(255,255,255,.1)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  {boardCards[i] !== undefined && (
                    <span style={{ fontFamily: 'Georgia', fontSize: 8, fontWeight: 700, color: cardColor(boardCards[i]!), lineHeight: 1.1, textAlign: 'center' }}>
                      {RANKS[cardRank(boardCards[i]!)]}<br />{SUITS[cardSuit(boardCards[i]!)]}
                    </span>
                  )}
                </div>
              ))}
            </button>
            {boardStage && (
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 8, color: 'rgba(34,197,94,.5)', letterSpacing: 2, textTransform: 'uppercase', marginTop: -2 }}>{boardStage}</p>
            )}
          </div>

          {/* Player nodes */}
          {Array.from({ length: numPlayers }, (_, seatIdx) => {
            const relIdx   = (seatIdx - myPosition + numPlayers) % numPlayers
            const angle    = Math.PI / 2 + relIdx * (2 * Math.PI / numPlayers)
            const xPct     = 50 + 40 * Math.cos(angle)
            const y        = CY + RY * Math.sin(angle)
            const isMe     = seatIdx === myPosition
            const isActive = seatIdx === currentTurn && !playerFolded[seatIdx]
            const nodeW    = isMe ? 88 : 74
            const seatCallAmount = Math.max(0, maxBet - betsNum[seatIdx])

            return (
              <div key={seatIdx} style={{ position: 'absolute', left: `calc(${xPct.toFixed(1)}% - ${nodeW / 2}px)`, top: y - 42, zIndex: isMe || isActive ? 3 : 1 }}>
                {/* Turn badge */}
                {isActive && (
                  <div style={{ textAlign: 'center', marginBottom: 3 }}>
                    <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 7, color: '#f97316', letterSpacing: 1.5 }}>▶ TURN</span>
                  </div>
                )}
                <PlayerNode
                  posName={positions[seatIdx] ?? `P${seatIdx + 1}`}
                  isMe={isMe}
                  isDealer={seatIdx === 0}
                  isActive={isActive}
                  stack={playerStacks[seatIdx]}
                  bet={playerBets[seatIdx]}
                  onBetChange={v => updateBet(seatIdx, v)}
                  folded={playerFolded[seatIdx]}
                  onFoldToggle={() => toggleFold(seatIdx)}
                  onSetTurn={() => setCurrentTurn(seatIdx)}
                  callAmount={seatCallAmount}
                  action={isMe ? result : null}
                  onFold={() => doFold(seatIdx)}
                  onCall={() => doCall(seatIdx)}
                  onCheck={() => doCheck(seatIdx)}
                  onRaise={() => doRaise(seatIdx)}
                />
              </div>
            )
          })}
        </div>

        {/* ── My hand + stack ── */}
        <div style={{ padding: '0 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 10 }}>
              My Hand{handDesc && <span style={{ color: '#c9a84c' }}> — {handDesc}</span>}
            </p>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              {[0, 1].map(i => (
                <button key={i} onClick={() => setPicking('hole')}
                  style={{ width: 52, height: 72, borderRadius: 8, flexShrink: 0, background: holeCards[i] !== undefined ? '#f8f8f8' : 'rgba(255,255,255,.06)', border: holeCards[i] !== undefined ? '2px solid rgba(201,168,76,.6)' : '2px dashed rgba(255,255,255,.18)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', touchAction: 'manipulation' }}>
                  {holeCards[i] !== undefined ? (
                    <span style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: 16, color: cardColor(holeCards[i]!), lineHeight: 1.15, textAlign: 'center' }}>
                      {RANKS[cardRank(holeCards[i]!)]}<br />{SUITS[cardSuit(holeCards[i]!)]}
                    </span>
                  ) : (
                    <span style={{ fontSize: 22, color: 'rgba(255,255,255,.2)' }}>+</span>
                  )}
                </button>
              ))}
              {holeCards.length > 0 && (
                <button onClick={() => { setHoleCards([]); setResult(null) }} style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.55)', marginLeft: 4, touchAction: 'manipulation' }}>clear</button>
              )}
            </div>
          </div>

          {/* My stack */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ flex: 1 }}>
              <label style={{ fontFamily: 'Georgia, serif', fontSize: 9, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase' }}>My Stack (remaining)</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 5 }}>
                <span style={{ fontFamily: 'Georgia, serif', fontSize: 14, color: 'rgba(136,120,168,.6)' }}>$</span>
                <input type="number" inputMode="decimal" step="0.05" min="0"
                  value={playerStacks[myPosition]}
                  onChange={e => updateStack(myPosition, e.target.value)}
                  style={{ flex: 1, height: 40, borderRadius: 10, padding: '8px 10px', background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.12)', color: '#f0dca0', fontFamily: 'Georgia, serif', fontSize: 16, outline: 'none', boxSizing: 'border-box' as const }} />
              </div>
            </div>
            {holeCards.length < 2 && (
              <div style={{ paddingTop: 20, fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(136,120,168,.4)', maxWidth: 110, lineHeight: 1.5 }}>
                Tap the + cards above to pick your hand
              </div>
            )}
          </div>
        </div>

        {/* ── Result ── */}
        {result && (
          <div style={{ padding: '0 18px' }}>
            <ResultPanel result={result} />
          </div>
        )}

        {!result && holeCards.length === 2 && (
          <div style={{ padding: '0 18px' }}>
            <div style={{ borderRadius: 16, padding: 16, background: 'rgba(28,18,56,.3)', border: '1px solid rgba(255,255,255,.06)', textAlign: 'center' }}>
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.5)' }}>Calculating…</p>
            </div>
          </div>
        )}

        <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: 'rgba(136,120,168,.3)', textAlign: 'center', padding: '0 18px 28px', lineHeight: 1.6 }}>
          Tap any player to set their turn · Monte Carlo equity (2000 iter)
        </p>
      </div>

      {/* Card pickers */}
      {picking === 'hole' && (
        <CardPicker selected={holeCards} blocked={boardCards} maxCards={2}
          title="Select Hole Cards" onToggle={toggleHole} onDone={() => setPicking(null)} />
      )}
      {picking === 'board' && (
        <CardPicker selected={boardCards} blocked={holeCards} maxCards={5}
          title="Select Board Cards" onToggle={toggleBoard} onDone={() => setPicking(null)} />
      )}
    </div>
  )
}
