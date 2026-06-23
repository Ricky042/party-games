import { useEffect, useState } from 'react'
import { ref, onValue, push, update } from 'firebase/database'
import { db } from '../firebase'

export interface Issue {
  id: string
  text: string
  resolved: boolean
  createdAt: number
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
    })
  }, [])

  function addIssue(text: string) {
    push(ref(db, 'issues'), { text: text.trim(), resolved: false, createdAt: Date.now() })
  }

  function resolveIssue(id: string) {
    update(ref(db, `issues/${id}`), { resolved: true })
  }

  return { issues, addIssue, resolveIssue }
}
