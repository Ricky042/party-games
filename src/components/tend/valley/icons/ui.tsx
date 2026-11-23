// Tend "Valley Road" marks that are not goods (SPEC.md section 6): scratch finds, task marks, farm tool marks and UI
// marks. Same rules as the goods: flat painted shapes on a 24 x 24 grid, no outlines or gradients, one lighter facet,
// at most three colours. Animals are side-on shapes without cartoon faces.
import type { ReactElement } from 'react'

const soil = (n: number) => {
  // a tilled bed in n strips, a sprout over it: the size of crop a tool plants
  const step = 18 / n
  const lines: string[] = []
  for (let i = 1; i < n; i++) lines.push(`M${3 + i * step} 10v12`)
  return (
    <>
      <rect x="3" y="10" width="18" height="12" rx="2.5" fill="#B8797A" />
      <path d={lines.join('')} stroke="#D9A3A0" strokeWidth="1.3" fill="none" />
      <rect x="10.9" y="7" width="2.2" height="7" rx="1.1" fill="#3F9A33" />
      <path d="M12 9.4C7 9.4 5 7 5 3.2c5 0 7 2.4 7 6.2zM12 8.6c0-4.2 2.3-6.6 7-6.6 0 4.4-2.4 6.6-7 6.6z" fill="#3F9A33" />
    </>
  )
}

