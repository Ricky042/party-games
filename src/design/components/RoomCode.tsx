import { useState } from 'react'
import { C, T } from '../tokens'
import { Icon } from '../icons'
import { chunkCode, spellCode } from '../utils'
import { SecondaryButton } from './Buttons'

/** Share the room: Web Share API, copy as the fallback ("Copied" for 2 s). */
function useShare(code: string) {
  const [copied, setCopied] = useState(false)
  async function share() {
    const url = `${window.location.origin}${window.location.pathname}?join=${encodeURIComponent(code)}`
    const text = `Join my Party Games room. The code is ${chunkCode(code)}.`
    try {
      if (navigator.share) { await navigator.share({ title: 'Party Games', text, url }); return }
    } catch { return /* user dismissed the share sheet */ }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* clipboard blocked; nothing else to fall back to */ }
  }
  return { copied, share }
}

/**
 * Room code display: T.code 44 as `K7Q M2X`, a compact Share button (Web Share API,
 * copy as fallback). Screen readers get the code spelled out.
 * Round 8 (lobby2):
 * - `iconShare`: Share as a 44 × 44 icon button (the lobby objects, where the code and a labelled button don't
 *   both fit at 360 wide).
 * - `tone: 'ink'`: on a light surface (paper, manila, enamel, parchment) the code is in `ink` and the Share icon is
 *   outlined in ink.
 */
export function RoomCode({ code, centered, iconShare, noShare, tone = 'chalk', ink = C.ink }: {
  code: string
  centered?: boolean
  iconShare?: boolean
  /** The code alone, with no Share button (Clocktower's spirit board). */
  noShare?: boolean
  tone?: 'chalk' | 'ink'
  ink?: string
}) {
  const { copied, share } = useShare(code)
  const label = copied ? 'Copied' : 'Share the room'
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: centered ? 'center' : 'space-between', gap: 12 }}>
        <span style={{ ...T.code, color: tone === 'ink' ? ink : C.chalk, whiteSpace: 'nowrap' }} aria-label={`Room code ${spellCode(code)}`}>
          {chunkCode(code)}
        </span>
        {noShare ? null : tone === 'ink' ? (
          <button type="button" className="pg-focus" onClick={share} aria-label={label}
            style={{ width: 44, height: 44, flex: 'none', borderRadius: 10, border: `1.5px solid ${ink}`, color: ink, background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', touchAction: 'manipulation' }}>
            <Icon name={copied ? 'check' : 'share'} size={20} />
          </button>
        ) : iconShare ? (
          <SecondaryButton compact icon={copied ? 'check' : 'share'} label="" ariaLabel={label} onClick={share} style={{ width: 44, padding: 0, gap: 0 }} />
        ) : (
          <SecondaryButton
            compact icon={copied ? 'check' : 'share'} label={copied ? 'Copied' : 'Share'} onClick={share}
            style={{ width: 'auto', padding: '0 14px' }}
          />
        )}
      </div>
    </div>
  )
}
