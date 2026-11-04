// Vercel serverless function: tells the app which of its linked GitHub issues are closed, or approved for a fix.
// The repo is private, so the browser can't read issue state from api.github.com itself (it gets a 404);
// this asks GitHub with the same server-side token create-github-issue.js uses. Plain JS for the same
// reason as that file (kept out of src/ and its strict tsc build).

const GITHUB_REPO = 'Ricky042/botc-controller'
const MAX_NUMBERS = 50

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }

  const numbers = String(req.query?.numbers ?? '')
    .split(',')
    .map(n => Number.parseInt(n, 10))
    .filter(n => Number.isInteger(n) && n > 0)
    .slice(0, MAX_NUMBERS)
  if (numbers.length === 0) {
    res.status(200).json({ states: {} })
    return
  }

  const token = process.env.GITHUB_ISSUES_TOKEN
  if (!token) {
    res.status(500).json({ error: 'GITHUB_ISSUES_TOKEN is not configured' })
    return
  }

  // Only the state is returned: nothing else about the private repo leaves this function
  const states = {}
  await Promise.all(numbers.map(async n => {
    try {
      const ghRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/issues/${n}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      })
      if (!ghRes.ok) return
      const issue = await ghRes.json()
      // approved: open and labelled for the Claude fix (approve-github-issue.js)
      states[n] = issue.state === 'closed' ? 'closed' : issue.labels?.some(l => l.name === 'approved') ? 'approved' : 'open'
    } catch {
      // unknown: leave it out, the app tries again next time
    }
  }))

  res.setHeader('Cache-Control', 'no-store')
  res.status(200).json({ states })
}
