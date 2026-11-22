// CHAT, the LOG sheet's second tab (final_A/dc-chat §5): the messages (bottom-anchored, split by turn), the quick
// phrases, the box and its hint. And the switch rows for muting (§6).
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { DcChatMsg } from '../../../types/dc'
import { DC_BUBBLE_MAX, DC_CHAT_MAX } from '../../../types/dc'
import { color, font, night } from '../tokens'
import { useDcNight } from '../night'
import { HeroDisc } from '../marks'
import type { HeroId } from '../types'
import { heroName } from '../view'
import { heroTone } from './heroTalk'

export const PHRASES = ['Nice!', 'Your turn!', 'Hurry up!', 'Ouch.', 'Don’t buy that!', 'Good game', 'Come at me', 'Too easy', 'Not today']

type Players = Record<string, { name: string; hero?: string }>

/** The 44-high LOG | CHAT control; CHAT carries the unread count while you're on LOG. */
export function LogChatTabs({ tab, onTab, unread }: { tab: 'log' | 'chat'; onTab: (t: 'log' | 'chat') => void; unread: number }) {
  const dark = useDcNight()
  const seg = (id: 'log' | 'chat', label: string) => {
    const on = tab === id
    return (
      <button data-sfx="tab" role="tab" aria-selected={on} onClick={() => onTab(id)}
        style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, border: 0, margin: 0, cursor: 'pointer', fontFamily: font.display, fontSize: 20, letterSpacing: '.06em',
          background: on ? (dark ? night.mysticDeep : color.ink) : 'transparent', color: on ? (dark ? color.white : color.gold) : 'inherit' }}>
        {label}
        {id === 'chat' && tab === 'log' && unread > 0 ? (
          <span style={{ minWidth: 20, height: 20, padding: '0 5px', boxSizing: 'border-box', borderRadius: 10, background: color.alarm, color: color.white, fontFamily: font.display, fontSize: 13, lineHeight: '20px', textAlign: 'center' }}>{unread > 9 ? '9+' : unread}</span>
        ) : null}
      </button>
    )
  }
  return (
    <div role="tablist" style={{ display: 'flex', flex: 1, height: 44, border: '2.5px solid ' + (dark ? night.mystic : color.ink), borderRadius: 8, overflow: 'hidden', boxSizing: 'border-box' }}>
      {seg('log', 'LOG')}{seg('chat', 'CHAT')}
    </div>
  )
}

/** How far the on-screen keyboard reaches up (the visual viewport's bottom against the screen's), so the box rides it. */
function useKeyboardInset() {
  const [inset, setInset] = useState(0)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const on = () => setInset(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)))
    vv.addEventListener('resize', on); vv.addEventListener('scroll', on)
    return () => { vv.removeEventListener('resize', on); vv.removeEventListener('scroll', on) }
  }, [])
  return inset
}

