// The Nile Sunset v2 screens, as the mockup draws them (its markup and classes, scoped under .w7n), driven by the
// real game's choices. Each one keeps the props of the panel it replaces in Views.tsx.
import { useState } from 'react'
import { cue as playCue } from '../../../audio/useSound'
import type { Age, Card, ProgressToken, Wonder } from '../../../types/duel'
import type { CostView } from '../view'
import { wonderRow } from './effectRows'
import { WONDER_KEY, emblemSvg, toneVars } from './ids'
import { CardFace } from './CardFace'
import { NileShell, Head, Foot, Svg } from './Shell'
import { isvg, wArt, wRow, TOK } from './gen/kit.js'

const tokenText = (t: ProgressToken) => {
  const e = t.effects.find(x => x.kind === 'text')
  return e && e.kind === 'text' ? e.text : t.short
}
const bare = { background: 'none', border: 0, color: 'inherit', padding: 0, font: 'inherit', textAlign: 'inherit' } as const

/** The orbit: progress tokens around a hub; the chosen one fills the middle. (A science pair, or the Great Library.) */
export function NileProgress({ title, line, tokens, picked, onPick, onTake, watching, chosen }: {
  /** watching: the opponent's name while they choose (no Take button); chosen: the token id they took (ringed ~900ms) */
  watching?: string; chosen?: string
  title: string; line: string; tokens: ProgressToken[]; picked?: string; onPick?: (id: string) => void; onTake?: () => void
}) {
  const sel = tokens.find(t => t.id === picked)
  const pos = tokens.map((_, i) => { const a = (-90 + i * 360 / tokens.length) * Math.PI / 180; return [50 + 38 * Math.cos(a), 50 + 36 * Math.sin(a)] })
  return (
    <NileShell kind="cosmos" cls="tokp">
      <Head kick={title} title="Choose a progress token" />
      <div className="orb">
        <svg className="olines">{tokens.map((t, i) => <line key={t.id} x1="50%" y1="50%" x2={`${pos[i][0].toFixed(1)}%`} y2={`${pos[i][1].toFixed(1)}%`} className={picked === t.id ? 'on' : ''} />)}</svg>
        <div className="ring r1" /><div className="ring r2" />
        <div className={`octr ${sel ? 'on' : ''}`}>{sel ? <Svg html={isvg(sel.id, 110, '#ffe3ae', '#1a1040')} /> : <i>?</i>}</div>
        {tokens.map((t, i) => (
          <button type="button" key={t.id} data-sfx={picked === t.id ? 'unselect' : 'select'} className={`otk ${picked === t.id ? 'sel' : ''} ${chosen === t.id ? 'chosen' : ''}`} aria-pressed={picked === t.id} onClick={() => onPick?.(t.id)}
            style={{ ...bare, left: `${pos[i][0].toFixed(1)}%`, top: `${pos[i][1].toFixed(1)}%`, ['--d' as string]: `${(i * 0.5).toFixed(1)}s` }}>
            <div className="tkr"><Svg html={isvg(t.id, 34, '#ffe3ae', '#1a1040')} /></div><small>{TOK[t.id]?.[0] ?? t.name}</small>
          </button>
        ))}
      </div>
      <div className="odesc"><b>{sel ? sel.name : 'Tap a token'}</b><span>{sel ? tokenText(sel) : line}</span></div>
      <Foot>{watching
        ? <button type="button" className="go off" disabled>{watching} is choosing…</button>
        : <button type="button" data-sfx="confirm" className={`go ${sel ? '' : 'off'}`} disabled={!sel} onClick={onTake}>{sel ? `Take ${sel.name}` : 'Tap a token'}</button>}</Foot>
    </NileShell>
  )
}

