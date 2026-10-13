// Stop: type-check before Claude says it's done, but only when TypeScript under src/ has changed since the last
// check. A failure is handed back to Claude to fix; if it's already fixing one, the user is told instead.
const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd()
const stampFile = path.join(root, '.claude', 'hooks', '.typecheck-stamp')

let input = ''
process.stdin.on('data', d => { input += d })
process.stdin.on('end', () => {
  let retrying = false
  try { retrying = JSON.parse(input || '{}').stop_hook_active === true } catch { /* no input */ }

  // newest change among modified or new .ts/.tsx files
  let newest = 0
  try {
    const out = execSync('git status --porcelain -uall -- src', { cwd: root, encoding: 'utf8' })
    for (const line of out.split('\n')) {
      const file = line.slice(3).trim().replace(/^"|"$/g, '').split(' -> ').pop()
      if (!/\.tsx?$/.test(file)) continue
      try { newest = Math.max(newest, fs.statSync(path.join(root, file)).mtimeMs) } catch { /* deleted */ }
    }
  } catch { process.exit(0) }

  let last = 0
  try { last = Number(fs.readFileSync(stampFile, 'utf8')) || 0 } catch { /* first run */ }
  if (newest === 0 || newest <= last) process.exit(0)

  try {
    execSync('npx tsc --noEmit', { cwd: root, encoding: 'utf8', stdio: 'pipe' })
    fs.writeFileSync(stampFile, String(newest))
  } catch (err) {
    const errors = String(err.stdout || err.message).trim().split('\n').slice(0, 30).join('\n')
    process.stdout.write(JSON.stringify(retrying
      ? { systemMessage: `Type-check still failing:\n${errors}` }
      : { decision: 'block', reason: `npx tsc --noEmit failed. Fix these before finishing:\n${errors}` }))
  }
})
