// Stop: before Claude says it's done, type-check and run the tests related to the changed files, but only when
// TypeScript under src/ has changed since the last passing check. A failure is handed back to Claude to fix; if it's
// already fixing one, the user is told instead.
const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd()
const stampFile = path.join(root, '.claude', 'hooks', '.typecheck-stamp')

const tail = err => String(err.stdout || '') + String(err.stderr || '') || err.message

let input = ''
process.stdin.on('data', d => { input += d })
process.stdin.on('end', () => {
  let retrying = false
  try { retrying = JSON.parse(input || '{}').stop_hook_active === true } catch { /* no input */ }

  // modified or new .ts/.tsx files, and the newest change among them
  let newest = 0
  const changed = []
  try {
    const out = execSync('git status --porcelain -uall -- src', { cwd: root, encoding: 'utf8' })
    for (const line of out.split('\n')) {
      const file = line.slice(3).trim().replace(/^"|"$/g, '').split(' -> ').pop()
      if (!/\.tsx?$/.test(file)) continue
      try { newest = Math.max(newest, fs.statSync(path.join(root, file)).mtimeMs); changed.push(file) } catch { /* deleted */ }
    }
  } catch { process.exit(0) }

  let last = 0
  try { last = Number(fs.readFileSync(stampFile, 'utf8')) || 0 } catch { /* first run */ }
  if (newest === 0 || newest <= last) process.exit(0)

  const fail = (what, text) => {
    const lines = text.trim().split('\n')
    const shown = (what === 'tests' ? lines.slice(-40) : lines.slice(0, 30)).join('\n')
    process.stdout.write(JSON.stringify(retrying
      ? { systemMessage: `${what === 'tests' ? 'Related tests' : 'Type-check'} still failing:\n${shown}` }
      : { decision: 'block', reason: `${what === 'tests' ? 'Tests related to the changed files' : 'npx tsc --noEmit'} failed. Fix these before finishing:\n${shown}` }))
    process.exit(0)
  }

  try { execSync('npx tsc --noEmit', { cwd: root, encoding: 'utf8', stdio: 'pipe' }) }
  catch (err) { fail('types', tail(err)) }

  try {
    const files = changed.map(f => `"${f}"`).join(' ')
    execSync(`npx vitest related --run --passWithNoTests ${files}`, { cwd: root, encoding: 'utf8', stdio: 'pipe', timeout: 150000 })
  } catch (err) { fail('tests', tail(err)) }

  fs.writeFileSync(stampFile, String(newest))
})
