// Tend "Valley Road" goods (SPEC.md section 6), drawn by hand on a 24 x 24 grid. The look: flat painted shapes, no
// outlines and no gradients, one lighter facet, at most three colours per icon. Creatures are side-on silhouettes
// without cartoon faces (a single eye dot at most, in one of the icon's own colours). Ported from the design board's
// icon dictionary (docs/design/tend-valley-road/index.html) and reworked to those rules.
import type { ReactElement } from 'react'

/** A side-on fish, facing left: body with its tail, a lighter belly, an accent tail and eye. */
const fish = (body: string, belly: string, accent: string, extra?: ReactElement) => (
  <>
    <path d="M2 12c2.6-4.6 7.2-6.6 11.6-5.6 1.8.4 3.2 1.4 4.3 2.6L22.5 6v12l-4.6-3c-1.1 1.2-2.5 2.2-4.3 2.6C9.2 18.6 4.6 16.6 2 12z" fill={body} />
    <path d="M2.9 13.2c2.8 3.2 7.3 4.4 11.2 3.1 1.4-.5 2.6-1.2 3.6-2.2-4.6.5-9.8.2-14.8-.9z" fill={belly} />
    <path d="M17.9 9L22.5 6v12l-4.6-3c.8-1 1.1-2 1.1-3s-.3-2-1.1-3z" fill={accent} />
    {extra}
    <circle cx="6.1" cy="10.9" r="1.05" fill={accent} />
  </>
)

/** A medal: two ribbon tails, a disc, a lighter inner disc. */
const medal = (disc: string, ribbon: string, inner: string, extra?: ReactElement) => (
  <>
    <path d="M6.5 2h4.5l2 8H8.5zM17.5 2H13l-2 8h4.5z" fill={ribbon} />
    <circle cx="12" cy="15" r="6.8" fill={disc} />
    <circle cx="12" cy="15" r="3.9" fill={inner} />
    {extra}
  </>
)

/** A card with a coloured band, a tinted card behind it for depth. */
const card = (band: string, tint: string) => (
  <>
    <rect x="7.5" y="3.5" width="13" height="18" rx="2.4" fill={tint} transform="rotate(10 14 12.5)" />
    <rect x="4" y="2.5" width="13" height="18" rx="2.4" fill="#FFFDF8" />
    <path d="M4 4.9a2.4 2.4 0 0 1 2.4-2.4h8.2A2.4 2.4 0 0 1 17 4.9V9H4z" fill={band} />
    <path d="M7 12.5h7M7 15.8h4.5" stroke={tint} strokeWidth="1.7" strokeLinecap="round" fill="none" />
  </>
)

