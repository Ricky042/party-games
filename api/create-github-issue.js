// Vercel serverless function (zero-config: any file under /api is auto-deployed as a function).
// Bridges the in-app Firebase issue tracker to a real GitHub Issue. Plain JS on purpose — the
// root tsconfig.json only `include`s src/, so keeping this out of src/ avoids entangling it with
// the app's strict `tsc` build step or needing an @vercel/node devDependency just for types.

const GITHUB_REPO = 'Ricky042/botc-controller'
const TITLE_MAX = 80

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }

  const { id, text } = req.body ?? {}
  if (!id || typeof text !== 'string' || !text.trim()) {
    res.status(400).json({ error: 'Missing id or text' })
    return
  }

  const token = process.env.GITHUB_ISSUES_TOKEN
  if (!token) {
    res.status(500).json({ error: 'GITHUB_ISSUES_TOKEN is not configured' })
    return
  }

  const trimmed = text.trim()
  const title = trimmed.length > TITLE_MAX ? `${trimmed.slice(0, TITLE_MAX - 1)}…` : trimmed
  const body = `${trimmed}\n\n---\n🎮 Reported from the in-app issue tracker (Dev Tools).`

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
  const dbUrl = process.env.VITE_FIREBASE_DATABASE_URL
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
