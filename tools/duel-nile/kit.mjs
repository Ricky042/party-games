/* global console */
// Builds src/components/duel/nile/gen/kit.js: the mockup's card-face functions (artFree, miniCard, layCost, the glyph
// system), extracted by dependency from its scripts with acorn, so nothing is hand-copied.
// Run: node tools/duel-nile/kit.mjs
import { writeFileSync } from 'node:fs'
import { parse } from 'acorn'
import { read, loadMockup } from './lib.mjs'
import { WONDER_POSTER_JS } from './wonderposter.mjs'

const FILES = ['core', 'a', 'warv', 'bgs', 'arts', 'arts2', 'arts3', 'arts4', 'arts5', 'arts6', 'arts7', 'arts8', 'arts9', 'fx', 'l', 'scr', 'scr2', 'scr3', 'scr4']
const ROOTS = ['bgNile', 'artFree', 'miniCard', 'layCost', 'chm', 'icon', 'hybStrip', 'fxRow', 'fxDraw', 'fxRows', 'IC', 'uid', 'stage', 'STGF', 'wArt', 'wRow', 'isvg', 'TOK', 'ptr', 'ptrFace', 'bgSciCalm', 'bgWar', 'bgAlex', 'warT', 'nxy', 'S', 'DIR_A']
const SKIP_ROOTS = new Set(['CSET', 'document', 'window', 'DIR'])