/** Their cards (or the discard pile) laid out as real card faces: tap one, then act. */
export function NileCardPick({ title, line, cards, picked, onPick, action, onAct }: {
  title: string; line: string; cards: Card[]; picked?: string; onPick?: (id: string) => void; action: (c: Card) => string; onAct?: () => void
}) {
  const sel = cards.find(c => c.id === picked)
  const rebuild = cards.length > 0 && action(cards[0]).startsWith('Build')
  const kind = rebuild ? 'tomb' : cards[0]?.colour === 'brown' ? 'gold' : 'red'
  const n = cards.length
  const w = n <= 2 ? 132 : n <= 4 ? 112 : 92
  return (
    <NileShell kind={kind} cls="targ">
      <Head kick="Your move" title={title} />
      <p className="lead">{line}</p>
      <div className={`ctg n${Math.min(n, 6)}`}>
        {cards.map(c => (
          <button type="button" key={c.id} data-sfx={picked === c.id ? 'unselect' : 'select'} className={`ctl ${picked === c.id ? 'sel ' + (rebuild ? 'up' : 'x') : ''}`} aria-pressed={picked === c.id} onClick={() => onPick?.(c.id)} style={bare}>
            <CardFace card={c} width={w} />
            <b>{c.name}</b>
          </button>
        ))}
      </div>
      <Foot><button type="button" data-sfx="confirm" className={`go ${rebuild ? '' : 'red'} ${sel ? '' : 'off'}`} disabled={!sel} onClick={onAct}>{sel ? action(sel) : 'Tap a card'}</button></Foot>
    </NileShell>
  )
}

/** Who begins the next Age: two sides, tap one, confirm. */
export function NileStarter({ age, reason, theirName, onYou, onThem, you = 'You', picked, onPick }: {
  age: Age; reason: string; theirName: string; onYou?: () => void; onThem?: () => void; you?: string; picked?: 'you' | 'them'; onPick?: (w: 'you' | 'them') => void
}) {
  const side = (w: 'you' | 'them', name: string, t: string) => (
    <button type="button" key={w} data-sfx={picked === w ? 'unselect' : 'select'} className={`pc ${w === 'you' ? 'me' : 'opp'} ${picked === w ? 'rdy' : ''}`} aria-pressed={picked === w} onClick={() => onPick?.(w)} style={bare}>
      <div className="aura" /><i className="mono">{name[0]}</i>
      <div className="nmb"><span>{t}</span><b>{name}</b><i className="torch">{picked === w ? 'First turn' : 'Tap to choose'}</i></div>
    </button>
  )
  return (
    <NileShell kind="dawn" cls="first">
      <Head kick={`Age ${['', 'I', 'II', 'III'][age]} is about to begin`} title="Who plays first?" />
      <p className="lead">{reason}</p>
      <div className="vs3 pick">{side('you', you, 'I will begin')}{side('them', theirName, `${theirName} begins`)}<div className="vsm"><span>VS</span></div></div>
      <Foot><button type="button" data-sfx="confirm" className={`go ${picked ? '' : 'off'}`} disabled={!picked} onClick={picked === 'you' ? onYou : onThem}>{picked ? 'Confirm' : 'Choose who begins'}</button></Foot>
    </NileShell>
  )
}

