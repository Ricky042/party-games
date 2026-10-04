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

export function useIssues() {
  const [issues, setIssues] = useState<Issue[]>([])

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
      syncClosedGithubIssues(list)
    })
  }, [])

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

  return { issues, addIssue, resolveIssue }
}

// A fix PR closes its linked GitHub issue on merge ("Closes #N"), but that never
// touches the Firebase-backed in-app list. Resolve the in-app issue once its linked
// GitHub issue is closed. The repo is private, so the browser can't read issue state
// from GitHub itself: /api/github-issue-states asks with the server's token.
function syncClosedGithubIssues(list: Issue[]) {
  const linked = list.filter(i => i.githubIssueNumber)
  if (linked.length === 0) return
  const numbers = linked.map(i => i.githubIssueNumber).join(',')
  fetch(`/api/github-issue-states?numbers=${numbers}`)
    .then(res => (res.ok ? res.json() : null))
    .then((data: { states?: Record<string, 'open' | 'closed'> } | null) => {
      for (const i of linked) {
        if (data?.states?.[String(i.githubIssueNumber)] === 'closed') {
          update(ref(db, `issues/${i.id}`), { resolved: true })
        }
      }
    })
    .catch(() => {})
}