const decls = new Map() // name -> [{start,file,src,refs}]
const stmts = [] // top-level expression statements: {file,start,src,refs,target}
let order = 0
function refsOf(node, out = new Set()) {
  if (!node || typeof node.type !== 'string') return out
  if (node.type === 'Identifier') out.add(node.name)
  for (const k of Object.keys(node)) { const v = node[k]; if (Array.isArray(v)) v.forEach(x => refsOf(x, out)); else if (v && typeof v.type === 'string') refsOf(v, out) }
  return out
}
for (const file of FILES) {
  let text = read(file + '.js')
  if (file === 'a') text = text.replace("const DIR={id:'a'", "const DIR_A={id:'a'")
  const ast = parse(text, { ecmaVersion: 'latest', sourceType: 'script' })
  for (const n of ast.body) {
    const src = text.slice(n.start, n.end), refs = refsOf(n), pos = order++
    if (n.type === 'VariableDeclaration' && n.declarations[0].id.name === 'DIR_A') {
      const w = n.declarations[0].init.properties.find(p => p.key.name === 'war')
      const s = 'const DIR_A={' + text.slice(w.start, w.end) + '};'
      ;(decls.get('DIR_A') ?? decls.set('DIR_A', []).get('DIR_A')).push({ pos, src: s, refs: refsOf(w) })
    } else if (n.type === 'FunctionDeclaration') (decls.get(n.id.name) ?? decls.set(n.id.name, []).get(n.id.name)).push({ pos, src, refs })
    else if (n.type === 'VariableDeclaration') {
      for (const d of n.declarations) if (d.id.type === 'Identifier') {
        const s = `${n.kind} ${text.slice(d.start, d.end)};`
        ;(decls.get(d.id.name) ?? decls.set(d.id.name, []).get(d.id.name)).push({ pos, src: s, refs: refsOf(d) })
      }
    } else if (n.type === 'ExpressionStatement') {
      let t = n.expression; if (t.type === 'AssignmentExpression') t = t.left
      while (t && (t.type === 'MemberExpression' || t.type === 'CallExpression')) t = t.object || t.callee
      stmts.push({ pos, src, refs, target: t && t.type === 'Identifier' ? t.name : null })
    }
  }
}
// closure from the roots; the last definition of a name wins, and statements that change an included name come too
const need = new Set(), chosen = new Map(), extra = new Set()
const queue = [...ROOTS]
while (queue.length) {
  const name = queue.pop()
  if (need.has(name) || SKIP_ROOTS.has(name) || !decls.has(name)) continue
  need.add(name)
  const d = decls.get(name).at(-1); chosen.set(name, d); d.refs.forEach(r => queue.push(r))
  for (const s of stmts) if (s.target === name && !extra.has(s) && !s.refs.has('CSET') && !s.refs.has('document')) { extra.add(s); s.refs.forEach(r => queue.push(r)) }
}
const items = [...chosen.values(), ...extra].sort((a, b) => a.pos - b.pos)
let body = items.map(i => i.src).join('\n')
// hooks: real-card rows and pre-drawn art, a per-instance id prefix
// real chain marks (the app's 24-grid paths, set from TypeScript) draw over the mockup's three
body = body.replace('function chm(', 'function chm0(') + '\nexport const CHAINP={};\nfunction chm(n,cx,cy,s,col){const p=CHAINP[n];if(!p)return chm0(n,cx,cy,s,col);return `<g transform="translate(${f(cx)} ${f(cy)}) scale(${f(s/24)}) translate(-12 -12)"><path d="${p}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g>`}\n'
// the war page reads the real game: the tokens still on the road (WTOKS), the pawn's own marker drawn by the app (WHIDE)
body = body.replace('spent=(p>0&&p<=pos)||(p<0&&p>=pos)', 'spent=!WTOKS.some(t=>t.at+Math.sign(t.at)===p)')
body = body.replace('s+=`<g transform="translate(${f(bx)} ${f(by)})">${glow(0,-4,48', 'if(!WHIDE)s+=`<g transform="translate(${f(bx)} ${f(by)})">${glow(0,-4,48')
body = body.replace('>+${pos}</text><text y="11" text-anchor="middle" font-size="8.5" letter-spacing="1" fill="#d9b79a">${9-pos} TO CONQUEST</text>', '>${pos>0?"+"+pos:pos<0?"−"+(-pos):"EVEN"}</text><text y="11" text-anchor="middle" font-size="8.5" letter-spacing="1" fill="#d9b79a">${pos>=0?(9-pos)+" TO CONQUEST":(9+pos)+" TO DEFEAT"}</text>')
body = body.replace('>CASSIUS</text><text x="12"', '>${S.opp.name.toUpperCase()}</text><text x="12"').replace('>AMARA</text><text x="${W-12}"', '>YOU</text><text x="${W-12}"')
body += '\nexport let WTOKS=[],WHIDE=false;export function setWar(t,h){WTOKS=t;WHIDE=h}\n'
// the laurel (vp) glyph is drawn smaller so it stays inside the card's strip
body = body.replace("it[0]==='vp'?s*1.4:", "it[0]==='vp'?s*1.3:").replace("o+=icon('vp',m,cy+s*.03,s*1.45,ik,col)", "o+=icon('vp',m,cy+s*.03,s*1.1,ik,col)")
// the strip's single row keeps 13 units off each edge (a guild's laurel touched the card's right edge at 375)
// the "N TAKEN" label stands beside its token, on the side with more room, not under it on the road line
body = body.replace('const amt=Math.abs(p)===3?2:5,', 'const lside=x<W/2?-1:1,amt=Math.abs(p)===3?2:5,').replace('<text y="28" text-anchor="middle" font-size="9" fill="#cbb8ff" letter-spacing="1">${amt} TAKEN', '<text x="${lside*24}" y="3" text-anchor="${lside<0?"end":"start"}" font-size="9" fill="#cbb8ff" letter-spacing="1">${amt} TAKEN')
// the war page keeps its pill, its "N TAKEN" labels, the castles and the camps out of each other's way: a shared list of
// keep-out boxes (castles, token coins and their labels); camps, columns and spears skip a spot inside one, and the
// "+N / M TO CONQUEST" pill takes the first spot around the pawn that covers no token, label or castle
body = body.replace('function warX(W,H,P){', 'function WKZ0(W,H,P){const z=[];for(const t of [0,1]){const [x,y]=P(t),cx=Math.max(54,Math.min(W-54,x+(x<W/2?64:-64))),yy=t?y+14:y+38;z.push([cx-54,yy-76,cx+54,yy+8])}for(const p of [-6,-3,3,6]){const [tx,ty]=P((9-p)/18),ls=tx<W/2?-1:1;z.push([tx-22,ty-22,tx+22,ty+22]);z.push(ls<0?[tx-94,ty-12,tx-20,ty+12]:[tx+20,ty-12,tx+94,ty+12])}return z}\nfunction WPILL(W,H,P){const T=p=>(9-p)/18,[bx,by]=P(T(S.war)),cx0=bx>W/2?bx-72:bx+72,cl2=q=>Math.max(62,Math.min(W-62,q)),kz=WKZ0(W,H,P).concat([[bx-22,by-46,bx+22,by+12]],Array.from({length:17},(_,i)=>{const [dx,dy]=P(T(i-8));return[dx-8,dy-8,dx+8,dy+8]})),cands=[];for(const dy of [0,-44,44,-84,84])for(const dx of [cx0-bx,bx-cx0,0])cands.push([bx+dx,by+dy]);const [px,py]=cands.find(([qx,qy])=>{qx=cl2(qx);return qy>26&&qy<H-26&&!kz.some(k=>qx+54>k[0]&&qx-54<k[2]&&qy+17>k[1]&&qy-17<k[3])})||[cx0,by];return[cl2(px),py]}\nfunction WKZ(W,H,P){const [px,py]=WPILL(W,H,P);return WKZ0(W,H,P).concat([[px-58,py-20,px+58,py+20]])}\nfunction warX(W,H,P){const KZ=WKZ(W,H,P),bad=(x,y,w,h)=>KZ.some(k=>x+w>k[0]&&x-w<k[2]&&y+8>k[1]&&y-h<k[3]);')
body = body.replace(/\[bc\]=cl\(t\);(\s*)o\+=/, '[bc]=cl(t);if(bad(cx,y,40,40))return;$1o+=')
body = body.replace(/h=14\+r\(\)\*14;(\s*)o\+=/, 'h=14+r()*14;if(bad(cx,y,16,h+6))return;$1o+=')
body = body.replace('cx=x+sd*(48+r()*10);o+=', 'cx=x+sd*(48+r()*10);if(bad(cx,y,10,20))continue;o+=')
body = body.replace('const left=bx>W/2;const cx=left?bx-72:bx+72;', 'const [px,py]=WPILL(W,H,P);')
body = body.replace('translate(${f(Math.max(62,Math.min(W-62,cx)))} ${f(by)})', 'translate(${f(px)} ${f(py)})')
// the site scaffold's crane and ramp posts are open paths with no fill="none", so they filled in as a black wedge behind the tiles
body = body.replace('stroke="#2a140a" stroke-width="4"/>', 'fill="none" stroke="#2a140a" stroke-width="4"/>').replace('stroke="#3a1e10" stroke-width="3"/>', 'fill="none" stroke="#3a1e10" stroke-width="3"/>').replace('stroke="#4a2a14" stroke-width="2"/>', 'fill="none" stroke="#4a2a14" stroke-width="2"/>')
// the done screen's tower is shorter so its cap never pokes out above the first tile on a short phone
body = body.replace('tow(27,24)', 'tow(27,15)')
// a row that ends in the laurel (the guilds, the yellow cards) draws it wider than its box: reserve that overhang and shift the row left by half of it, so the laurel keeps a margin from the card's edge
body = body.replace("const k=Math.min(1,maxW/tot);s*=k;tot*=k;let x=cx-tot/2,o='';", "const lastVp=items.length>1&&!NOSHIFT&&Array.isArray(items[items.length-1])&&items[items.length-1][0]==='vp';const k=Math.min(1,(maxW-(lastVp?s*.55:0))/tot);s*=k;tot*=k;let x=cx-tot/2-(lastVp?s*.27:0),o='';")
// the tree's mini cards never shift a row (the purple and blue symbols stay centred); the shift is for the big face's multi-item rows only
body = body.replace('function miniCard(', 'let NOSHIFT=false;\nfunction miniCard(')
body = body.replace('+fxRow(fr,x+w/2,y+pitch*.5,is*1.05,ik,col,w-8)+', '+(()=>{NOSHIFT=true;try{return fxRow(fr,x+w/2,y+pitch*.5,is*1.05,ik,col,w-8)}finally{NOSHIFT=false}})()+')
// the Reveals tab: bigger, with the real count
body = body.replace('const tw=64,th=16;', 'const tw=93,th=22;').replace('<rect x="${cx-tw/2+7}" y="${y-th+3}" width="7" height="10" rx="1.5"', '<rect x="${cx-tw/2+10}" y="${y-th+5}" width="9" height="12" rx="2"').replace('<text x="${cx+7}" y="${y-3.5}" text-anchor="middle" font-size="10" font-weight="800" fill="#F3EEE4" style="font-family:\'Work Sans\',system-ui">Reveals 1</text>', '<text x="${cx-tw/2+25}" y="${y-5.5}" text-anchor="start" textLength="58" lengthAdjust="spacingAndGlyphs" font-size="13" font-weight="800" fill="#F3EEE4" style="font-family:\'Work Sans\',system-ui">Reveals ${c.reveals}</text>')
// the laurel's drawing is 21.7 units tall and sits 1.3 units low of its origin: lift it so the wreath (not its origin) is centred on the row; its number moves with it
body = body.replace("o+=icon('vp',m,cy+s*.03,s*1.1,ik,col)+(it[1]!==''&&it[1]!=null?`<text x=\"${f(m)}\" y=\"${f(cy+s*.2)}\"", "o+=icon('vp',m,cy-s*.06,s*1.1,ik,col)+(it[1]!==''&&it[1]!=null?`<text x=\"${f(m)}\" y=\"${f(cy+s*.11)}\"")
// no "+" glyph in a row: the symbols just sit side by side
body = body.replace('function fxRow(items,cx,cy,s,ik,col,maxW){', "function fxRow(items,cx,cy,s,ik,col,maxW){items=items.filter(it=>it!=='+');")
// the combined glyph for a guild's "a coin and a point": a laurel with the coin in its middle
body = body.replace("it[0]==='vp'?s*1.3:", "it[0]==='vp'||it[0]==='cvp'?s*1.3:").replace("items[items.length-1][0]==='vp';", "(items[items.length-1][0]==='vp'||items[items.length-1][0]==='cvp');")
body = body.replace("  else if(it[0]==='chip'){", "  else if(it[0]==='cvp'){const sc=s*1.1/24,oy=cy-s*.06;o+=icon('vp',m,oy,s*1.1,ik,col)+`<circle cx=\"${f(m)}\" cy=\"${f(oy+.4*sc)}\" r=\"${f(6.6*sc)}\" fill=\"#D9A536\" stroke=\"#2A1D08\" stroke-opacity=\".55\" stroke-width=\"${f(Math.max(.6,sc*.5))}\"/><text x=\"${f(m)}\" y=\"${f(oy+.4*sc+2.4*sc)}\" text-anchor=\"middle\" font-size=\"${f(s*.42)}\" font-weight=\"800\" fill=\"#2A1D08\" style=\"font-family:'Work Sans',system-ui\">${it[1]}</text>`}\n  else if(it[0]==='chip'){")
body = body.replace('fxRow(rows[0],ecx,my,ps*1.3,ik,col,w-16-', 'fxRow(rows[0],ecx,my,ps*1.3,ik,col,w-26-')
body = body.replace('function fxRows(c){','function fxRows(c){if(c.rows)return c.rows;')
body = body.replace('function cardArt(c,x,y,w,h){', `function cardArt(c,x,y,w,h){if(c.art){const p=uid();return c.art.split('§').join(p+'_').replace('<svg x="0" y="0" width="100" height="157"','<svg x="'+f(x)+'" y="'+f(y)+'" width="'+f(w)+'" height="'+f(h)+'"')}return '<rect x="'+f(x)+'" y="'+f(y)+'" width="'+f(w)+'" height="'+f(h)+'" fill="#3A3350"/>';`)
body = body.replace("const uid=()=>'u'+(++_u);", "let _p='w7';const uid=()=>_p+(++_u);export function seed(p){_p=p;_u=0}")
// Wonder posters (#410): wsky takes a per-Wonder palette while wArt(id, true) draws one; wonderposter.mjs holds the tables
body = body.replace("const wsky=(c,sx=74,sy=28,sun='#ffe9a8')=>c.map(", "let WSKYO=null;const wsky=(c0,sx=74,sy=28,sun='#ffe9a8',c=WSKYO||c0)=>c.map(")
body = body.replace(/function wArt\(id\)\{[^\n]*\}\n/, () => WONDER_POSTER_JS)
const prelude = "const CSET=[];\nvar CARDLAY='badge';\n"
const CTJSON = JSON.parse(loadMockup(['base', 'a'], 'var __ct = JSON.stringify(DIR_A.cardTheme)', 'const CSET=[];').__ct)
const post = "\nconst DIR={cardTheme:{..." + JSON.stringify(CTJSON) + ",col:{brown:'#8B5E3C',grey:'#A7A398',blue:'#36659A',green:'#4A7739',red:'#A33A26',yellow:'#E2B648',purple:'#5E3F80'}}};\nexport const CT = DIR.cardTheme\nexport { S, nxy, bgSciCalm, bgWar, bgAlex, warT, artFree, miniCard, chm, icon, fxRow, fxDraw, IC, stage, wArt, wRow, isvg, TOK, ptr, bgNile }\n"
const out = "// Generated by tools/duel-nile/kit.mjs from the Nile Sunset v2 mockup: replace, don't hand-edit.\n/* eslint-disable */\n// @ts-nocheck\n" + prelude + body + post
writeFileSync('src/components/duel/nile/gen/kit.js', out)
writeFileSync("src/components/duel/nile/gen/kit.d.ts", `export const CHAINP: Record<string, string>
export function seed(p: string): void
export function artFree(ct: unknown, c: Record<string, unknown>, x: number, y: number, w: number, h: number): { b: string; p: string }
export function miniCard(ct: unknown, c: Record<string, unknown>, x: number, y: number, w: number, h: number, pitch?: number): unknown
export function chm(n: string, cx: number, cy: number, s: number, col: string): string
export function icon(n: string, x: number, y: number, s: number, c?: string, k?: string): string
export function fxRow(items: unknown[], cx: number, cy: number, s: number, ik: string, col: string, maxW: number): string
export function fxDraw(rows: unknown[][], cx: number, top: number, rowH: number, s: number, ik: string, col: string, maxW: number): string
export const IC: Record<string, unknown>
export function stage(kind: string, w: number, h: number, o?: { sx?: number; sy?: number }): string
export function wArt(id: string, poster?: boolean): string
export function wRow(items: unknown[], w: number, h: number, ik: string, s: number): string
export function isvg(n: string, s: number, c?: string, k?: string): string
export function bgNile(kind: string, w: number, h: number, tab?: string): string
export function ptr(who: 'me' | 'opp', fit?: string): string
export const TOK: Record<string, [string, string, unknown[]]>
export const S: any
export function nxy(W: number, H: number, t: number): [number, number]
export function bgSciCalm(W: number, H: number, tab?: string): string
export function bgWar(W: number, H: number): string
export function bgAlex(W: number, H: number): string
export function warT(W: number, H: number, mode?: string): string
export function setWar(tokens: { at: number }[], hidePawn: boolean): void
export const CT: { r: number; col: Record<string, string> } & Record<string, unknown>
`)
console.log('kit.js', out.length, 'bytes;', chosen.size, 'declarations,', extra.size, 'statements; missing roots:', ROOTS.filter(r => !decls.has(r)).join(',') || 'none')
