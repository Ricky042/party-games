// The Emerald Dawn report tab (decision 658): what its shipped Champion does when it plays itself
// (tools/ml/wolb-study.ts, merged by tools/ml/wolb-study-merge.mjs), as tables, under the written analysis
// (tools/wol/wolb-report-notes.html, rewritten by hand for each new champion; it names the one it was written for).
import { existsSync, readFileSync } from 'node:fs'

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const pct = (n, d) => (d ? Math.round((n / d) * 100) + '%' : '–')
const r1 = n => (Math.round(n * 10) / 10).toFixed(1)
const r2 = n => (Math.round(n * 100) / 100).toFixed(2)
const table = (head, rows, cls = 'sw') => `<table class="${cls}"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`

/** What each wlbDid count means (src/utils/dc/wolb.ts, the commanders' unlocks). */
const DID = {
  play: 'Cards played', playHero: 'Heroes played', playVillain: 'Villains played', firstPlay: 'Turns with a play', turnStart: 'Turns',
  will: 'Will gained', willSpent: 'Will spent (a card played its SPEND WILL way)', construct: 'Constructs put in the Battery',
  entomb: 'Entomb (cards sent to the Crypt)', resurrect: 'Resurrect (cards taken back from a Crypt)', discard: 'Cards discarded',
  madness: 'Madness went off', destroyed: 'Cards destroyed', surveil: 'Surveil', recall: 'Recall', delve: 'Delve',
  mill: 'Mill (cards milled)', pilePlay: 'Played from the discard pile', typesPlayed3: 'Turns with 3+ card types played',
}

export function wolbReport(label, nameOf) {
  const f = `A:/claude-work/wolb-study/${label}.json`
  if (!existsSync(f)) return null
  const d = JSON.parse(readFileSync(f, 'utf8'))
  const notesFile = new URL('./wolb-report-notes.html', import.meta.url)
  const notes = existsSync(notesFile) ? readFileSync(notesFile, 'utf8') : ''
  const out = []
  out.push(`<p class="sw-lede">${esc(label)} playing itself: ${d.games.toLocaleString()} games at ${d.players.join(', ').replace(/, (\d+)$/, ' and $1')} players, ${d.seats.toLocaleString()} seats, every seat the same bot, best moves only. Its moves are its own: what it never does may still be worth doing (it has never been shown it).</p>`)
  out.push(notes)

  // the games
  out.push('<h3>The games</h3>')
  out.push(table(['Players', 'Games', 'Turns a seat', 'Winner VP', 'Others VP', 'Winner villains beaten', 'Others', 'Winner VP bought', 'Others', 'Will left, winner'],
    Object.entries(d.byPlayers).map(([n, x]) => [n, x.games, r1(x.turns), r1(x.win.vp), r1(x.rest.vp), r2(x.win.beat), r2(x.rest.beat), r2(x.win.vpBought), r2(x.rest.vpBought), r1(x.win.will)])))
  out.push(`<p>How games ended: ${Object.entries(d.ends).map(([k, v]) => `${esc(k)} ${pct(v, d.games)}`).join(', ')}.</p>`)

  // commanders
  const cmds = Object.entries(d.cmds).map(([id, c]) => ({ id, ...c, fair: c.share / c.seats })).sort((a, b) => b.fair - a.fair)
  out.push('<h3>Commanders</h3><p>Fair share: 1.00 is an even share of wins for the table size; 2.00 wins twice as often as an even seat. Called: the mean own turn it was called on.</p>')
  out.push(table(['Commander', 'Seats', 'Fair share', 'Called on turn'], cmds.map(c => [esc(c.id === '(none)' ? 'never called' : nameOf(c.id)), c.seats, r2(c.fair), c.id === '(none)' ? '–' : r1(c.calledTurn / c.seats)])))

  // villains
  const vs = Object.entries(d.villains).map(([id, v]) => ({ id, ...v })).sort((a, b) => b.games - a.games)
  out.push(`<h3>Super-Villains</h3><p>How many of the ${d.games} games each came face up in (they are picked as they turn up, to suit the colours on the table), and how often it was beaten once there.</p>`)
  out.push(table(['Super-Villain', 'Games', 'Of all games', 'Beaten'], vs.map(v => [esc(nameOf(v.id)), v.games, pct(v.games, d.games), pct(v.beaten, v.games)])))

  // moves
  const kinds = Object.keys(d.moves.offered).sort((a, b) => (d.moves.offered[b] ?? 0) - (d.moves.offered[a] ?? 0))
  const moveName = k => ({ play: 'Play a card', end: 'End the turn', cycle: 'Cycle', 'buy:lineUp': 'Buy from the Line-Up', 'buy:kick': 'Buy a Victory Point', 'buy:superVillain': 'Beat the Super-Villain', 'buy:crypt': 'Buy from a Crypt', 'ability:undying': 'Undying (play from the Crypt)', 'ability:call': 'Call its commander', 'ability:use': 'Use a Construct or commander' })[k] ?? k
  out.push('<h3>Moves on its own turn</h3><p>Offered: the decisions where that kind of move was possible. Taken: how often it was the move made then.</p>')
  out.push(table(['Move', 'Offered', 'Taken', 'Taken when offered'], kinds.map(k => [esc(moveName(k)), d.moves.offered[k].toLocaleString(), (d.moves.chosen[k] ?? 0).toLocaleString(), pct(d.moves.chosen[k] ?? 0, d.moves.offered[k])])))

  // keywords: wlbDid, a seat, winners and the rest
  const keys = [...new Set([...Object.keys(d.did.win), ...Object.keys(d.did.rest)])].filter(k => k !== 'turnStart' && k !== 'firstPlay')
  const per = (o, k, n) => (o[k] ?? 0) / Math.max(1, n)
  const rows = keys.map(k => ({ k, w: per(d.did.win, k, d.did.winSeats), r: per(d.did.rest, k, d.did.restSeats) })).sort((a, b) => b.w + b.r - a.w - a.r)
  out.push('<h3>Keywords and mechanics, a game</h3><p>The game’s own count of what each seat did (the counts the commanders unlock by), a seat a game: the winners and everyone else. A ratio well over 1.00 is something winners do more of.</p>')
  out.push(table(['What', 'Winner', 'Others', 'Ratio'], rows.map(x => [esc(DID[x.k] ?? x.k), r2(x.w), r2(x.r), x.r ? r2(x.w / x.r) : '–'])))

  // questions
  const ps = Object.entries(d.prompts).map(([k, p]) => {
    const [kind, ...rest] = k.split(':')
    const none = Object.entries(p.answers).filter(([a]) => a === 'cards:0').reduce((n, [, v]) => n + v, 0)
    const top = Object.entries(p.answers).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([a, v]) => `${a.replace(/^option:/, '').replace(/^cards:/, '')} ${pct(v, p.n)}`).join(' · ')
    return { kind, id: rest.join(':'), n: p.n, none, top }
  }).filter(p => p.n >= 20 && !p.id.startsWith('_')).sort((a, b) => b.n - a.n)
  out.push('<h3>Its answers to the cards’ questions</h3><p>Each card that asks something, at least 20 times: how often it answered with no cards (a Skip, taking an Attack), and its three most common answers (an option, or how many cards it picked).</p>')
  out.push(table(['Card', 'Asked', 'Answered none', 'Most common'], ps.slice(0, 60).map(p => [esc(nameOf(p.id)) + (p.kind === 'defend' ? ' (defend)' : ''), p.n, pct(p.none, p.n), esc(p.top)])))
  return { label, html: out.join('\n') }
}
