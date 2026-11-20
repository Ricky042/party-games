/* global console */
// Builds src/components/duel/nile/gen/kit.js: the mockup's card-face functions (artFree, miniCard, layCost, the glyph
// system), extracted by dependency from its scripts with acorn, so nothing is hand-copied.
// Run: node tools/duel-nile/kit.mjs
import { writeFileSync } from 'node:fs'
import { parse } from 'acorn'
import { read, loadMockup } from './lib.mjs'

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
body = body.replace("it[0]==='vp'?s*1.4:", "it[0]==='vp'?s*1.05:").replace("o+=icon('vp',m,cy+s*.03,s*1.45,ik,col)", "o+=icon('vp',m,cy+s*.03,s*1.1,ik,col)")
body = body.replace('function fxRows(c){','function fxRows(c){if(c.rows)return c.rows;')
body = body.replace('function cardArt(c,x,y,w,h){', `function cardArt(c,x,y,w,h){if(c.art){const p=uid();return c.art.split('§').join(p+'_').replace('<svg x="0" y="0" width="100" height="157"','<svg x="'+f(x)+'" y="'+f(y)+'" width="'+f(w)+'" height="'+f(h)+'"')}return '<rect x="'+f(x)+'" y="'+f(y)+'" width="'+f(w)+'" height="'+f(h)+'" fill="#3A3350"/>';`)
body = body.replace("const uid=()=>'u'+(++_u);", "let _p='w7';const uid=()=>_p+(++_u);export function seed(p){_p=p;_u=0}")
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
export function stage(kind: string, w: number, h: number): string
export function wArt(id: string): string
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