export function ChatPane({ msgs, me, players, onSend }: { msgs: DcChatMsg[]; me: string; players: Players; onSend: (text: string) => void }) {
  const dark = useDcNight()
  const [text, setText] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const kb = useKeyboardInset()
  // bottom-anchored: the newest in view, as messages come and as the keyboard shortens the list
  useLayoutEffect(() => { const l = list.current; if (l) l.scrollTop = l.scrollHeight }, [msgs.length, kb])
  const send = (t: string) => { const v = t.trim(); if (!v) return; onSend(v.slice(0, DC_CHAT_MAX)) }
  const typed = text.trim()
  const ink = dark ? color.card : color.ink
  const muted = dark ? '#a8998a' : '#6a5a48'
  const turnLabel = (pid?: string) => !pid ? '' : (pid === me ? 'YOUR' : (players[pid]?.name ?? '').toUpperCase() + '’S') + (dark ? ' SPELL' : ' TURN')
  const rows: React.ReactNode[] = []
  let turn: string | undefined
  for (const m of msgs) {
    if (m.turn && m.turn !== turn) {
      turn = m.turn
      rows.push(
        <div key={'t' + m.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.08em', color: dark ? '#a8998a' : '#7a6a58' }}>
          <span style={{ flex: 1, height: 1.5, background: 'currentColor', opacity: 0.4 }} />{turnLabel(m.turn)}<span style={{ flex: 1, height: 1.5, background: 'currentColor', opacity: 0.4 }} />
        </div>,
      )
    }
    const mine = m.from === me
    const p = players[m.from]
    rows.push(
      <div key={m.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', justifyContent: mine ? 'flex-end' : undefined }}>
        {mine ? null : <HeroDisc hero={p?.hero as HeroId | undefined} size={30} />}
        <div style={{ minWidth: 0, maxWidth: '78%', flex: '0 1 auto' }}>
          {mine ? null : (
            <div style={{ fontFamily: font.display, fontSize: 14, lineHeight: 1, letterSpacing: '.05em', margin: '2px 0 3px', color: heroTone(p?.hero, dark ? 'light' : 'dark') }}>
              {(p?.name ?? '').toUpperCase()}{p?.hero ? ' · ' + heroName(p.hero) : ''}
            </div>
          )}
          <p style={{ margin: 0, padding: '5px 9px', fontFamily: font.body, fontWeight: 600, fontSize: 15, lineHeight: 1.25, overflowWrap: 'anywhere', textWrap: 'pretty',
            borderRadius: mine ? '12px 4px 12px 12px' : '4px 12px 12px 12px',
            ...(mine ? { background: dark ? night.mysticDeep : color.gold, color: dark ? color.white : color.ink, border: '2px solid ' + (dark ? night.mystic : color.ink) }
              : { background: dark ? night.ground : color.white, color: ink, border: '2px solid ' + (dark ? 'rgba(246,238,219,.25)' : color.ink) }) } as React.CSSProperties}>{m.text}</p>
        </div>
      </div>,
    )
  }
  return (
    <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', paddingBottom: kb }}>
      <div ref={list} style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', padding: '4px 12px', display: 'flex', flexDirection: 'column', gap: 9 }}>
        {msgs.length ? <><div style={{ marginTop: 'auto' }} />{rows}</> : (
          <div style={{ margin: 'auto', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center' }}>
            <div style={{ fontFamily: font.display, fontSize: 24, letterSpacing: '.05em' }}>NO MESSAGES YET</div>
            <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 14, lineHeight: 1.35, maxWidth: 250, opacity: 0.85 }}>Tap a phrase or type one. Short ones pop over your seat for everyone.</div>
          </div>
        )}
      </div>
      <div style={{ flex: 'none', display: 'flex', gap: 6, padding: '8px 12px 0', overflowX: 'auto', scrollbarWidth: 'none' }}>
        {PHRASES.map(t => (
          <button key={t} data-sfx="chatSend" onClick={() => send(t)} style={{ flex: 'none', height: 40, padding: '0 13px', borderRadius: 20, border: '2px solid ' + (dark ? night.mystic : color.ink), boxSizing: 'border-box',
            background: dark ? night.ground : color.white, color: ink, fontFamily: font.body, fontWeight: 700, fontSize: 14.5, whiteSpace: 'nowrap', cursor: 'pointer' }}>{t}</button>
        ))}
      </div>
      <form onSubmit={e => { e.preventDefault(); if (typed) { send(text); setText('') } }} style={{ flex: 'none', display: 'flex', gap: 8, padding: '8px 12px 0' }}>
        <input value={text} onChange={e => setText(e.target.value.slice(0, DC_CHAT_MAX))} maxLength={DC_CHAT_MAX} placeholder="Say something…" aria-label="Message" enterKeyHint="send"
          style={{ flex: 1, minWidth: 0, height: 48, border: '2.5px solid ' + (dark ? night.mystic : color.ink), borderRadius: 8, background: dark ? night.tfBox : color.white, color: ink, padding: '0 12px',
            fontFamily: font.body, fontWeight: 600, fontSize: 16, boxSizing: 'border-box', outline: 'none' }} />
        <button type="submit" data-sfx="chatSend" disabled={!typed} style={{ height: 48, padding: '0 12px', border: '2.5px solid ' + color.ink, borderRadius: 6, background: color.gold, color: color.ink, fontFamily: font.display, fontSize: 19,
          letterSpacing: '.04em', boxShadow: '3px 3px 0 #000', boxSizing: 'border-box', opacity: typed ? 1 : 0.45, cursor: typed ? 'pointer' : 'default' }}>SEND</button>
      </form>
      <div style={{ flex: 'none', padding: '4px 12px 0', fontFamily: font.body, fontWeight: 600, fontSize: 11.5, color: muted, display: 'flex', justifyContent: 'space-between', gap: 8, whiteSpace: 'nowrap' }}>
        {typed ? <><span>{typed.length <= DC_BUBBLE_MAX ? 'Short · pops over your seat for 3 s' : 'Long · goes to CHAT only, no bubble'}</span><span>{typed.length}/{DC_CHAT_MAX}</span></>
          : <span>Up to 40 characters pop over your seat</span>}
      </div>
      <div style={{ flex: 'none', height: kb ? 8 : 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 10px)' }} />
    </div>
  )
}

/** A 52 × 32 switch (§6). */
export function TalkSwitch({ on, onToggle, label }: { on: boolean; onToggle: () => void; label: string }) {
  const dark = useDcNight()
  return (
    <button data-sfx="toggle" role="switch" aria-checked={on} aria-label={label} onClick={onToggle}
      style={{ flex: 'none', minHeight: 44, padding: 0, border: 0, background: 'transparent', display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
      <span style={{ position: 'relative', width: 52, height: 32, borderRadius: 16, boxSizing: 'border-box', border: '2px solid ' + (dark ? night.mystic : color.ink),
        background: on ? (dark ? night.mysticDeep : color.ink) : (dark ? night.ground : '#c8bca8'), transition: 'background 160ms' }}>
        <span style={{ position: 'absolute', top: 2, left: on ? 22 : 2, width: 24, height: 24, borderRadius: '50%', boxSizing: 'border-box', border: '2px solid ' + (dark ? night.mystic : color.ink),
          background: on ? color.gold : color.white, transition: 'left 160ms cubic-bezier(.2,.8,.2,1)' }} />
      </span>
    </button>
  )
}

/** A setting: its name (Bangers 19), what it does, and the switch. */
export function TalkSetRow({ title, note, on, onToggle, top, bottom }: { title: string; note: string; on: boolean; onToggle: () => void; top?: boolean; bottom?: boolean }) {
  const dark = useDcNight()
  const rule = '2px solid ' + (dark ? 'rgba(246,238,219,.15)' : 'rgba(43,33,25,.15)')
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', minHeight: 44, borderTop: top ? rule : undefined, borderBottom: bottom ? rule : undefined }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: font.display, fontSize: 19, letterSpacing: '.04em' }}>{title}</div>
        <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 13, lineHeight: 1.3, color: dark ? '#bfb3a3' : color.muted, textWrap: 'pretty' } as React.CSSProperties}>{note}</div>
      </div>
      <TalkSwitch on={on} onToggle={onToggle} label={title} />
    </div>
  )
}
