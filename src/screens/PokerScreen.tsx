import { useState, useCallback } from 'react'
import {
  RANKS, SUITS, SUIT_COLORS, POSITION_NAMES,
  cardRank, cardSuit, makeCard, cardColor,
  runMonteCarlo, getGtoRecommendation, describeHand,
  type Card, type GtoResult,
} from '../utils/pokerEngine'

// ── Card chip ─────────────────────────────────────────────────────────────────

function CardChip({ card, onClick, size = 'lg' }: { card?: Card; onClick?: () => void; size?: 'sm' | 'lg' }) {
  const w = size === 'lg' ? 56 : 40
  const h = size === 'lg' ? 76 : 54
  const fs = size === 'lg' ? 16 : 12
  return (
    <button
      onClick={onClick}
      style={{
        width: w, height: h, borderRadius: 8, flexShrink: 0,
        background: card !== undefined ? '#f8f8f8' : 'rgba(255,255,255,.06)',
        border: card !== undefined ? '2px solid rgba(201,168,76,.6)' : '2px dashed rgba(255,255,255,.18)',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        cursor: onClick ? 'pointer' : 'default', transition: 'all .12s', touchAction: 'manipulation',
      }}
    >
      {card !== undefined ? (
        <span style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: fs, color: cardColor(card), lineHeight: 1.15, textAlign: 'center' }}>
          {RANKS[cardRank(card)]}<br />{SUITS[cardSuit(card)]}
        </span>
      ) : (
        <span style={{ fontSize: size === 'lg' ? 22 : 16, color: 'rgba(255,255,255,.2)' }}>+</span>
      )}
    </button>
  )
}

// ── Card picker ───────────────────────────────────────────────────────────────

