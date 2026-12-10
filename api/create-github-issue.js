// Vercel serverless function (zero-config: any file under /api is auto-deployed as a function).
// Bridges the in-app Firebase issue tracker to a real GitHub Issue. Plain JS on purpose — the
// root tsconfig.json only `include`s src/, so keeping this out of src/ avoids entangling it with
// the app's strict `tsc` build step or needing an @vercel/node devDependency just for types.

const GITHUB_REPO = 'Ricky042/botc-controller'
const TITLE_MAX = 80
const MIN_TEXT_LENGTH = 8

// Anti-spam limits — this endpoint is reachable by anyone who knows the app's URL (there's no
// auth), and every call that gets this far costs a real GitHub API call plus a Claude Code
// Action run against the repo owner's own subscription, so it's worth guarding server-side
// regardless of who calls it (the React app, a curl script, or a bot).
const PER_IP_LIMIT = 5           // GitHub issues per IP per hour
const RATE_WINDOW_MS = 60 * 60 * 1000
const GLOBAL_DAILY_LIMIT = 30    // GitHub issues per day, across every caller

function sanitizeFirebaseKey(s) {
  return s.replace(/[.#$/[\]]/g, '_')
}

// Best-effort fixed-window counters stored in Firebase. Not perfectly atomic under concurrent
// requests (Firebase REST has no compare-and-swap here), which is an acceptable tradeoff for
// deterring casual/scripted spam — it isn't meant to withstand a coordinated attack.
async function checkAndBumpRateLimit(dbUrl, ip) {
  const now = Date.now()
  const today = new Date(now).toISOString().slice(0, 10)

  const ipKey = sanitizeFirebaseKey(ip)
  const ipRes = await fetch(`${dbUrl}/rateLimits/byIp/${ipKey}.json`)
  const ipData = ipRes.ok ? await ipRes.json() : null
  const ipWindowActive = ipData && now - ipData.windowStart < RATE_WINDOW_MS
  const nextIpCount = ipWindowActive ? ipData.count + 1 : 1
  if (ipWindowActive && nextIpCount > PER_IP_LIMIT) {
    return { limited: true, reason: 'per-IP rate limit' }
  }

  const dayRes = await fetch(`${dbUrl}/rateLimits/daily/${today}.json`)
  const dayCount = (dayRes.ok ? await dayRes.json() : 0) || 0
  if (dayCount + 1 > GLOBAL_DAILY_LIMIT) {
    return { limited: true, reason: 'global daily limit' }
  }

  await Promise.all([
    fetch(`${dbUrl}/rateLimits/byIp/${ipKey}.json`, {
      method: 'PUT',
      body: JSON.stringify({ count: nextIpCount, windowStart: ipWindowActive ? ipData.windowStart : now }),
    }),
    fetch(`${dbUrl}/rateLimits/daily/${today}.json`, { method: 'PUT', body: JSON.stringify(dayCount + 1) }),
  ])
  return { limited: false }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }

  const { id, text, by, ctx } = req.body ?? {}
  if (!id || typeof text !== 'string' || !text.trim()) {
    res.status(400).json({ error: 'Missing id or text' })
    return
  }

  const trimmed = text.trim()
  if (trimmed.length < MIN_TEXT_LENGTH) {
    // Too short to be a real report (e.g. "zzzz") — still saved to Firebase by the caller,
    // just not worth bridging to GitHub.
    res.status(200).json({ skipped: true, reason: 'too short' })
    return
  }

  const token = process.env.GITHUB_ISSUES_TOKEN
  if (!token) {
    res.status(500).json({ error: 'GITHUB_ISSUES_TOKEN is not configured' })
    return
  }

  const dbUrl = process.env.VITE_FIREBASE_DATABASE_URL
  if (dbUrl) {
    const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim()
    const rateLimit = await checkAndBumpRateLimit(dbUrl, ip)
    if (rateLimit.limited) {
      res.status(429).json({ error: 'Rate limited', reason: rateLimit.reason })
      return
    }
  }

  const title = trimmed.length > TITLE_MAX ? `${trimmed.slice(0, TITLE_MAX - 1)}…` : trimmed
  // Who sent it goes only into this private GitHub issue (the owner's phone reads it back through approve-github-issue.js)
  const who = by && typeof by === 'object'
    ? [String(by.name ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, 30), by.device ? 'device ' + String(by.device).slice(-6) : ''].filter(Boolean).join(' · ')
    : ''
  // Where the app was (room, game, phase, build, screen, window, last errors): the owner reads it, and so does the Claude fix
  const clean = v => String(v ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, 80)
  const where = ctx && typeof ctx === 'object'
    ? [ctx.room ? 'room ' + clean(ctx.room) : '', ctx.game ? clean(ctx.game) : '', ctx.phase ? 'phase ' + clean(ctx.phase) : '', ctx.build ? 'build ' + clean(ctx.build) : '', ctx.screen ? clean(ctx.screen) : '', ctx.size ? clean(ctx.size) : '', ctx.device ? clean(ctx.device) : ''].filter(Boolean).join(' · ')
    : ''
  const errs = ctx && Array.isArray(ctx.errors) ? ctx.errors.slice(0, 3).map(clean).join(' | ') : ''
  const body = `${trimmed}\n\n---\n🎮 Reported from the in-app issue tracker (Dev Tools).${who ? `\nReported by: ${who}` : ''}${where ? `\nContext: ${where}` : ''}${errs ? `\nErrors: ${errs}` : ''}`

  let ghIssue
  try {
    const ghRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/issues`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({ title, body }),
    })
    if (!ghRes.ok) {
      const detail = await ghRes.text()
      res.status(502).json({ error: 'GitHub issue creation failed', detail })
      return
    }
    ghIssue = await ghRes.json()
  } catch (err) {
    res.status(502).json({ error: 'GitHub issue creation failed', detail: String(err) })
    return
  }

  // Best-effort write-back so the app can show a link — the GitHub issue already exists
  // regardless of whether this succeeds, so failures here are swallowed, not surfaced.
  if (dbUrl) {
    try {
      await fetch(`${dbUrl}/issues/${id}.json`, {
        method: 'PATCH',
        body: JSON.stringify({ githubIssueUrl: ghIssue.html_url, githubIssueNumber: ghIssue.number }),
      })
    } catch {
      // non-fatal
    }
  }

  res.status(200).json({ url: ghIssue.html_url, number: ghIssue.number })
}
