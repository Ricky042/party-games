// PreToolUse (Edit|Write): refuse edits to .env (real Firebase keys) and package-lock.json (it has been
// corrupted by hand-edits before; change it with npm, then check with a clean `npm ci`).
const path = require('path')

let input = ''
process.stdin.on('data', d => { input += d })
process.stdin.on('end', () => {
  let file = ''
  try { file = JSON.parse(input).tool_input?.file_path ?? '' }
  catch { file = (input.match(/"file_path"\s*:\s*"([^"]*)"/) ?? [])[1] ?? '' } // unreadable input: go by the raw path
  const name = path.basename(String(file).replace(/\\/g, '/'))
  const env = name === '.env' || (name.startsWith('.env.') && name !== '.env.example')
  const lock = name === 'package-lock.json'
  if (!env && !lock) process.exit(0)
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: env
        ? `${name} holds real keys and is never edited by Claude. Ask the user to change it.`
        : 'package-lock.json is only changed by npm (npm install), then checked with a clean `rm -rf node_modules && npm ci`.',
    },
  }))
})
