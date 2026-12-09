// The screen elements the Helper's tips may ring. Each is an attribute a screen already carries (or gains in the
// Helper's build); content.test.ts checks every aim in the content names one of these.
export const DC_ANCHORS = ['yourHand', 'playAll', 'endTurn', 'toRack', 'lineUpGrid', 'kick', 'superVillain', 'cmd', 'cycle', 'mill', 'vpCount', 'logButton', 'vow', 'battery', 'cmdOpen'] as const
export const TEND_ANCHORS = ['data-stop', 'data-task-card', 'data-coin-chip', 'data-hand-good', 'data-tend="finish"', 'data-tend="energy"', 'data-tend="undo"', 'data-tend="menu"', 'data-tend="board"'] as const

export const dc = (name: (typeof DC_ANCHORS)[number]) => ({ sel: [`[data-dc="${name}"]`] })
export const tend = (attr: (typeof TEND_ANCHORS)[number]) => ({ sel: [`[${attr}]`] })
