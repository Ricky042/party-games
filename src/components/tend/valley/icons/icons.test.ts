import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement, Fragment } from 'react'
import { TEND_ITEMS } from '../../../../data/tend/items'
import { GOOD_ART } from './goods'
import { SCRATCH_FIND_ICON, TASK_ICON, TOOL_ICON, UI_ART } from './ui'
import { artKey, hasArt, initialsOf } from './GoodIcon'

const ALL = { ...GOOD_ART, ...UI_ART }

describe('Tend icons', () => {
  it('draws every good on the Commissary board, and the tokens', () => {
    for (const item of TEND_ITEMS) expect(GOOD_ART[item.id], item.id).toBeDefined()
    for (const id of ['coin', 'geode', 'wild', 'xtok']) expect(GOOD_ART[id], id).toBeDefined()
  })

  it('draws every scratch find, task mark and tool mark', () => {
    for (const id of [...Object.values(SCRATCH_FIND_ICON), ...Object.values(TASK_ICON), ...Object.values(TOOL_ICON)]) expect(id in ALL, id).toBe(true)
    expect(Object.keys(SCRATCH_FIND_ICON).sort()).toEqual(['1', '2', 'a', 'b', 'e', 'f', 'g', 'j', 'n', 'o', 'p', 'r', 's', 'w'].sort())
  })

  it('keeps every icon to three colours at most', () => {
    for (const [id, art] of Object.entries(ALL)) {
      const html = renderToStaticMarkup(createElement(Fragment, null, art))
      const colours = new Set((html.match(/#[0-9A-Fa-f]{6}\b/g) ?? []).map((c) => c.toUpperCase()))
      expect(colours.size, `${id}: ${[...colours].join(' ')}`).toBeLessThanOrEqual(3)
      expect(html, id).not.toMatch(/Gradient|<text/)
    }
  })

  it('maps a cross-out token to its mark, and makes initials for the fallback chip', () => {
    expect(artKey('x:projects')).toBe('xtok')
    expect(hasArt('x:generalist')).toBe(true)
    expect(hasArt('no-such-good')).toBe(false)
    expect(initialsOf('Red-orange masked fish')).toBe('RF')
    expect(initialsOf('Bone')).toBe('BO')
    expect(initialsOf('')).toBe('?')
  })
})
