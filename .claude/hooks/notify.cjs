// Notification: a Windows toast when Claude needs the user (a permission prompt, a question, waiting for input),
// so long work can run while they're away from the screen. Silent on any failure.
const { spawn } = require('child_process')

let input = ''
process.stdin.on('data', d => { input += d })
process.stdin.on('end', () => {
  let msg = 'Claude needs you'
  try { msg = JSON.parse(input).message || msg } catch { /* default text */ }
  const esc = s => String(s).replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]))
  const xml = `<toast><visual><binding template="ToastGeneric"><text>Party Games · Claude</text><text>${esc(msg).slice(0, 200)}</text></binding></visual><audio src="ms-winsoundevent:Notification.Default"/></toast>`
  const ps = [
    '[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null',
    '[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null',
    '$x = New-Object Windows.Data.Xml.Dom.XmlDocument',
    `$x.LoadXml('${xml.replace(/'/g, "''")}')`,
    "$app = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe'",
    '[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($app).Show([Windows.UI.Notifications.ToastNotification]::new($x))',
  ].join('; ')
  try {
    const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { detached: true, stdio: 'ignore', windowsHide: true })
    p.unref()
  } catch { /* no toast, no harm */ }
})
