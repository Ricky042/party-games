import { useState } from 'react'
import { useIssues } from '../hooks/useIssues'

export function IssuesPanel() {
  const { issues, addIssue, resolveIssue } = useIssues()
  const [open, setOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')

  function submitIssue() {
    if (!text.trim()) return
    addIssue(text)
    setText('')
    setAdding(false)
  }

  const label = issues.length === 0 ? 'No open issues' : `${issues.length} open issue${issues.length !== 1 ? 's' : ''}`

  return (
    <div className="px-[18px] z-10 flex-shrink-0">
      <button
        className="w-full flex items-center justify-between touch-manipulation"
        style={{
          padding: '7px 12px',
          borderRadius: 10,
          background: issues.length > 0 ? 'rgba(239,68,68,.07)' : 'rgba(136,120,168,.07)',
          border: `1px solid ${issues.length > 0 ? 'rgba(239,68,68,.2)' : 'rgba(136,120,168,.15)'}`,
        }}
        onClick={() => setOpen(v => !v)}
      >
        <span style={{
          fontFamily: 'Georgia, serif', fontSize: 11,
          color: issues.length > 0 ? 'rgba(239,68,68,.7)' : 'rgba(136,120,168,.5)',
        }}>
          🐛 {label}
        </span>
        <span style={{ fontSize: 9, color: 'rgba(136,120,168,.4)' }}>{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div
          className="mt-1 rounded-[10px] overflow-hidden"
          style={{ background: 'rgba(20,14,40,.7)', border: '1px solid rgba(136,120,168,.15)' }}
        >
          {issues.length === 0 && !adding && (
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(136,120,168,.5)', padding: '10px 12px' }}>
              No open issues. Nice!
            </p>
          )}

          {issues.map(issue => (
            <div
              key={issue.id}
              className="flex items-start justify-between gap-2"
              style={{ padding: '8px 12px', borderBottom: '1px solid rgba(136,120,168,.1)' }}
            >
              <div style={{ flex: 1 }}>
                <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(201,185,220,.8)', lineHeight: 1.45 }}>
                  {issue.text}
                </p>
                {issue.githubIssueUrl && (
                  <a
                    href={issue.githubIssueUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontFamily: 'Georgia, serif', fontSize: 10.5, color: 'rgba(201,168,76,.7)', textDecoration: 'none' }}
                  >
                    View on GitHub ↗
                  </a>
                )}
              </div>
              <button
                className="flex-shrink-0 touch-manipulation"
                style={{ fontSize: 14, color: 'rgba(136,120,168,.5)', padding: '0 2px', lineHeight: 1 }}
                onClick={() => resolveIssue(issue.id)}
                title="Mark resolved"
              >
                ✕
              </button>
            </div>
          ))}

          {adding ? (
            <div className="flex gap-2 p-2">
              <input
                autoFocus
                className="flex-1 rounded-lg px-3 py-2 text-sm"
                style={{
                  background: 'rgba(28,18,56,.8)',
                  border: '1px solid rgba(136,120,168,.3)',
                  color: '#e0d8f0',
                  fontFamily: 'Georgia, serif',
                  fontSize: 12,
                  outline: 'none',
                }}
                placeholder="Describe the issue…"
                value={text}
                onChange={e => setText(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') submitIssue(); if (e.key === 'Escape') { setAdding(false); setText('') } }}
                maxLength={1000}
              />
              <button
                className="touch-manipulation"
                style={{
                  padding: '6px 12px', borderRadius: 8, fontSize: 12,
                  background: 'rgba(201,168,76,.15)', border: '1px solid rgba(201,168,76,.35)',
                  color: '#c9a84c', fontFamily: 'Georgia, serif',
                }}
                onClick={submitIssue}
              >
                Add
              </button>
            </div>
          ) : (
            <button
              className="w-full touch-manipulation"
              style={{ padding: '8px 12px', fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(201,168,76,.5)', textAlign: 'left' }}
              onClick={() => setAdding(true)}
            >
              + Add issue
            </button>
          )}
        </div>
      )}
    </div>
  )
}
