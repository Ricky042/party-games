// PreCompact: what the summary must keep. Sessions now compact at 300K (CLAUDE_CODE_AUTO_COMPACT_WINDOW in
// .claude/settings.json), so this runs more often than it used to. Plain stdout becomes summary instructions.
process.stdout.write(`Keep in the summary:
- The task in progress, its plan or step list, and which steps are done and which are left.
- Every decision or ruling the user made in this session, in their words where short.
- Design references in use (handoff folders, frame names, spec numbers) and any difference from design still open or asked about.
- Files changed so far and why; checks run and their results; anything not yet verified.
- Open questions waiting on the user or on Claude Design.
- The LAN dev server's URL and port if one is running, and any background task still going.
Drop: file contents that can be re-read, screenshot descriptions already acted on, and long command output.
`)