export const UI_ART: Record<string, ReactElement> = {
  // ---------------------------------------------------------------- scratch finds (the ones that are not goods)
  dust: (
    <>
      <ellipse cx="7.5" cy="16" rx="4" ry="3" fill="#A8977A" />
      <ellipse cx="15.5" cy="17" rx="5" ry="3.4" fill="#A8977A" />
      <ellipse cx="12.5" cy="10.5" rx="3" ry="2.3" fill="#A8977A" />
      <path d="M12.5 14.6c1.2-.9 2.8-1.2 4.4-1-.2.9-1 1.4-2 1.4z" fill="#D8CCB4" />
      <path d="M5 14.6c.7-.9 1.8-1.4 3-1.4-.2 1-1 1.5-1.8 1.6zM11 9.4c.6-.6 1.4-.9 2.3-.8-.2.7-.8 1.1-1.5 1.1z" fill="#D8CCB4" />
    </>
  ),
  mush: (
    <>
      <rect x="9.3" y="11.5" width="5.4" height="9.5" rx="2.5" fill="#FFF1D6" />
      <path d="M2.5 12.5c0-5.5 4-9 9.5-9s9.5 3.5 9.5 9z" fill="#E5524E" />
      <circle cx="8.5" cy="8" r="1.7" fill="#FFF1D6" /><circle cx="15" cy="9.3" r="1.3" fill="#FFF1D6" /><circle cx="12.3" cy="5.6" r="1" fill="#FFF1D6" />
      <path d="M2.5 12.5c0-5.5 4-9 9.5-9-3.6 1.4-6 4.6-6.3 9z" fill="#F07E78" />
    </>
  ),
  up: (
    <>
      <path d="M12 2.5l8.5 9.5h-5.3v9.5H8.8V12H3.5z" fill="#4FA83A" />
      <path d="M12 2.5V21.5H8.8V12H3.5z" fill="#8ED16E" />
    </>
  ),
  plus1: (
    <>
      <circle cx="12" cy="12" r="10" fill="#23202F" />
      <path d="M6.2 12h5.2M8.8 9.4v5.2M15.8 8.2v8M14.2 9.6l1.6-1.4" stroke="#FFE27A" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  plus2: (
    <>
      <circle cx="12" cy="12" r="10" fill="#23202F" />
      <path d="M5.8 12h4.8M8.2 9.6v4.8M13.4 10c.3-1.2 1.2-1.8 2.3-1.8 1.3 0 2.2.9 2.2 2 0 1.8-2.6 3-4.6 5.6h4.8" stroke="#FFE27A" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  // ---------------------------------------------------------------- task marks
  sprout: (
    <>
      <rect x="10.9" y="11.5" width="2.2" height="10" rx="1.1" fill="#3F8F33" />
      <path d="M12 13.5c-5.5 0-7.5-3-7.5-7 5.5 0 7.5 3 7.5 7zM12 12c0-4.5 2.5-6.5 6.5-6.5 0 4.5-2.5 6.5-6.5 6.5z" fill="#4FA83A" />
      <path d="M12 12c0-4.5 2.5-6.5 6.5-6.5z" fill="#8ED16E" />
    </>
  ),
  axe: (
    <>
      <rect x="10.7" y="3" width="2.6" height="19" rx="1.3" transform="rotate(35 12 12)" fill="#A8744A" />
      <path d="M15 6.9l2.8-3.9 3.6 2.4c1.9 1.9 1.7 4.6-1 6.2z" fill="#7E8AA2" />
      <path d="M21.4 5.4c1.9 1.9 1.7 4.6-1 6.2l-1.4-.9c1.9-1.3 2.2-3 1.1-4.4z" fill="#C3CBDA" />
    </>
  ),
  pick: (
    <>
      <rect x="10.7" y="6" width="2.6" height="16.5" rx="1.3" fill="#A8744A" />
      <path d="M2 10c5.5-7 14.5-7 20 0l-2.3 1.7c-4.5-4.5-11-4.5-15.4 0z" fill="#7E8AA2" />
      <path d="M2 10c5.5-7 14.5-7 20 0-6-4.2-14-4.2-20 0z" fill="#C3CBDA" />
    </>
  ),
  hook: (
    <>
      <path d="M13.5 4v10a4.3 4.3 0 1 1-8.6 0" stroke="#5A6480" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d="M4.9 14l-2.3 2.6 3.6.7z" fill="#5A6480" />
      <circle cx="13.5" cy="4" r="2.5" fill="#E5524E" />
      <path d="M11.4 2.7a2.5 2.5 0 0 1 3.6-.7 2.5 2.5 0 0 0-3 2.6z" fill="#F7A49F" />
    </>
  ),
  // ---------------------------------------------------------------- farm tools
  hoe: (
    <>
      <rect x="10.7" y="3" width="2.6" height="19" rx="1.3" transform="rotate(30 12 12)" fill="#A8744A" />
      <path d="M15.2 2.2l3.8 1.4 1.6 6.6-4.4-.6z" fill="#5A6480" />
      <path d="M20.6 10.2l-4.4-.6-.3-1.6 4.3.5z" fill="#8A94A8" />
    </>
  ),
  fence: (
    <>
      <rect x="1.5" y="8.4" width="21" height="3" rx="1" fill="#B48AA6" />
      <rect x="1.5" y="14.4" width="21" height="3" rx="1" fill="#B48AA6" />
      <path d="M4 21.5V6.2L6 3.6l2 2.6v15.3zM16 21.5V6.2l2-2.6 2 2.6v15.3z" fill="#7A4A6A" />
    </>
  ),
  trellis: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2.5" fill="#D9E7B5" />
      <path d="M3 9l6-6M3 15L15 3M3.6 20.4L20.4 3.6M9 21L21 9M15 21l6-6M3 9l12 12M3.6 3.6l16.8 16.8M9 3l12 12M3 15l6 6M15 3l6 6" stroke="#7A4A6A" strokeWidth="1.4" fill="none" />
    </>
  ),
  'crop-s': soil(2),
  'crop-m': soil(3),
  'crop-l': soil(4),
  berries: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2.5" fill="#D9E7B5" />
      <path d="M3 9l6-6M3 15L15 3M3.6 20.4L20.4 3.6M9 21L21 9M15 21l6-6M3 9l12 12M3.6 3.6l16.8 16.8M9 3l12 12M3 15l6 6M15 3l6 6" stroke="#7A4A6A" strokeWidth="1.2" fill="none" />
      <g fill="#3E86DA"><circle cx="8" cy="9" r="2.8" /><circle cx="15.6" cy="8.4" r="2.8" /><circle cx="12" cy="15.6" r="2.8" /></g>
    </>
  ),
  hen: (
    <>
      <path d="M13.6 5.6c-.2-2 .8-3.4 2-3.4.8 0 1.2.6 1.3 1.2.6-.4 1.6-.2 1.8.7.2.9-.4 1.6-1.2 1.9z" fill="#E5524E" />
      <path d="M2.6 9.6c2 .8 3.6 2.2 4.8 3.6.6-3.6 3-6.8 7.4-6.8 2.2 0 3.6 1.2 4.4 2.8l2.6.9-2.4 1.3c-.2 5.8-3.6 9.2-8.4 9.2-4.8 0-8-3.4-8.4-11z" fill="#EADCC4" />
      <path d="M8 15.2c1.6-2.6 4.4-3.4 7-2.2-1 3.4-4.6 4.6-7 2.2z" fill="#FFFFFF" />
      <path d="M19.2 9.1l2.6.9-2.4 1.3zM16.4 13.4c.8.4 1.2 1.4.8 2.4-.8-.2-1.4-1-1.4-1.8z" fill="#E5524E" />
    </>
  ),
  sheep: (
    <>
      <rect x="6.6" y="16.5" width="2.2" height="5" rx="1" fill="#3A3350" />
      <rect x="13.6" y="16.5" width="2.2" height="5" rx="1" fill="#3A3350" />
      <g fill="#E6DCC8"><circle cx="5.8" cy="12.4" r="3.8" /><circle cx="10" cy="9.6" r="4.4" /><circle cx="14.6" cy="10" r="4.2" /><circle cx="15.6" cy="14" r="3.8" /><circle cx="9.4" cy="14.6" r="4.2" /></g>
      <g fill="#FFFFFF"><circle cx="9.4" cy="8.6" r="2.6" /><circle cx="14.2" cy="8.8" r="2.2" /><circle cx="5.2" cy="11.4" r="1.9" /></g>
      <path d="M17.6 8.2c2.6-.4 4.6 1.4 4.6 3.6 0 1.6-1 2.6-2.4 2.6-1.8 0-3-1.4-3.2-3.2z" fill="#3A3350" />
    </>
  ),
  cow: (
    <>
      <rect x="4.6" y="16.4" width="2.4" height="5" rx="1" fill="#3A3350" />
      <rect x="13.4" y="16.4" width="2.4" height="5" rx="1" fill="#3A3350" />
      <rect x="1.8" y="8" width="16.4" height="10" rx="4" fill="#E6DCC8" />
      <path d="M5.8 8h4.8c0 2.8-1 4.2-2.8 4.2S5.4 10.8 5.8 8zM12.4 18c0-2.4 1-3.4 2.4-3.4s2.4 1 2.4 3.4z" fill="#3A3350" />
      <path d="M17.2 6.2c1.8-.8 4 0 4.6 2.2l.8 3.2c.4 1.6-.6 3-2.2 3-1.4 0-2.8-.8-3.2-2.4z" fill="#E6DCC8" />
      <path d="M17.2 6.2l-1.4-2 2.8 1.2zM20.2 13.4c1-.2 1.8-.6 2.2-1.4.2 1.6-.6 2.8-2.2 2.8z" fill="#3A3350" />
      <path d="M2.8 9.4c.6-.9 1.6-1.4 2.8-1.4h-1c-1 0-1.8.6-1.8 1.4zM11.2 8h5.2c1 .4 1.6 1.2 1.8 2.2h-5.4c-.6-1-1-1.6-1.6-2.2z" fill="#FFFFFF" />
    </>
  ),
  can: (
    <>
      <path d="M6 11c-5.5 0-5.5 7 0 7" stroke="#3E8FB8" strokeWidth="2" fill="none" />
      <path d="M6 8.5h10V21H6z" fill="#5EB5DC" />
      <path d="M6 8.5h3.4V21H6z" fill="#A6DAF0" />
      <path d="M16 12l6.5-5v3.5L16 16z" fill="#3E8FB8" />
    </>
  ),
  move: (
    <>
      <path d="M12 1.5l4 4.5h-2.7v4.7H18V8l4.5 4-4.5 4v-2.7h-4.7V18H16l-4 4.5L8 18h2.7v-4.7H6V16l-4.5-4L6 8v2.7h4.7V6H8z" fill="#5A6480" />
      <path d="M12 1.5l4 4.5h-4zM22.5 12L18 8v4z" fill="#8A94A8" />
    </>
  ),
  sun: (
    <>
      <path d="M12 1v4M12 19v4M1 12h4M19 12h4M4.2 4.2L7 7M17 17l2.8 2.8M4.2 19.8L7 17M17 7l2.8-2.8" stroke="#F2B84B" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <circle cx="12" cy="12" r="5.3" fill="#F2B84B" />
      <path d="M12 6.7a5.3 5.3 0 0 1 5.3 5.3H12z" fill="#FFE27A" />
    </>
  ),
  // ---------------------------------------------------------------- UI marks
  bolt: (
    <>
      <path d="M13.5 1.5L4.5 13.5h5.5l-1.5 9 9-12.5H12z" fill="#F2B84B" />
      <path d="M13.5 1.5L4.5 13.5H10z" fill="#FFE27A" />
    </>
  ),
  drop: (
    <>
      <path d="M12 2.5c4.5 5.5 6.5 8.5 6.5 11.5a6.5 6.5 0 0 1-13 0c0-3 2-6 6.5-11.5z" fill="#5EB5DC" />
      <path d="M8.4 13.6c0 2 1.2 3.6 3 4" stroke="#C6E4F4" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </>
  ),
  check: <path d="M4 12.5l5.5 5.5L20.5 6" stroke="#2F7A22" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />,
  cross: <path d="M5.5 5.5l13 13M18.5 5.5l-13 13" stroke="#23202F" strokeWidth="3.2" fill="none" strokeLinecap="round" />,
  lock: (
    <>
      <path d="M8 10V7.5a4 4 0 0 1 8 0V10" stroke="#5A6480" strokeWidth="2.4" fill="none" />
      <rect x="5" y="10" width="14" height="11" rx="2.5" fill="#5A6480" />
      <rect x="10.8" y="13.4" width="2.4" height="4.4" rx="1.2" fill="#A3ABC0" />
    </>
  ),
  gift: (
    <>
      <rect x="4" y="10" width="16" height="11.5" rx="2" fill="#E5524E" />
      <rect x="3" y="7" width="18" height="4.5" rx="1.5" fill="#F58A80" />
      <rect x="10.5" y="7" width="3" height="14.5" fill="#FFE27A" />
      <path d="M12 7c-2-4.5-6.5-3.5-5.5-1.3S10 7 12 7c2 0 4.5 1 5.5-1.3S14 2.5 12 7z" fill="#FFE27A" />
    </>
  ),
  cart: (
    <>
      <rect x="3" y="8" width="18" height="8.5" rx="3" fill="#F7F1E3" />
      <rect x="13" y="4.5" width="6.5" height="5.5" rx="2" fill="#5EB5DC" />
      <circle cx="7.5" cy="18" r="3.2" fill="#23202F" /><circle cx="17" cy="18" r="3.2" fill="#23202F" />
    </>
  ),
  tree: (
    <>
      <rect x="10.5" y="16" width="3" height="6" fill="#5E3552" />
      <path d="M12 1.5L19.5 17h-15z" fill="#9A6A8C" />
      <path d="M12 1.5L19.5 17H12z" fill="#7A4A6A" />
    </>
  ),
  barn: (
    <>
      <path d="M2.5 11l9.5-8 9.5 8v10.5h-19z" fill="#E5524E" />
      <path d="M2.5 11l9.5-8 9.5 8h-3L12 6l-6.5 5z" fill="#B3261E" />
      <rect x="9.3" y="13" width="5.4" height="8.5" fill="#F7F1E3" />
    </>
  ),
  awning: (
    <>
      <rect x="4" y="10" width="16" height="11.5" fill="#F7F1E3" />
      <rect x="9.5" y="13.5" width="5" height="8" fill="#E5524E" />
      <path d="M3 3.5h18l1.5 7h-21z" fill="#E5524E" />
      <path d="M8 3.5L7 10.5M12 3.5v7M16 3.5l1 7" stroke="#F7F1E3" strokeWidth="2" fill="none" />
    </>
  ),
  crate: (
    <>
      <rect x="3" y="4.5" width="18" height="17" rx="2" fill="#C98A5A" />
      <path d="M3 4.5l18 17M21 4.5l-18 17" stroke="#8A5524" strokeWidth="1.8" fill="none" />
      <rect x="3" y="4.5" width="18" height="3.5" fill="#8A5524" />
    </>
  ),
  menu: <path d="M4 6.5h16M4 12h16M4 17.5h16" stroke="#23202F" strokeWidth="2.4" strokeLinecap="round" fill="none" />,
}

/** What each scratch-off square shows once open ('.' is nothing; the rest are goods or marks above). */
export const SCRATCH_FIND_ICON: Record<string, string> = {
  w: 'wood', s: 'exo-wood', f: 'fossil', b: 'bone', j: 'pink-jar', o: 'geode', r: 'blue-rock', n: 'orange-rock', p: 'purple-crystal', g: 'blue-gem', e: 'orange-shell', a: 'rainbow-rock', 1: 'plus1', 2: 'plus2',
}

/** The task marks. */
export const TASK_ICON: Record<string, string> = { tend: 'sprout', chop: 'axe', mine: 'pick', fish: 'hook' }

/** The farm tools on the belt, by what they place or do. */
export const TOOL_ICON: Record<string, string> = {
  till: 'hoe', fence: 'fence', trellis: 'trellis', 'crop-s': 'crop-s', 'crop-m': 'crop-m', 'crop-l': 'crop-l', 'crop-t': 'berries',
  'animal-s': 'hen', 'animal-m': 'sheep', 'animal-l': 'cow', water: 'can', move: 'move', grow: 'sun',
}
