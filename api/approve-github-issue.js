// Vercel serverless function: the owner approves an issue from the app, which starts the Claude fix.
// .github/workflows/claude-fix-issue.yml only runs when the repo owner labels an issue `approved`; this adds that
// label with GITHUB_ISSUES_TOKEN (the owner's token, so GitHub sees the owner doing it), but only for a caller who
// knows ISSUE_APPROVE_PASSWORD. Plain JS for the same reason as create-github-issue.js. `check: true` with no number
// only checks the password (Development tools shows its owner's tools to a phone that has it), under the same limit.

import { timingSafeEqual } from 'node:crypto'

const GITHUB_REPO = 'Ricky042/botc-controller'
const APPROVED_LABEL = 'approved'

// Wrong passwords, per IP per hour: enough for typos, too few to guess one
const FAIL_LIMIT = 10
const FAIL_WINDOW_MS = 60 * 60 * 1000

function sanitizeFirebaseKey(s) {
  return s.replace(/[.#$/[\]]/g, '_')
}

function samePassword(given, expected) {
  const a = Buffer.from(String(given))
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

async function failsSoFar(dbUrl, ipKey) {
  const r = await fetch(`${dbUrl}/rateLimits/approveFails/${ipKey}.json`)
  const d = r.ok ? await r.json() : null
  return d && Date.now() - d.windowStart < FAIL_WINDOW_MS ? d : null
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }

  const { number, password, check, reporters } = req.body ?? {}
  const n = Number.parseInt(number, 10)
  if ((!check && !Array.isArray(reporters) && (!Number.isInteger(n) || n <= 0)) || typeof password !== 'string' || !password) {
    res.status(400).json({ error: 'Missing number or password' })
    return
  }

  const token = process.env.GITHUB_ISSUES_TOKEN
  const expected = process.env.ISSUE_APPROVE_PASSWORD
  if (!token || !expected) {
    res.status(500).json({ error: 'GITHUB_ISSUES_TOKEN or ISSUE_APPROVE_PASSWORD is not configured' })
    return
  }

  const dbUrl = process.env.VITE_FIREBASE_DATABASE_URL
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim()
  const ipKey = sanitizeFirebaseKey(ip)
  const fails = dbUrl ? await failsSoFar(dbUrl, ipKey) : null
  if (fails && fails.count >= FAIL_LIMIT) {
    res.status(429).json({ error: 'Too many wrong passwords, try again later' })
    return
  }

  if (!samePassword(password, expected)) {
    if (dbUrl) {
      await fetch(`${dbUrl}/rateLimits/approveFails/${ipKey}.json`, {
        method: 'PUT',
        body: JSON.stringify({ count: (fails?.count ?? 0) + 1, windowStart: fails?.windowStart ?? Date.now() }),
      }).catch(() => {})
    }
    res.status(401).json({ error: 'Wrong password' })
    return
  }
  if (check) {
    res.status(200).json({ ok: true })
    return
  }
  // Who reported each issue (the owner's phone only): read from the "Reported by" line create-github-issue.js writes
  // into the private GitHub issue, never kept in Firebase, where every signed-in phone could read it
  if (Array.isArray(reporters)) {
    const out = {}
    await Promise.all(reporters.slice(0, 50).map(async r => {
      const num = Number.parseInt(r, 10)
      if (!Number.isInteger(num) || num <= 0) return
      try {
        const ghRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/issues/${num}`, {
          headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
        })
        if (!ghRes.ok) return
        const text = (await ghRes.json()).body ?? ''
        const line = key => new RegExp(key + ': ([^\n]+)').exec(text)?.[1].trim()
        const by = line('Reported by')
        if (by) out[num] = { by, ...(line('Context') ? { ctx: line('Context') } : {}), ...(line('Errors') ? { errors: line('Errors') } : {}) }
      } catch { /* unknown: left out */ }
    }))
    res.setHeader('Cache-Control', 'no-store')
    res.status(200).json({ reporters: out })
    return
  }

  const gh = (path, init = {}) => fetch(`https://api.github.com/repos/${GITHUB_REPO}/issues/${n}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
  })

  try {
    const issueRes = await gh('')
    if (!issueRes.ok) {
      res.status(404).json({ error: 'No such issue' })
      return
    }
    const issue = await issueRes.json()
    if (issue.state !== 'open') {
      res.status(409).json({ error: 'The issue is closed' })
      return
    }
    if (issue.labels?.some(l => l.name === APPROVED_LABEL)) {
      res.status(200).json({ approved: true, already: true })
      return
    }
    const labelRes = await gh('/labels', { method: 'POST', body: JSON.stringify({ labels: [APPROVED_LABEL] }) })
    if (!labelRes.ok) {
      res.status(502).json({ error: 'GitHub refused the label', detail: await labelRes.text() })
      return
    }
  } catch (err) {
    res.status(502).json({ error: 'GitHub request failed', detail: String(err) })
    return
  }

  res.status(200).json({ approved: true })
}
