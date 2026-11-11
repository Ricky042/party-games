// UserPromptSubmit: when the session has grown large, tell Claude how large, so it can say in one line that a
// new, unrelated task would be cheaper after /clear. Reads the last usage figures from the end of the transcript
// (transcripts reach 200+ MB, so only the tail is read). Silent below the threshold.
const fs = require('fs')
const LIMIT = 200_000

let input = ''
process.stdin.on('data', d => { input += d })
process.stdin.on('end', () => {
  let file = ''
  try { file = JSON.parse(input).transcript_path ?? '' } catch { process.exit(0) }
  if (!file) process.exit(0)
  let tokens = 0
  try {
    const size = fs.statSync(file).size
    const len = Math.min(size, 2_000_000)
    const buf = Buffer.alloc(len)
    const fd = fs.openSync(file, 'r'); fs.readSync(fd, buf, 0, len, size - len); fs.closeSync(fd)
    const lines = buf.toString('utf8').split('\n')
    for (let i = lines.length - 1; i >= 0 && !tokens; i--) {
      if (!lines[i].includes('"usage"')) continue
      try {
        const u = JSON.parse(lines[i]).message?.usage
        if (u) tokens = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0)
      } catch { /* partial first line */ }
    }
  } catch { process.exit(0) }
  if (tokens < LIMIT) process.exit(0)
  const k = Math.round(tokens / 1000)
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'UserPromptSubmit',
      additionalContext: `This session's context is about ${k}K tokens, and every call re-sends it. If this message starts work unrelated to what the session has been doing, the user's standing preference is a one-line note at the top of the reply: "New task: /clear first would be cheaper (context ${k}K)", then carry on. If it continues the current work, say nothing about it.`,
    },
  }))
})