/** The lobby, as a versus screen. */
export function NileLobby({ code, host, guest, isHost, away, error, onStart, onRules, onLeave, extra, guestBot, onAddBot, onRemoveBot }: {
  code: string; host: string; guest?: string; isHost: boolean; away?: boolean; error?: string; onStart?: () => void; onRules?: () => void; onLeave?: () => void; extra?: React.ReactNode
  /** the guest seat is a bot; the host can add one to an empty seat or remove it */
  guestBot?: boolean; onAddBot?: () => void; onRemoveBot?: () => void
}) {
  const [copied, setCopied] = useState(false)
  const me = isHost ? host : guest ?? ''
  const other = isHost ? guest : host
  const col = (who: 'me' | 'opp', name: string | undefined, mine: boolean, hostSide: boolean, bot = false) => name
    ? <div className={`pc ${who} rdy`}><div className="aura" /><i className="mono">{name[0]}</i><div className="nmb"><span>{mine ? 'You' : bot ? 'Bot' : 'Rival'}{hostSide ? ' · Host' : ''}</span><b>{name}</b>{bot && isHost && onRemoveBot && <div className="pbtns"><button type="button" data-sfx="leave" className="alt" onClick={onRemoveBot}>Remove bot</button></div>}</div></div>
    : <div className="pc empty"><div className="aura" /><i className="mono">?</i><div className="nmb"><span>Room code <u>{code}</u></span><b>Empty seat</b><div className="pbtns"><span style={{ fontSize: 13, opacity: 0.85 }}>Read the code to the other player</span>{isHost && onAddBot && <button type="button" data-sfx="confirm" className="alt" onClick={onAddBot}>Add a bot</button>}</div></div></div>
  return (
    <NileShell kind="dusk" cls="lobby">
      <div className="lhead">
        <button type="button" data-sfx="leave" className="back" aria-label={isHost ? 'Close the room' : 'Leave the room'} onClick={onLeave}>‹</button>
        <div><i>7 Wonders Duel</i><b>Lobby</b></div>
        <button type="button" data-sfx="sheetOpen" className="code" aria-label="How to play" onClick={onRules} style={{ ...bare, textAlign: 'center' }}><small>ROOM</small><b>{code}</b><span>?</span></button>
      </div>
      <button type="button" data-sfx="copy" className="rcode" aria-label={`Room code ${code.split('').join(' ')}. Tap to copy`} onClick={() => { void navigator.clipboard?.writeText(code).catch(() => {}); setCopied(true); playCue('duel', 'copied'); window.setTimeout(() => setCopied(false), 1500) }} style={bare}>
        <small>{copied ? 'COPIED' : 'ROOM CODE'}</small><b>{code}</b>
      </button>
      <div className="vs3">{col('me', me, true, isHost)}{col('opp', other, false, !isHost, isHost ? !!guestBot : false)}<div className="vsm"><span>VS</span></div></div>
      {extra}
      <Foot note={error ?? (other && away ? `${other} stepped away` : other ? (isHost ? 'Both players are here' : `Waiting for ${host} to start`) : 'Waiting for a second player')}>
        {isHost
          ? <button type="button" data-sfx="startGame" className={`go ${other ? '' : 'off'}`} disabled={!other} onClick={onStart}>{other ? 'Start the draft' : 'Waiting for a player'}</button>
          : <button type="button" className="go off" disabled>Waiting for {host}</button>}
      </Foot>
    </NileShell>
  )
}

export interface WonderChoice { wonder: Wonder; state: 'open' | 'built' | 'out'; cost: CostView | null; can: boolean }
/** Build a Wonder with the lifted card: your four, each with what it costs you now. */
export function NileWonderPick({ cardName, items, picked, onPick, onRead, onBuild, onClose, busy }: {
  cardName: string; items: WonderChoice[]; picked: string | null; onPick: (id: string) => void; onRead: (id: string) => void
  onBuild: () => void; onClose: () => void; busy?: boolean
}) {
  const sel = items.find(i => i.wonder.id === picked)
  return (
    <NileShell kind="site" cls="wpick">
      <Head kick={`The ${cardName} goes under it`} title="Raise a wonder" onBack={onClose} />
      <div className="wg3">
        {items.map(({ wonder, state, cost, can }) => {
          const label = state === 'built' ? 'Built' : state === 'out' ? 'Lost' : !cost ? 'Lost' : cost.kind === 'short' ? 'Too dear' : cost.coins === 0 ? 'Ready' : `${cost.coins} coins`
          const tone = state !== 'open' ? 'r' : cost?.kind === 'short' ? 'r' : cost && cost.coins === 0 ? 'g' : 'y'
          const s = picked === wonder.id
          return (
            <div key={wonder.id} className={`wc3 wp ${s ? 'sel' : ''} ${state === 'built' ? 'built' : can ? '' : 'no'}`} style={toneVars(wonder.id)} data-w={wonder.id}>
              <button type="button" data-duel={'wonder:' + wonder.id} data-sfx={s ? 'unselect' : 'wonderPick'} aria-pressed={s} disabled={!can} onClick={() => onPick(wonder.id)} style={{ ...bare, display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0, width: '100%', height: '100%', minHeight: 0 }}>
                <div className="wa3"><Svg html={wArt(WONDER_KEY[wonder.id] ?? 'pyramids', true)} /><em className={tone}>{label}</em></div>
                <b>{wonder.name.replace(/^The /, '')}</b>
                <div className="whair" />
                <div className="wcost"><Svg html={wRow([...wonder.cost], 150, 20, '#fbeed8', 14)} /></div>
                <div className="weff"><Svg html={wRow(wonderRow(wonder), 150, 20, '#fbeed8', 15)} /></div>
                {s && <i className="tick">✓</i>}
              </button>
              {state === 'built' && <span className="seal">Built</span>}
              <div className="wm" aria-hidden><Svg html={emblemSvg(wonder.id)} /></div>
              <button type="button" data-sfx="read" aria-label={`Read ${wonder.name}`} onClick={() => onRead(wonder.id)} className="wi" style={{ display: 'grid', placeItems: 'center', padding: 0 }}>i</button>
            </div>
          )
        })}
      </div>
      <Foot note="Seven Wonders may be built in all"><button type="button" data-duel="confirm" data-sfx="confirm" className={`go ${sel && !busy ? '' : 'off'}`} disabled={!sel || busy} onClick={onBuild}>{sel ? `Build ${sel.wonder.name.replace(/^The /, '')}` : 'Choose a wonder'}</button></Foot>
    </NileShell>
  )
}

