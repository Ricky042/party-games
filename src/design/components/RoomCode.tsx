import { useState } from 'react'
import { C, T } from '../tokens'
import { chunkCode, spellCode } from '../utils'
import { SecondaryButton } from './Buttons'

/**
 * Room code display: T.code 44 as `K7Q M2X`, a compact Share button (Web Share API,
 * copy as fallback) and "Read it out: K 7 Q, M 2 X." underneath.
 */
export function RoomCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false)

  async function share() {
    const url = `${window.location.origin}${window.location.pathname}`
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

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <span style={{ ...T.code, color: C.chalk, whiteSpace: 'nowrap' }} aria-label={`Room code ${spellCode(code)}`}>
          {chunkCode(code)}
        </span>
        <SecondaryButton
          compact icon={copied ? 'check' : 'share'} label={copied ? 'Copied' : 'Share'} onClick={share}
          style={{ width: 'auto', padding: '0 14px' }}
        />
      </div>
      <div style={{ ...T.small, color: C.smoke, marginTop: 2 }}>Read it out: {spellCode(code)}.</div>
    </div>
  )
}
