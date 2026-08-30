import { useEffect, useState } from 'react'
import { ref, onValue, push, update } from 'firebase/database'
import { db } from '../firebase'

const GITHUB_REPO = 'Ricky042/botc-controller'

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
// touches the Firebase-backed in-app list. Since issue state is public, poll GitHub
// directly and resolve the in-app issue once its linked GitHub issue is closed.
function syncClosedGithubIssues(list: Issue[]) {
  list
    .filter(i => i.githubIssueNumber)
    .forEach(i => {
      fetch(`https://api.github.com/repos/${GITHUB_REPO}/issues/${i.githubIssueNumber}`)
        .then(res => (res.ok ? res.json() : null))
        .then(data => {
          if (data?.state === 'closed') {
            update(ref(db, `issues/${i.id}`), { resolved: true })
          }
        })
        .catch(() => {})
    })
}