export interface NileCountRow { key: string; label: string; you: number; them: number; mark: React.ReactNode }
/** The ending: the victor in the Nile hero, both totals, then the count row by row (or the military / science win in its place). */
export function NileEnd({ title, line, rows, shown, youName = 'You', themName, children, isHost, hostName, won, rowClass, heroClass, heroIcon = 'vp', onSkip, onPlayAgain, onCities, onLeave }: {
  /** the hero's glyph (a kit icon name; the victory point by default) */ heroIcon?: string
  title: string; line: React.ReactNode; rows?: NileCountRow[]; shown?: number; youName?: string; themName: string; children?: React.ReactNode
  isHost: boolean; hostName: string; won?: boolean; rowClass?: (i: number) => string | undefined; heroClass?: string
  onSkip?: () => void; onPlayAgain?: () => void; onCities?: () => void; onLeave?: () => void
}) {
  const n = shown ?? rows?.length ?? 0
  const tot = (k: 'you' | 'them') => (rows ?? []).slice(0, n).reduce((a, r) => a + r[k], 0)
  const counting = !!rows && n < rows.length
  return (
    <NileShell kind={won === false ? 'storm' : 'gold'} cls="score">
      <div className={`sh ${heroClass ?? ''}`}><div className="sport"><Svg html={isvg(heroIcon, 150, '#f1c65a', '#000')} /></div><div className="swt"><i>{line}</i><b>{title}</b></div></div>
      {rows ? (
        <>
          <div className="sbig"><div className={`sp me ${won ? 'w' : ''}`}><b>{tot('you')}</b><small>{youName}</small></div><div className="sv">–</div><div className={`sp opp ${won === false ? 'w' : ''}`}><b>{tot('them')}</b><small>{themName}</small></div></div>
          <div className="stab" role="table" aria-label="The count">
            {rows.map((r, i) => (
              <div key={r.key} role="row" className={`srow ${i < n ? rowClass?.(i) ?? '' : ''}`} style={{ ['--i' as string]: i, opacity: i < n ? 1 : 0.3 }}>
                <span className="sn"><i style={{ background: 'transparent', display: 'grid', placeItems: 'center' }}>{r.mark}</i>{r.label}</span>
                <b className={i < n && r.you >= r.them ? 'hi' : ''}>{i < n ? r.you : '·'}</b><b className={i < n && r.them > r.you ? 'hi' : ''}>{i < n ? r.them : '·'}</b>
              </div>
            ))}
          </div>
        </>
      ) : <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>{children}</div>}
      <Foot note={counting ? undefined : isHost ? 'Same players, same settings, a fresh draft' : undefined}>
        {counting
          ? <button type="button" data-sfx="skip" className="go alt" onClick={onSkip}>Tap to skip the count</button>
          : <>
              {isHost ? <button type="button" data-sfx="startGame" className="go" onClick={onPlayAgain}>Play again</button> : <button type="button" className="go off" disabled>Waiting for {hostName} to play again</button>}
              <div className="two" style={{ marginTop: 8 }}><button type="button" data-sfx="cityOpen" className="go alt" onClick={onCities}>Both cities</button><button type="button" data-sfx="leave" className="go alt" onClick={onLeave}>Leave</button></div>
            </>}
      </Foot>
    </NileShell>
  )
}
