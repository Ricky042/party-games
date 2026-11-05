import { useEffect, useState } from 'react'
import { ref, onValue, push, update } from 'firebase/database'
import { db } from '../firebase'

export interface Issue {
  id: string
  text: string
  resolved: boolean
  createdAt: number
  githubIssueUrl?: string
  githubIssueNumber?: number
}

export type ApproveResult = 'approved' | 'wrongPassword' | 'failed'

// The owner's approval password, kept on this phone after it once worked so the next approval is one tap
const APPROVE_KEY = 'pg_issue_approve_key'

export function useIssues() {
  const [issues, setIssues] = useState<Issue[]>([])
  /** GitHub issue numbers approved for a Claude fix (read from GitHub's `approved` label, not stored in Firebase) */
  const [approved, setApproved] = useState<Set<number>>(new Set())

  useEffect(() => {
    const r = ref(db, 'issues')
    return onValue(r, snap => {
      if (!snap.exists()) { setIssues([]); return }
      const data = snap.val() as Record<string, Omit<Issue, 'id'>>
      const list = Object.entries(data)
        .map(([id, v]) => ({ id, ...v }))
        .filter(i => !i.resolved)
        .sort((a, b) => a.createdAt - b.createdAt)
      setIssues(list)
      syncGithubIssues(list, setApproved)
    })
  }, [])

  // The GitHub issue gets the `approved` label, which starts the Claude fix workflow
  async function approveIssue(number: number, password?: string): Promise<ApproveResult> {
    const key = password ?? savedApproveKey()
    if (!key) return 'wrongPassword'
    try {
      const res = await fetch('/api/approve-github-issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ number, password: key }),
      })
      if (res.status === 401) { forgetApproveKey(); return 'wrongPassword' }
      if (!res.ok) return 'failed'
      keepApproveKey(key)
      setApproved(prev => new Set(prev).add(number))
      return 'approved'
    } catch {
      return 'failed'
    }
  }

  function addIssue(text: string) {
    const trimmed = text.trim()
    const newRef = push(ref(db, 'issues'), { text: trimmed, resolved: false, createdAt: Date.now() })
    // Best-effort bridge to a real GitHub issue — never blocks the in-app tracker if it fails.
    fetch('/api/create-github-issue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: newRef.key, text: trimmed }),
    }).catch(() => {})
  }

  function resolveIssue(id: string) {
    update(ref(db, `issues/${id}`), { resolved: true })
  }

  return { issues, approved, addIssue, resolveIssue, approveIssue, hasApproveKey: !!savedApproveKey() }
}

function savedApproveKey(): string | null {
  try { return localStorage.getItem(APPROVE_KEY) } catch { return null }
}

// Development tools shows the owner's tools to a phone with the password kept: it hears it coming and going
const KEY_EVENT = 'pg-approve-key'

function keepApproveKey(key: string) {
  try { localStorage.setItem(APPROVE_KEY, key) } catch { /* private mode: asked again next time */ }
  window.dispatchEvent(new Event(KEY_EVENT))
}

function forgetApproveKey() {
  try { localStorage.removeItem(APPROVE_KEY) } catch { /* nothing kept */ }
  window.dispatchEvent(new Event(KEY_EVENT))
}

/** Whether this phone has the owner's approval password (kept since it last worked), and the ways to give or drop it. */
export function useApproveKey() {
  const [has, setHas] = useState(() => !!savedApproveKey())
  useEffect(() => {
    const on = () => setHas(!!savedApproveKey())
    window.addEventListener(KEY_EVENT, on)
    return () => window.removeEventListener(KEY_EVENT, on)
  }, [])
  /** checked by the server on its own (no issue needed), and kept if right */
  async function unlock(password: string): Promise<'ok' | 'wrongPassword' | 'failed'> {
    try {
      const res = await fetch('/api/approve-github-issue', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ check: true, password }),
      })
      if (res.status === 401) return 'wrongPassword'
      if (!res.ok) return 'failed'
      keepApproveKey(password)
      return 'ok'
    } catch { return 'failed' }
  }
  return { has, unlock, lock: forgetApproveKey }
}

// A fix PR closes its linked GitHub issue on merge ("Closes #N"), but that never
// touches the Firebase-backed in-app list. Resolve the in-app issue once its linked
// GitHub issue is closed, and note which open ones are approved for a fix. The repo is
// private, so the browser can't read issue state from GitHub itself:
// /api/github-issue-states asks with the server's token.
function syncGithubIssues(list: Issue[], setApproved: (s: Set<number>) => void) {
  const linked = list.filter(i => i.githubIssueNumber)
  if (linked.length === 0) return
  const numbers = linked.map(i => i.githubIssueNumber).join(',')
  fetch(`/api/github-issue-states?numbers=${numbers}`)
    .then(res => (res.ok ? res.json() : null))
    .then((data: { states?: Record<string, 'open' | 'closed' | 'approved'> } | null) => {
      if (!data?.states) return
      const approved = new Set<number>()
      for (const i of linked) {
        const state = data.states[String(i.githubIssueNumber)]
        if (state === 'closed') update(ref(db, `issues/${i.id}`), { resolved: true })
        else if (state === 'approved') approved.add(i.githubIssueNumber!)
      }
      setApproved(approved)
    })
    .catch(() => {})
}