export const GOOD_ART: Record<string, ReactElement> = {
  // ---------------------------------------------------------------- farm
  'tiny-orange-sprout': (
    <>
      <rect x="10.9" y="11.5" width="2.2" height="10" rx="1.1" fill="#3F8F33" />
      <path d="M12 14c-5.5 0-7.6-2.6-7.6-6.6 5.6 0 7.6 2.6 7.6 6.6z" fill="#F28A2E" />
      <path d="M12 12.6c0-4.6 2.5-7.6 7.6-7.6 0 5-3 7.6-7.6 7.6z" fill="#F7B04B" />
    </>
  ),
  pineapple: (
    <>
      <ellipse cx="12" cy="15.2" rx="6.2" ry="6.8" fill="#E8B020" />
      <path d="M12 8.4c-3.4 0-6.2 3-6.2 6.8 0 1 .2 2 .6 2.8 2.4-4.4 6-7.6 10.4-8.4-1.3-.8-3-1.2-4.8-1.2z" fill="#F7D45A" />
      <g fill="#F7D45A"><path d="M9.6 14.2l1.2-1.2 1.2 1.2-1.2 1.2zM13.6 14.2l1.2-1.2 1.2 1.2-1.2 1.2zM11.6 17.4l1.2-1.2 1.2 1.2-1.2 1.2zM7.8 17.4L9 16.2l1.2 1.2L9 18.6zM15.4 17.4l1.2-1.2 1.2 1.2-1.2 1.2z" /></g>
      <path d="M12 9.2C8.3 8.4 7 5.6 7.9 3.6c1.9 0 3 1 4 2.9.1-2 1-3.9 2.5-4.9 1.4 2 1 3.9.1 5 1.4-.9 2.8-.9 3.8 0-.2 2-2.8 2.9-6.3 2.6z" fill="#4FA83A" />
    </>
  ),
  'purple-flower': (
    <>
      <g fill="#8A56C8">
        <circle cx="12" cy="6.3" r="4" /><circle cx="17.4" cy="10.2" r="4" /><circle cx="15.3" cy="16.6" r="4" />
        <circle cx="8.7" cy="16.6" r="4" /><circle cx="6.6" cy="10.2" r="4" />
      </g>
      <path d="M12 2.3a4 4 0 0 1 3.9 3.2A5.5 5.5 0 0 0 9 7.1 4 4 0 0 1 12 2.3zM17.4 6.2a4 4 0 0 1 3.6 5.5 5.5 5.5 0 0 0-4.6-3.4z" fill="#B38AE6" />
      <circle cx="12" cy="12" r="3.3" fill="#F7D45A" />
    </>
  ),
  'blue-bird': (
    <>
      <path d="M3.4 14.2c0-5 3.9-8.6 8.4-8.6 3 0 5 2 5.4 4.9l4.4 1.3-4.4 2c-1 4-4 6.4-7.4 6.4-4 0-6.4-2.4-6.4-6z" fill="#3E86DA" />
      <path d="M5.4 13.4c2-3.2 5.8-3.4 8-1.2-1.1 3.8-5.9 4.8-8 1.2z" fill="#8EC0F2" />
      <path d="M17.2 10.5l4.4 1.3-4.4 2zM2.5 17.4l1.3-3.6 3.4 3.3c-1.6 1.2-3.3 1.3-4.7.3z" fill="#F2A230" />
      <circle cx="14.3" cy="9.4" r="1" fill="#F2A230" />
    </>
  ),
  'pink-lotus': (
    <>
      <path d="M3 9.5c5 0 8 3 9 8.5-6 0-9-3-9-8.5zM21 9.5c-5 0-8 3-9 8.5 6 0 9-3 9-8.5z" fill="#E86A9E" />
      <path d="M12 3.5c3.5 4.5 4 9 0 14.5-4-5.5-3.5-10 0-14.5z" fill="#F7A3C4" />
      <path d="M4.5 18h15c-1 2.6-4.2 3.6-7.5 3.6S5.5 20.6 4.5 18z" fill="#4FA83A" />
    </>
  ),
  'orange-nest': (
    <>
      <g fill="#F2742E">
        <circle cx="12" cy="4.6" r="2.6" /><circle cx="15.4" cy="7.4" r="2.6" /><circle cx="8.6" cy="7.4" r="2.6" /><circle cx="12" cy="9.6" r="2.4" />
      </g>
      <circle cx="12" cy="7.2" r="1.9" fill="#E3AE6C" />
      <path d="M2.5 12.4h19c0 5-4.2 8.8-9.5 8.8S2.5 17.4 2.5 12.4z" fill="#A86A32" />
      <path d="M2.5 12.4h19c0 1.2-.3 2.3-.7 3.3H3.2c-.4-1-.7-2.1-.7-3.3z" fill="#E3AE6C" />
      <path d="M6.5 18.6h11" stroke="#E3AE6C" strokeWidth="1.4" strokeLinecap="round" />
    </>
  ),
  'white-bucket': (
    <>
      <path d="M7 8.3c0-6.4 10-6.4 10 0" stroke="#7E8AA2" strokeWidth="1.9" fill="none" strokeLinecap="round" />
      <path d="M4.6 8.4h14.8l-1.9 12.8H6.5z" fill="#D6DEEA" />
      <path d="M4.6 8.4h7.6l-.6 12.8H6.5z" fill="#FFFFFF" />
      <path d="M4.6 8.4h14.8l-.5 3.3H5.1zM5.8 17h12.4l-.3 1.8H6.1z" fill="#7E8AA2" />
    </>
  ),
  // ---------------------------------------------------------------- mining
  'blue-rock': (
    <>
      <path d="M3 17l3-8.5 6-4 7.5 3 2 8.5-4 4H7z" fill="#4E7FC8" />
      <path d="M6 8.5l6-4 2.5 6.5-5.5 3z" fill="#8FB6EC" />
    </>
  ),
  'orange-rock': (
    <>
      <path d="M2.5 16l4-9.5 7.5-2 6 5 1.5 7.5-5 3H7z" fill="#D9742A" />
      <path d="M6.5 6.5l7.5-2 1 6.5-6.5 2z" fill="#F7AE6A" />
    </>
  ),
  'purple-crystal': (
    <>
      <path d="M4.5 12.5l3.5-2.5 2 11H6zM19.5 13.5l-3.5-2.5-2 10h4z" fill="#6C3FA8" />
      <path d="M12 2l4.5 6.5-2 12.5h-5l-2-12.5z" fill="#8A56C8" />
      <path d="M12 2l4.5 6.5L12 11z" fill="#CDB0F4" />
    </>
  ),
  fossil: (
    <>
      <circle cx="12" cy="12" r="9.3" fill="#A8744A" />
      <path d="M12 2.7a9.3 9.3 0 0 0-9.3 9.3c0 2 .6 3.8 1.7 5.3A9.3 9.3 0 0 1 17.3 4.4 9.2 9.2 0 0 0 12 2.7z" fill="#C08A5C" />
      <path d="M12.5 12.5a1.5 1.5 0 1 0-2-1.5 3.5 3.5 0 1 0 5.5-2.5 6 6 0 1 0 2 7.5" stroke="#F1DDBD" strokeWidth="1.9" fill="none" strokeLinecap="round" />
    </>
  ),
  bone: (
    <g transform="rotate(-40 12 12)">
      <rect x="4.5" y="10" width="15" height="4" fill="#EFE3C8" />
      <circle cx="4.8" cy="9.3" r="3" fill="#EFE3C8" /><circle cx="4.8" cy="14.7" r="3" fill="#D3BD92" />
      <circle cx="19.2" cy="9.3" r="3" fill="#EFE3C8" /><circle cx="19.2" cy="14.7" r="3" fill="#D3BD92" />
      <rect x="5" y="12.3" width="14" height="1.7" fill="#D3BD92" />
    </g>
  ),
  'orange-shell': (
    <>
      <path d="M12 21L2.5 10.5C4.5 5 9.5 3 12 3s7.5 2 9.5 7.5z" fill="#F28A2E" />
      <path d="M12 21L2.5 10.5C4.5 5 9.5 3 12 3z" fill="#F7B06A" />
      <path d="M12 21V4.5M12 21L6.6 6.2M12 21l5.4-14.8M12 21L3.6 10.9M12 21l8.4-10.1" stroke="#B9560E" strokeWidth="1.1" fill="none" />
      <path d="M9.6 19.5h4.8L12 22z" fill="#B9560E" />
    </>
  ),
  'blue-gem': (
    <>
      <path d="M6 3.5h12l4 6.5-10 11.5L2 10z" fill="#3E9BE0" />
      <path d="M2 10h20l-10 11.5z" fill="#2E7FC0" />
      <path d="M6 3.5l6 6.5 6-6.5z" fill="#C9E8FB" />
    </>
  ),
  'rainbow-rock': (
    <>
      <path d="M3 17l3-9 7-3 7 4 1 8-4 3H7z" fill="#E5524E" />
      <path d="M5 11h15.6l.5 3.4H3.9z" fill="#F2C230" />
      <path d="M3.9 14.4h17.2l-.1 2.6-4 3H7l-4-3z" fill="#5EB5DC" />
    </>
  ),
  'pink-jar': (
    <>
      <path d="M8 4h8v2.5c3 2 4 4.5 4 7.5 0 5-3 7.5-8 7.5S4 19 4 14c0-3 1-5.5 4-7.5z" fill="#EE7FB0" />
      <rect x="7.2" y="2" width="9.6" height="3.4" rx="1.3" fill="#A8744A" />
      <path d="M7.2 11.5c-.3 3 .8 5.3 3 6.5" stroke="#FBD0E3" strokeWidth="1.9" fill="none" strokeLinecap="round" />
    </>
  ),
  // ---------------------------------------------------------------- fish (side-on, no faces)
  'blue-sea-creature': (
    <>
      <path d="M10.5 21.5V14L5 9V4.5h3V8l2.5 2.3V2.5h3v7.8L16 8V4.5h3V9l-5.5 5v7.5z" fill="#3E7FD0" />
      <circle cx="6.5" cy="4.5" r="1.8" fill="#9CC6F2" /><circle cx="12" cy="2.8" r="1.8" fill="#9CC6F2" /><circle cx="17.5" cy="4.5" r="1.8" fill="#9CC6F2" />
      <path d="M7.5 21.5h9c0-1.6-2-2.6-4.5-2.6s-4.5 1-4.5 2.6z" fill="#9CC6F2" />
    </>
  ),
  'purple-sea-creature': (
    <>
      <path d="M8 6.4L7 2.8l3 2.6zM12 5.5l1-3.7 1.4 3.9zM16.2 6.6l2.2-3 .2 3.9zM3.3 11.2L.9 9.6 3 13zM19.6 16.8l2.4 2-2.8.2zM9 19.2l-1 2.7 2.8-1.6z" fill="#5B2A6E" />
      <path d="M2.6 13c0-4.4 3.6-7.6 8.4-7.6 3.9 0 7 2.2 7.9 5.3L22.5 8v9.5l-3.7-2.4C17.8 18 14.8 20 11 20c-4.8 0-8.4-2.6-8.4-7z" fill="#8A56C8" />
      <path d="M3.4 15c1.6 2.8 4.4 4 7.6 4 3 0 5.4-1.2 6.8-3.4-4.6 1-9.6.8-14.4-.6z" fill="#CDB0F4" />
      <circle cx="7" cy="11.4" r="1.1" fill="#5B2A6E" />
    </>
  ),
  'yellow-fish': fish('#F2C230', '#F9DE7A', '#F28A2E', <path d="M8 7.1c2-2.6 5.2-2.9 7.6-1.1l-2.3 1.4c-1.8-.6-3.6-.7-5.3-.3z" fill="#F28A2E" />),
  'pink-fish': (
    <>
      <path d="M19 5.5c-6.5-3-14 1-14 7.5 0 4.5 3.5 7.5 7.5 7.5 3 0 5.5-2 5.5-4.5h-4.5c0 1-1.2 1.2-2.2 0-2-2.5.2-6.5 4.2-6.5z" fill="#F28AA8" />
      <path d="M6.3 15.6c1.2 2.6 3.6 4 6.2 4 1.8 0 3.4-.8 4.4-2-3.6.6-7.4 0-10.6-2z" fill="#F9C3D4" />
      <path d="M8 8.5l2.5 3M6 11.5l3.2 1.5M6.2 15l3-.5" stroke="#D95A82" strokeWidth="1.2" fill="none" />
      <path d="M19 5.5l3-2.5M19 5.5l3.5.5" stroke="#D95A82" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <circle cx="16" cy="7.3" r=".95" fill="#D95A82" />
    </>
  ),
  'white-duck-fish': fish('#D3DDEB', '#FFFFFF', '#F28A2E', (
    <>
      <path d="M2.4 11.4L0 12.1l2.4.9c.3-.6.3-1.1 0-1.6z" fill="#F28A2E" />
      <path d="M7.4 7.2c.9-2.8 3.4-4 6-3.5l-1.8 3.4c-1.4-.3-2.8-.2-4.2.1z" fill="#F28A2E" />
    </>
  )),
  'blue-orb-creature': (
    <>
      <path d="M5 12L1.5 8.5v7zM19 12l3.5-3.5v7zM12 4.2l-2.2-2.6h4.4z" fill="#2E7FC0" />
      <circle cx="12" cy="12" r="7.8" fill="#4AA8E8" />
      <circle cx="12" cy="12" r="4.3" fill="#C9E8FB" />
      <circle cx="12" cy="12" r="1.7" fill="#2E7FC0" />
    </>
  ),
  'red-mask-fish': fish('#E8603A', '#F7B04B', '#3A2440', (
    <>
      <path d="M7.4 7.4L8.2 3.6l2 2.7 1.5-3.4 1.4 3.4 2-2.4.4 4c-3-.9-5.6-.9-8.1-.5z" fill="#F7B04B" />
      <path d="M4.6 8.7h4.6v6.4H4.4C3.4 14.2 2.6 13.2 2 12c.7-1.3 1.6-2.4 2.6-3.3z" fill="#3A2440" />
    </>
  )),
  'green-seahorse': (
    <>
      <path d="M6 20c7 2 10-2 6.5-5.5S10 7 16.5 5.5" stroke="#3FA86A" strokeWidth="4.2" fill="none" strokeLinecap="round" />
      <path d="M7.4 19.4c4.4.8 6.4-1.5 4.1-4" stroke="#9AD9AE" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <circle cx="17.3" cy="5.3" r="3.2" fill="#3FA86A" />
      <path d="M19.5 4.5l3.5 1-3.5 1.3zM4 21.5l-2.5-3 4 .5zM13.6 9.2l-3-1.2.4 3.3z" fill="#2E8A4E" />
      <circle cx="17.6" cy="4.6" r=".9" fill="#2E8A4E" />
    </>
  ),
  'pink-squid': (
    <>
      <path d="M8 10.4C5.5 10 3.7 8 1.6 8.6M7.5 12C4.8 12 3.6 13 1.4 12.4M8 13.6c-2.5.4-4.2 2.4-6.4 1.8" stroke="#FAD0E1" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M9 8.4h7.6c2.6 0 4.6 1.6 5.9 3.6-1.3 2-3.3 3.6-5.9 3.6H9c-1.3 0-2.2-1.6-2.2-3.6S7.7 8.4 9 8.4z" fill="#F28AB4" />
      <path d="M16.6 8.6l3.4-4.2.9 5.6zM16.6 15.4l3.4 4.2.9-5.6zM9.4 12.5h9.4c-.6 1.3-2 2.2-3.6 2.2H9.4c-.6 0-.9-1-.9-1.1z" fill="#FAD0E1" />
      <circle cx="10.4" cy="10.9" r="1.05" fill="#C8456E" />
    </>
  ),
  'grey-green-creature': (
    <>
      <path d="M6 14.2l-3 4.6h4.8zM15.4 14.2l1.4 4.8 3.2-1.8zM19.6 12.2c.4-1.6 1.6-2.4 2.6-2.2.8.2 1.3 1.2 1 2.6-.3 1.1-1.2 1.8-2.4 1.8z" fill="#5F8068" />
      <path d="M3.4 14.6c0-4.8 3.8-8.1 8.4-8.1s8.4 3.3 8.4 8.1z" fill="#7FA08A" />
      <path d="M7.6 8.4c1.2-.9 2.6-1.4 4.2-1.4 1.6 0 3 .5 4.2 1.4l-1 3.4H8.6zM4.7 12c.4-1.3 1.1-2.4 2-3.3l1 3.3zM15 11.8l1-3.2c1 .9 1.8 2 2.2 3.2z" fill="#B4CDB8" />
      <path d="M2.4 14.4h18.8v1.6H2.4z" fill="#5F8068" />
    </>
  ),
  'green-dragonfly': (
    <>
      <ellipse cx="13.4" cy="7.6" rx="7" ry="2" transform="rotate(-22 13.4 7.6)" fill="#A8E6C8" /><ellipse cx="14.6" cy="10.6" rx="6.4" ry="1.7" transform="rotate(-8 14.6 10.6)" fill="#A8E6C8" />
      <rect x="9" y="12" width="13.8" height="2.2" rx="1.1" fill="#2E8A4E" />
      <path d="M4.4 10.8h5.2c.8 0 1.4.6 1.4 1.3v2.2c0 .7-.6 1.3-1.4 1.3H4.4c-.8 0-1.4-.6-1.4-1.3v-2.2c0-.7.6-1.3 1.4-1.3z" fill="#3FA86A" />
      <circle cx="2.9" cy="13.2" r="2" fill="#2E8A4E" />
    </>
  ),
  'pink-axolotl': (
    <>
      <path d="M5.4 8.6L4.2 4.8M7.4 7.8l.2-3.8M9.4 8l1.4-3.4" stroke="#E5527E" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M8 18.4l-1.4 3M14.4 18.6l1.2 2.8" stroke="#E5527E" strokeWidth="1.9" fill="none" strokeLinecap="round" />
      <path d="M2 13c0-3.2 2.4-5.2 5.6-5.2 2 0 3.4.8 4.4 1.6h3.4c2.8 0 5 1 6.6 2.6l1.5 1.4-2.4.4c-1.6 2.6-3.8 3.8-6.6 3.8H9.6C9 18.2 8 18.6 6.8 18.6 4 18.6 2 16.4 2 13z" fill="#F7A8C4" />
      <path d="M2.8 15.4c1 1.9 2.6 3 4.4 3 1.3 0 2.2-.5 2.6-1.1h4.8c1.6 0 3-.4 4.2-1.3-5.4.6-11-.1-16-.6z" fill="#FCD3E2" />
      <circle cx="5.2" cy="11.8" r="1.05" fill="#E5527E" />
    </>
  ),
  // ---------------------------------------------------------------- social
  'red-card': card('#E5524E', '#F6C4C1'),
  'purple-card': card('#8A56C8', '#D9C2E3'),
  heart: (
    <>
      <path d="M12 21C5 16 2 12.5 2 8.5 2 5.5 4.3 3.5 7 3.5c2 0 3.8 1 5 3 1.2-2 3-3 5-3 2.7 0 5 2 5 5 0 4-3 7.5-10 12.5z" fill="#E5524E" />
      <path d="M6.5 6c-1.5.3-2.3 1.5-2.3 3" stroke="#F9B5B0" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </>
  ),
  // ---------------------------------------------------------------- wood
  wood: (
    <>
      <rect x="2.5" y="8" width="17" height="9" rx="4.5" fill="#7A4A6A" />
      <path d="M7 8h11v2.6H5.4C5.6 9.2 6.2 8.4 7 8z" fill="#9A6A8C" />
      <ellipse cx="18.5" cy="12.5" rx="3.3" ry="4.5" fill="#EBD3E2" />
      <ellipse cx="18.5" cy="12.5" rx="1.3" ry="2" fill="#7A4A6A" />
    </>
  ),
  'exo-wood': (
    <>
      <path d="M6 19.5l-3 2.5h5.5zM18 19.5l3 2.5h-5.5zM5.5 9.5h13v10.5h-13z" fill="#5E3552" />
      <ellipse cx="12" cy="9.5" rx="6.5" ry="3" fill="#EBD3E2" />
      <ellipse cx="12" cy="9.5" rx="3.3" ry="1.4" fill="#5E3552" />
      <path d="M12 6.6c0-3 1.5-4.6 4.2-4.6 0 3-1.5 4.6-4.2 4.6z" fill="#6BBF4A" />
    </>
  ),
  // ---------------------------------------------------------------- badges
  'orange-badge': medal('#F2742E', '#E5524E', '#F8B07E'),
  'blue-red-badge': medal('#3E7FD0', '#E5524E', '#9CC6F2'),
  'blue-ribbon-badge': (
    <>
      <path d="M8 13l-3 9 4-2 3 2 3-2 4 2-3-9z" fill="#2E68B8" />
      <path d="M12 1.8l1.9 1.3 2.3-.1.9 2.1 2 1.1-.3 2.3 1.2 2-1.5 1.8-.1 2.3-2.2.7-1.4 1.8-2.2-.7-2.2.7-1.4-1.8-2.2-.7-.1-2.3-1.5-1.8 1.2-2-.3-2.3 2-1.1.9-2.1 2.3.1z" fill="#4A8FE0" />
      <circle cx="12" cy="9.5" r="4.3" fill="#C9E8FB" />
    </>
  ),
  'purple-badge': medal('#8A56C8', '#5B2A6E', '#CDB0F4', <path d="M12 11.3l1.1 2.3 2.5.3-1.8 1.7.4 2.5-2.2-1.2-2.2 1.2.4-2.5-1.8-1.7 2.5-.3z" fill="#5B2A6E" />),
  // ---------------------------------------------------------------- tokens
  coin: (
    <>
      <circle cx="12" cy="12.6" r="9" fill="#D99A1C" />
      <circle cx="12" cy="11.4" r="8.8" fill="#F8D45A" />
      <path d="M9 7.9h6l-6 7h6" stroke="#8A5E00" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  geode: (
    <>
      <circle cx="12" cy="12" r="9.5" fill="#7C7488" />
      <path d="M12 4.5l6.5 4.5-2 8.5-8.5 1-3.5-7.5z" fill="#B58BE8" />
      <path d="M12 8l3.2 2.2-1 4.3-4.4.8-1.3-4.3z" fill="#EBDBFF" />
    </>
  ),
  wild: (
    <>
      <path d="M12 1.5l3.1 6.7 7.4.9-5.5 5 1.5 7.3L12 17.7l-6.5 3.7L7 14.1l-5.5-5 7.4-.9z" fill="#F2B84B" />
      <path d="M12 1.5l3.1 6.7 7.4.9-5.5 5L12 12z" fill="#FFE27A" />
    </>
  ),
  /** The cross-out token a task card gives ('x:<scope>' in the hand). */
  xtok: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="4.5" fill="#23202F" />
      <path d="M7.6 7.6l8.8 8.8M16.4 7.6l-8.8 8.8" stroke="#FFE27A" strokeWidth="2.8" fill="none" strokeLinecap="round" />
    </>
  ),
}
