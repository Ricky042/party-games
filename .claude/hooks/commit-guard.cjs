// PreToolUse (Bash|PowerShell): refuse a git commit whose message carries a Claude or Anthropic attribution line.
// The harness suggests a Co-Authored-By line every session; this repo's commits are the user's alone.
let input = ''
process.stdin.on('data', d => { input += d })
process.stdin.on('end', () => {
  let cmd = ''
  try { cmd = String(JSON.parse(input).tool_input?.command ?? '') } catch { cmd = input }
  if (!/\bgit\b[\s\S]*\bcommit\b/.test(cmd)) process.exit(0)
  if (!/co-authored-by:[^\n]*(claude|anthropic)|generated with \[?claude/i.test(cmd)) process.exit(0)
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: 'Commits in this repo carry no Claude or Anthropic attribution. Remove the Co-Authored-By / "Generated with" line and commit again.',
    },
  }))
})
