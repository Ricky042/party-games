/* global process */
// Shared helpers for tools/duel-nile: run the Nile Sunset v2 mockup's scripts headless in a vm (read-only on the mockup).
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
export const MOCK = process.env.MOCK || 'A:/claude-work/wd/src'
export const read = n => readFileSync(`${MOCK}/${n}`, 'utf8')
const VAR = 'abcdef'
// the l-variant script order, as the mockup's build.mjs assembles it
export const ORDER = ['base', 'a', 'warv', 'bgs', 'arts', 'arts2', 'arts3', 'arts4', 'arts5', 'arts6', 'arts7', 'arts8', 'arts9', 'arts10', ...[...VAR].map(v => 'arts10' + v), 'arts11', 'fx', 'scr', 'scr2', 'scr3', 'scr4', 'cin2', 'cin3', 'cin4']
export function loadMockup(names = ORDER, extra = '', pre = '') {
  const noop = () => ({ style: {}, classList: { add() {}, remove() {} }, appendChild() {}, setAttribute() {}, addEventListener() {}, querySelectorAll: () => [], querySelector: () => null })
  const ctx = { console, Math, document: { createElement: noop, querySelector: () => null, querySelectorAll: () => [], documentElement: { style: { setProperty() {} } }, body: noop(), getElementById: () => null, addEventListener() {} }, window: {}, localStorage: { getItem: () => null, setItem() {} }, navigator: {}, setTimeout, clearTimeout, requestAnimationFrame: () => 0 }
  vm.createContext(ctx)
  const src = [pre, read('core.js'), ...names.map(n => { const t = read(n + '.js'); return n === 'a' ? t.replace("const DIR={id:'a'", "const DIR_A={id:'a'") : t })].join('\n') + '\n' + extra
  vm.runInContext(src, ctx, { filename: 'mockup.js' })
  return ctx
}
