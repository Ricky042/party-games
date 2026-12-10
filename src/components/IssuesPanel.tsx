import { useRef, useState } from 'react'
import { useIssues, type ApproveResult } from '../hooks/useIssues'
import { C, T, RADIUS, chalkA } from '../design/tokens'
import { useGameTheme } from '../design/theme'
import { SecondaryButton } from '../design/components'

const CONFIRM_TIMEOUT_MS = 3000

const APPROVE_NOTE: Record<Exclude<ApproveResult, 'approved'>, string> = {
  wrongPassword: 'Wrong password.',
  failed: "Couldn't reach GitHub. Try again.",
}

export function IssuesPanel() {
  const { issues, approved, reporters, addIssue, resolveIssue, approveIssue, hasApproveKey } = useIssues()
  const { lamp } = useGameTheme()
  const [text, setText] = useState('')
  const [focused, setFocused] = useState(false)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const confirmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Approving a fix: the issue whose password field is open, the one being sent, and what went wrong
  const [askingId, setAskingId] = useState<string | null>(null)
  const [password, setPassword] = useState('')
  const [sendingId, setSendingId] = useState<string | null>(null)
  const [note, setNote] = useState<{ id: string; text: string } | null>(null)

  async function approve(id: string, number: number, pw?: string) {
    setSendingId(id); setNote(null)
    const result = await approveIssue(number, pw)
    setSendingId(null)
    if (result === 'approved') { setAskingId(null); setPassword(''); return }
    if (result === 'wrongPassword') setAskingId(id)
    setNote({ id, text: APPROVE_NOTE[result] })
  }

  function handleApproveClick(id: string, number: number) {
    if (hasApproveKey) approve(id, number)
    else { setAskingId(askingId === id ? null : id); setNote(null) }
  }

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
          const number = issue.githubIssueNumber
          const isApproved = number !== undefined && approved.has(number)
          const sending = sendingId === issue.id
          const asking = askingId === issue.id && !isApproved
          return (
            <div key={issue.id} style={{ padding: '10px 0', borderBottom: `1px solid ${chalkA(0.08)}` }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ ...T.small, color: C.chalk, margin: 0, overflowWrap: 'anywhere' }}>{issue.text}</p>
                  {hasApproveKey && number !== undefined && reporters[number] && (
                    <p style={{ ...T.small, color: C.smoke, margin: 0, overflowWrap: 'anywhere' }}>From {reporters[number].by}{reporters[number].ctx ? ' · ' + reporters[number].ctx : ''}{reporters[number].errors ? ' · errors: ' + reporters[number].errors : ''}</p>
                  )}
                  {issue.githubIssueUrl && (
                    <a href={issue.githubIssueUrl} target="_blank" rel="noreferrer" className="pg-focus"
                      style={{ ...T.small, color: C.smoke, textDecoration: 'underline', textUnderlineOffset: 3 }}>
                      View on GitHub
                    </a>
                  )}
                  {isApproved && <p style={{ ...T.small, color: C.smoke, margin: 0 }}>Approved: Claude is on it.</p>}
                </div>
                {number !== undefined && !isApproved && (
                  <button
                    type="button"
                    className="pg-focus"
                    disabled={sending}
                    onClick={() => handleApproveClick(issue.id, number)}
                    style={{
                      ...T.small, fontWeight: 560, minHeight: 44, marginTop: -12, padding: '0 4px', background: 'transparent',
                      color: C.smoke, whiteSpace: 'nowrap',
                    }}
                  >
                    {sending ? 'Approving…' : 'Approve fix'}
                  </button>
                )}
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
              {asking && number !== undefined && (
                <form
                  onSubmit={e => { e.preventDefault(); if (password) approve(issue.id, number, password) }}
                  style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}
                >
                  <input
                    type="password"
                    className="pg-input"
                    aria-label="Approval password"
                    placeholder="Approval password"
                    autoComplete="current-password"
                    autoFocus
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    style={{
                      ...T.body, color: C.chalk, minHeight: 44, padding: '0 14px', boxSizing: 'border-box',
                      borderRadius: RADIUS.input, background: lamp.raised, outline: 'none', border: `1.5px solid ${chalkA(0.18)}`,
                    }}
                  />
                  <SecondaryButton label={sending ? 'Approving…' : 'Approve fix'} type="submit" disabled={!password || sending} />
                </form>
              )}
              {note?.id === issue.id && <p style={{ ...T.small, color: C.evil, margin: '6px 0 0' }}>{note.text}</p>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Development tools' owner tools stay hidden until this phone has the approval password: given here (checked by the
 * server alone) or by approving an issue with it. `onLock` forgets it again.
 */
export function OwnerUnlock({ unlocked, onUnlock, onLock }: {
  unlocked: boolean
  onUnlock: (password: string) => Promise<'ok' | 'wrongPassword' | 'failed'>
  onLock: () => void
}) {
  const { lamp } = useGameTheme()
  const [password, setPassword] = useState('')
  const [sending, setSending] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  if (unlocked) return <SecondaryButton label="Hide the owner’s tools on this phone" onClick={onLock} />
  async function submit() {
    setSending(true); setNote(null)
    const r = await onUnlock(password)
    setSending(false)
    if (r === 'ok') { setPassword(''); return }
    setNote(r === 'wrongPassword' ? APPROVE_NOTE.wrongPassword : "Couldn't check it. Try again.")
  }
  return (
    <form onSubmit={e => { e.preventDefault(); if (password && !sending) void submit() }} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div>
        <h2 style={{ ...T.lead, color: C.chalk, margin: 0 }}>Owner’s tools</h2>
        <p style={{ ...T.small, color: C.smoke, margin: '6px 0 0' }}>Solo test mode, the labs and the rest show on a phone with the approval password.</p>
      </div>
      <input
        type="password"
        className="pg-input"
        aria-label="Approval password"
        placeholder="Approval password"
        autoComplete="current-password"
        value={password}
        onChange={e => setPassword(e.target.value)}
        style={{
          ...T.body, color: C.chalk, minHeight: 44, padding: '0 14px', boxSizing: 'border-box',
          borderRadius: RADIUS.input, background: lamp.raised, outline: 'none', border: `1.5px solid ${chalkA(0.18)}`,
        }}
      />
      <SecondaryButton label={sending ? 'Checking…' : 'Show the owner’s tools'} type="submit" disabled={!password || sending} />
      {note && <p style={{ ...T.small, color: C.evil, margin: 0 }}>{note}</p>}
    </form>
  )
}
