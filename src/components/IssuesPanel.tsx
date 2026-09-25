import { useRef, useState } from 'react'
import { useIssues } from '../hooks/useIssues'
import { C, T, RADIUS, chalkA } from '../design/tokens'
import { useGameTheme } from '../design/theme'
import { SecondaryButton } from '../design/components'

const CONFIRM_TIMEOUT_MS = 3000

export function IssuesPanel() {
  const { issues, addIssue, resolveIssue } = useIssues()
  const { lamp } = useGameTheme()
  const [text, setText] = useState('')
  const [focused, setFocused] = useState(false)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const confirmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function submitIssue() {
    if (!text.trim()) return
    addIssue(text)
    setText('')
  }

  function handleResolveClick(id: string) {
    if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current)
    if (confirmingId === id) {
      setConfirmingId(null)
      resolveIssue(id)
      return
    }
    setConfirmingId(id)
    confirmTimerRef.current = setTimeout(() => setConfirmingId(null), CONFIRM_TIMEOUT_MS)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <h2 style={{ ...T.lead, color: C.chalk, margin: 0 }}>
        <label htmlFor="issue-text">Report an issue</label>
      </h2>
      <textarea
        id="issue-text"
        className="pg-input"
        value={text}
        onChange={e => setText(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder="What happened, and in which game?"
        maxLength={1000}
        style={{
          ...T.body, color: C.chalk, height: 88, resize: 'none', padding: '12px 14px', boxSizing: 'border-box',
          borderRadius: RADIUS.input, background: lamp.raised, outline: 'none',
          border: focused ? `2px solid ${C.chalk}` : `1.5px solid ${chalkA(0.18)}`,
        }}
      />
      <SecondaryButton label="Send report" onClick={submitIssue} disabled={!text.trim()} />

      <div>
        {issues.length === 0 && (
          <p style={{ ...T.small, color: C.smoke, margin: 0, padding: '10px 0' }}>No open issues.</p>
        )}
        {issues.map(issue => {
          const confirming = confirmingId === issue.id
          return (
            <div key={issue.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '10px 0', borderBottom: `1px solid ${chalkA(0.08)}` }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ ...T.small, color: C.chalk, margin: 0, overflowWrap: 'anywhere' }}>{issue.text}</p>
                {issue.githubIssueUrl && (
                  <a href={issue.githubIssueUrl} target="_blank" rel="noreferrer" className="pg-focus"
                    style={{ ...T.small, color: C.smoke, textDecoration: 'underline', textUnderlineOffset: 3 }}>
                    View on GitHub
                  </a>
                )}
              </div>
              <button
                type="button"
                className="pg-focus"
                onClick={() => handleResolveClick(issue.id)}
                style={{
                  ...T.small, fontWeight: 560, minHeight: 44, marginTop: -12, padding: '0 4px', background: 'transparent',
                  color: confirming ? C.evil : C.smoke, whiteSpace: 'nowrap',
                }}
              >
                {confirming ? 'Tap again to resolve' : 'Resolve'}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
