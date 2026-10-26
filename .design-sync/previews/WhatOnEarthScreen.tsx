import type { CSSProperties } from 'react'
import { WhatOnEarthScreen } from 'party-games-ds'

// What On Earth's real play screen, in games played through its rules (Sam is you and hosts). The card is 423 × 860, so the phone inside its margins is 375 × 812.
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties

export const FreeForAll = () => <div style={phone}><WhatOnEarthScreen situation="woeFfa" /></div>
export const AFewTurnsIn = () => <div style={phone}><WhatOnEarthScreen situation="woeLater" /></div>
export const Teams = () => <div style={phone}><WhatOnEarthScreen situation="woeTeams" /></div>