function CardPicker({ selected, blocked, maxCards, title, onToggle, onDone }: {
  selected: Card[]; blocked: Card[]; maxCards: number
  title: string; onToggle: (c: Card) => void; onDone: () => void
}) {
  const sel = new Set(selected)
  const blk = new Set(blocked)
  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,.75)', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}
      onClick={onDone}
    >
      <div
        style={{ background: '#13101e', borderRadius: '20px 20px 0 0', padding: '18px 14px', paddingBottom: 'max(20px, env(safe-area-inset-bottom))' }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#f0dca0', letterSpacing: 1 }}>
            {title} ({selected.length}/{maxCards})
          </p>
          <button onClick={onDone} style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: '#c9a84c', padding: '5px 14px', borderRadius: 8, border: '1px solid rgba(201,168,76,.4)', background: 'rgba(201,168,76,.08)' }}>
            Done
          </button>
        </div>
        {/* Rank header */}
        <div style={{ display: 'flex', marginBottom: 4 }}>
          <div style={{ width: 22, flexShrink: 0 }} />
          <div style={{ display: 'flex', gap: 3, overflowX: 'auto' }}>
            {RANKS.map((r, i) => (
              <div key={i} style={{ width: 30, flexShrink: 0, textAlign: 'center', fontFamily: 'Georgia, serif', fontSize: 10, color: 'rgba(136,120,168,.5)' }}>{r}</div>
            ))}
          </div>
        </div>
        {/* Suit rows */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {([3, 2, 1, 0] as const).map(suitIdx => (
            <div key={suitIdx} style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
              <span style={{ width: 22, flexShrink: 0, textAlign: 'center', fontFamily: 'Georgia, serif', fontSize: 16, color: SUIT_COLORS[suitIdx] }}>
                {SUITS[suitIdx]}
              </span>
              <div style={{ display: 'flex', gap: 3, overflowX: 'auto' }}>
                {RANKS.map((_, rankIdx) => {
                  const card = makeCard(rankIdx, suitIdx)
                  const isSel = sel.has(card), isBlk = blk.has(card)
                  const canAdd = selected.length < maxCards || isSel
                  const disabled = isBlk || (!isSel && !canAdd)
                  return (
                    <button
                      key={rankIdx}
                      onClick={() => !disabled && onToggle(card)}
                      style={{
                        width: 30, height: 38, borderRadius: 6, flexShrink: 0,
                        background: isSel ? 'rgba(201,168,76,.25)' : isBlk ? 'rgba(239,68,68,.08)' : 'rgba(255,255,255,.07)',
                        border: isSel ? '1.5px solid #c9a84c' : isBlk ? '1px solid rgba(239,68,68,.25)' : '1px solid rgba(255,255,255,.1)',
                        color: isBlk ? 'rgba(239,68,68,.35)' : isSel ? '#f0dca0' : SUIT_COLORS[suitIdx],
                        fontFamily: 'Georgia, serif', fontWeight: isSel ? 700 : 400, fontSize: 13,
                        opacity: disabled && !isBlk ? 0.3 : 1,
                        cursor: disabled ? 'default' : 'pointer', transition: 'all .1s', touchAction: 'manipulation',
                      }}
                    >
                      {RANKS[rankIdx]}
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

// ── Result panel ──────────────────────────────────────────────────────────────

const ACTION_CFG = {
  FOLD:  { color: '#ef4444', bg: 'rgba(239,68,68,.12)',  border: 'rgba(239,68,68,.4)',  label: 'FOLD' },
  CHECK: { color: '#8878a8', bg: 'rgba(136,120,168,.1)', border: 'rgba(136,120,168,.35)', label: 'CHECK' },
  CALL:  { color: '#60a5fa', bg: 'rgba(96,165,250,.12)', border: 'rgba(96,165,250,.4)',  label: 'CALL' },
  RAISE: { color: '#c9a84c', bg: 'rgba(201,168,76,.12)', border: 'rgba(201,168,76,.4)',  label: 'RAISE / BET' },
} as const

function ResultPanel({ result }: { result: GtoResult }) {
  const cfg = ACTION_CFG[result.action]
  const lossRate = Math.max(0, 1 - result.equity - result.tieRate)
  return (
    <div style={{ borderRadius: 16, padding: 16, background: 'rgba(28,18,56,.5)', border: '1px solid rgba(201,168,76,.15)', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div>
        <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 7 }}>EQUITY</p>
        <div style={{ height: 10, borderRadius: 5, background: 'rgba(255,255,255,.08)', overflow: 'hidden', display: 'flex' }}>
          <div style={{ width: `${result.equity * 100}%`, background: '#22c55e', transition: 'width .4s' }} />
          <div style={{ width: `${result.tieRate * 100}%`, background: '#f59e0b', transition: 'width .4s' }} />
          <div style={{ width: `${lossRate * 100}%`, background: '#ef4444', transition: 'width .4s' }} />
        </div>
        <div style={{ display: 'flex', gap: 14, marginTop: 6 }}>
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#22c55e' }}>Win {(result.equity * 100).toFixed(0)}%</span>
          {result.tieRate > 0.005 && <span style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#f59e0b' }}>Tie {(result.tieRate * 100).toFixed(0)}%</span>}
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#ef4444' }}>Lose {(lossRate * 100).toFixed(0)}%</span>
        </div>
      </div>
      {result.handName && (
        <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>
          Best hand: <span style={{ color: '#f0dca0' }}>{result.handName}</span>
        </p>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ padding: '9px 22px', borderRadius: 10, background: cfg.bg, border: `1.5px solid ${cfg.border}`, fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 18, color: cfg.color, letterSpacing: 2, flexShrink: 0 }}>
          {cfg.label}
        </div>
        {result.betSize !== undefined && (
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 16, color: '#f0dca0' }}>${result.betSize.toLocaleString()}</p>
        )}
      </div>
      <p style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: '#8878a8', lineHeight: 1.65 }}>{result.reasoning}</p>
    </div>
  )
}

// ── Numeric input ─────────────────────────────────────────────────────────────

function NumInput({ label, value, onChange, sublabel }: { label: string; value: string; onChange: (v: string) => void; sublabel?: string }) {
  return (
    <div>
      <label style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase' }}>{label}</label>
      {sublabel && <span style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: 'rgba(136,120,168,.45)', marginLeft: 6 }}>{sublabel}</span>}
      <input
        type="number" inputMode="numeric" value={value} onChange={e => onChange(e.target.value)}
        style={{ marginTop: 5, width: '100%', borderRadius: 10, padding: '10px 12px', background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.12)', color: '#f0dca0', fontFamily: 'Georgia, serif', fontSize: 16, outline: 'none', boxSizing: 'border-box' }}
      />
    </div>
  )
}

// ── Main screen ───────────────────────────────────────────────────────────────

export function PokerScreen({ onBack }: { onBack: () => void }) {
  const [holeCards, setHoleCards]   = useState<Card[]>([])
  const [boardCards, setBoardCards] = useState<Card[]>([])
  const [picking, setPicking]       = useState<'hole' | 'board' | null>(null)

  const [numPlayers, setNumPlayers] = useState(6)
  const [myPosition, setMyPosition] = useState(0)      // index into POSITION_NAMES[numPlayers]
  const [myBet, setMyBet]           = useState('0')    // my chips committed this street
  const [myStack, setMyStack]       = useState('1000') // remaining chips (not including myBet)
  const [deadPot, setDeadPot]       = useState('0')    // chips from previous streets
  const [oppBets, setOppBets]       = useState<string[]>(Array(8).fill('0'))

  const [result, setResult]   = useState<GtoResult | null>(null)
  const [running, setRunning] = useState(false)

  // Derive pot and call amount from individual bets
  const positions      = POSITION_NAMES[numPlayers] ?? []
  const oppPositions   = positions.filter((_, i) => i !== myPosition) // labels for opponent inputs
  const numOpponents   = numPlayers - 1
  const oppBetsActive  = oppBets.slice(0, numOpponents).map(v => Number(v) || 0)
  const maxOppBet      = oppBetsActive.length > 0 ? Math.max(...oppBetsActive) : 0
  const myBetNum       = Number(myBet) || 0
  const toCall         = Math.max(0, maxOppBet - myBetNum)
  const totalPot       = (Number(deadPot) || 0) + myBetNum + oppBetsActive.reduce((s, v) => s + v, 0)
  const potOdds        = toCall > 0 ? toCall / (totalPot + toCall) : 0

  function toggleHole(card: Card) {
    setHoleCards(prev => prev.includes(card) ? prev.filter(c => c !== card) : prev.length >= 2 ? prev : [...prev, card])
    setResult(null)
  }
  function toggleBoard(card: Card) {
    setBoardCards(prev => prev.includes(card) ? prev.filter(c => c !== card) : prev.length >= 5 ? prev : [...prev, card])
    setResult(null)
  }

  const handleCalculate = useCallback(() => {
    if (holeCards.length < 2 || running) return
    setRunning(true)
    setTimeout(() => {
      const { equity, tieRate } = runMonteCarlo(holeCards, boardCards, numPlayers)
      const rec = getGtoRecommendation({
        hole: holeCards, board: boardCards, numPlayers,
        pot: totalPot, callAmount: toCall,
        myStack: Number(myStack) || 1000,
        myPosition,
        equity, tieRate,
      })
      setResult(rec)
      setRunning(false)
    }, 16)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holeCards, boardCards, numPlayers, totalPot, toCall, myStack, myPosition, running])

  const handDesc   = holeCards.length === 2 ? describeHand(holeCards, boardCards) : ''
  const boardStage = boardCards.length === 3 ? 'Flop' : boardCards.length === 4 ? 'Turn' : boardCards.length === 5 ? 'River' : ''
  const canCalc    = holeCards.length === 2 && !running

  return (
    <div className="min-h-dvh flex flex-col" style={{ background: '#0c0b10', paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      {/* Header */}
      <div style={{ padding: '16px 18px 10px', display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0 }}>
        <button onClick={onBack} style={{ fontFamily: 'Georgia, serif', fontSize: 20, color: 'rgba(201,168,76,.8)', touchAction: 'manipulation' }}>←</button>
        <div>
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 18, color: '#f0dca0', letterSpacing: 2 }}>GTO POKER</p>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8', letterSpacing: 2 }}>EQUITY CALCULATOR</p>
        </div>
      </div>

      {/* Scrollable body */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '4px 18px 40px', display: 'flex', flexDirection: 'column', gap: 22 }}>

        {/* ── Table setup ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Player count */}
          <div>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 10 }}>Players at Table</p>
            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
              {[2,3,4,5,6,7,8,9].map(n => (
                <button key={n} onClick={() => { setNumPlayers(n); setMyPosition(0); setResult(null) }}
                  style={{ width: 40, height: 40, borderRadius: 10, background: numPlayers===n ? 'rgba(201,168,76,.2)' : 'rgba(255,255,255,.06)', border: numPlayers===n ? '1.5px solid #c9a84c' : '1px solid rgba(255,255,255,.1)', color: numPlayers===n ? '#f0dca0' : '#8878a8', fontFamily: '"Cinzel", Georgia, serif', fontWeight: numPlayers===n ? 700 : 400, fontSize: 15, transition: 'all .12s', touchAction: 'manipulation' }}>
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* My position */}
          <div>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 10 }}>My Position</p>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {positions.map((pos, idx) => (
                <button key={pos} onClick={() => { setMyPosition(idx); setResult(null) }}
                  style={{ padding: '7px 12px', borderRadius: 10, background: myPosition===idx ? 'rgba(201,168,76,.2)' : 'rgba(255,255,255,.06)', border: myPosition===idx ? '1.5px solid #c9a84c' : '1px solid rgba(255,255,255,.1)', color: myPosition===idx ? '#f0dca0' : '#8878a8', fontFamily: '"Cinzel", Georgia, serif', fontWeight: myPosition===idx ? 700 : 400, fontSize: 12, letterSpacing: 1, transition: 'all .12s', touchAction: 'manipulation' }}>
                  {pos}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ── My cards ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 10 }}>
              My Hole Cards{handDesc && <span style={{ color: '#c9a84c', letterSpacing: 1 }}> — {handDesc}</span>}
            </p>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <CardChip card={holeCards[0]} onClick={() => setPicking('hole')} />
              <CardChip card={holeCards[1]} onClick={() => setPicking('hole')} />
              {holeCards.length > 0 && (
                <button onClick={() => { setHoleCards([]); setResult(null) }} style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.55)', marginLeft: 4, touchAction: 'manipulation' }}>clear</button>
              )}
            </div>
          </div>

          <div>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 10 }}>
              Board{boardStage && <span style={{ color: '#c9a84c' }}> — {boardStage}</span>}
            </p>
            <div style={{ display: 'flex', gap: 7, alignItems: 'center' }}>
              {[0,1,2,3,4].map(i => <CardChip key={i} card={boardCards[i]} size="sm" onClick={() => setPicking('board')} />)}
              {boardCards.length > 0 && (
                <button onClick={() => { setBoardCards([]); setResult(null) }} style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.55)', marginLeft: 2, touchAction: 'manipulation' }}>clear</button>
              )}
            </div>
          </div>
        </div>

        {/* ── Bets this round ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase' }}>Bets This Round</p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <NumInput label="My Bet" sublabel="(this street)" value={myBet} onChange={v => { setMyBet(v); setResult(null) }} />
            <NumInput label="My Stack" sublabel="(remaining)" value={myStack} onChange={v => { setMyStack(v); setResult(null) }} />
          </div>

          <NumInput label="Dead Pot" sublabel="(prev streets, 0 if pre-flop)" value={deadPot} onChange={v => { setDeadPot(v); setResult(null) }} />

          {/* Opponent bets — labeled by position */}
          <div>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 10 }}>Opponent Bets</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {oppPositions.map((pos, i) => (
                <NumInput key={pos} label={pos}
                  value={oppBets[i]}
                  onChange={v => setOppBets(prev => { const n = [...prev]; n[i] = v; return n })}
                />
              ))}
            </div>
          </div>

          {/* Derived summary */}
          <div style={{ borderRadius: 12, padding: '10px 14px', background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.08)', display: 'flex', gap: 20, flexWrap: 'wrap' }}>
            <div>
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase' }}>TOTAL POT</p>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 18, color: '#f0dca0', marginTop: 2 }}>${totalPot.toLocaleString()}</p>
            </div>
            <div>
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase' }}>TO CALL</p>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 18, color: toCall > 0 ? '#60a5fa' : 'rgba(136,120,168,.4)', marginTop: 2 }}>${toCall.toLocaleString()}</p>
            </div>
            {potOdds > 0 && (
              <div>
                <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase' }}>POT ODDS</p>
                <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 18, color: '#8878a8', marginTop: 2 }}>{(potOdds * 100).toFixed(0)}%</p>
              </div>
            )}
          </div>
        </div>

        {/* ── Calculate ── */}
        <button
          onClick={handleCalculate} disabled={!canCalc}
          style={{ padding: '15px 0', borderRadius: 14, background: canCalc ? 'linear-gradient(145deg, #e2c97e, #c9a84c)' : 'rgba(201,168,76,.08)', color: canCalc ? '#16101f' : 'rgba(201,168,76,.3)', fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 15, letterSpacing: 2, border: 'none', cursor: canCalc ? 'pointer' : 'default', transition: 'all .15s', touchAction: 'manipulation' }}
        >
          {running ? 'Calculating…' : holeCards.length < 2 ? 'Select Your Hole Cards First' : 'Calculate GTO Action'}
        </button>

        {result && <ResultPanel result={result} />}

        <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: 'rgba(136,120,168,.35)', textAlign: 'center', lineHeight: 1.6 }}>
          Equity via Monte Carlo (2000 iterations). GTO approximation — actual solver outputs vary.
        </p>
      </div>

      {picking && (
        <CardPicker
          selected={picking === 'hole' ? holeCards : boardCards}
          blocked={picking === 'hole' ? boardCards : holeCards}
          maxCards={picking === 'hole' ? 2 : 5}
          title={picking === 'hole' ? 'Select Hole Cards' : 'Select Board Cards'}
          onToggle={picking === 'hole' ? toggleHole : toggleBoard}
          onDone={() => setPicking(null)}
        />
      )}
    </div>
  )
}
