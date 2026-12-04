import { lazy } from 'react'
import type { ComponentType } from 'react'

/**
 * Every game's screens load on demand, so the main bundle (which the offline precache has a size cap on)
 * holds Home and Blood on the Clocktower only, and each other game is its own chunk fetched when its room opens.
 * The screens are named exports; this turns one into the default export React.lazy wants.
 */
function screen<M extends Record<string, any>, K extends keyof M>(load: () => Promise<M>, name: K) {
  return lazy(() => load().then(m => ({ default: m[name] as ComponentType<any> })))
}

export const FakeArtistLobbyScreen    = screen(() => import('./screens/FakeArtistLobbyScreen'), 'FakeArtistLobbyScreen')
export const FakeArtistDrawScreen     = screen(() => import('./screens/FakeArtistDrawScreen'), 'FakeArtistDrawScreen')
export const FakeArtistRevealScreen   = screen(() => import('./screens/FakeArtistRevealScreen'), 'FakeArtistRevealScreen')
export const SkullLobbyScreen         = screen(() => import('./screens/SkullLobbyScreen'), 'SkullLobbyScreen')
export const SkullGameScreen          = screen(() => import('./screens/SkullGameScreen'), 'SkullGameScreen')
export const HarmoniesLobbyScreen     = screen(() => import('./screens/HarmoniesLobbyScreen'), 'HarmoniesLobbyScreen')
export const HarmoniesGameScreen      = screen(() => import('./screens/HarmoniesGameScreen'), 'HarmoniesGameScreen')
export const HarmoniesEndScreen       = screen(() => import('./screens/HarmoniesEndScreen'), 'HarmoniesEndScreen')
export const WingspanLobbyScreen     = screen(() => import('./screens/WingspanLobbyScreen'), 'WingspanLobbyScreen')
export const WingspanGameScreen      = screen(() => import('./screens/WingspanGameScreen'), 'WingspanGameScreen')
export const WingspanEndScreen       = screen(() => import('./screens/WingspanEndScreen'), 'WingspanEndScreen')
export const TendLobbyScreen          = screen(() => import('./screens/TendLobbyScreen'), 'TendLobbyScreen')
export const TendGameScreen           = screen(() => import('./screens/TendGameScreen'), 'TendGameScreen')
export const HeatLobbyScreen          = screen(() => import('./screens/HeatLobbyScreen'), 'HeatLobbyScreen')
export const HeatGameScreen           = screen(() => import('./screens/HeatGameScreen'), 'HeatGameScreen')
export const LlLobbyScreen            = screen(() => import('./screens/LlLobbyScreen'), 'LlLobbyScreen')
export const LlGameScreen             = screen(() => import('./screens/LlGameScreen'), 'LlGameScreen')
export const CrLobbyScreen            = screen(() => import('./screens/CrLobbyScreen'), 'CrLobbyScreen')
export const CrGameScreen             = screen(() => import('./screens/CrGameScreen'), 'CrGameScreen')
export const TendCreate               = screen(() => import('./components/tend/Lobby'), 'TendCreate')
export const DuelLobbyScreen          = screen(() => import('./screens/DuelLobbyScreen'), 'DuelLobbyScreen')
export const DuelDraftThenTable       = screen(() => import('./screens/DuelDraftScreen'), 'DuelDraftThenTable')
export const DuelEndScreen            = screen(() => import('./screens/DuelEndScreen'), 'DuelEndScreen')
export const LotrLobbyScreen          = screen(() => import('./screens/LotrLobbyScreen'), 'LotrLobbyScreen')
export const LotrGameScreen           = screen(() => import('./screens/LotrGameScreen'), 'LotrGameScreen')
export const DcLobbyScreen            = screen(() => import('./screens/DcLobbyScreen'), 'DcLobbyScreen')
export const DcGameScreen             = screen(() => import('./screens/DcGameScreen'), 'DcGameScreen')
export const DcEndScreen              = screen(() => import('./screens/DcEndScreen'), 'DcEndScreen')
export const WhatOnEarthLobbyScreen   = screen(() => import('./screens/WhatOnEarthLobbyScreen'), 'WhatOnEarthLobbyScreen')
export const WhatOnEarthPlayScreen    = screen(() => import('./screens/WhatOnEarthPlayScreen'), 'WhatOnEarthPlayScreen')
export const SpyfallLobbyScreen       = screen(() => import('./screens/SpyfallLobbyScreen'), 'SpyfallLobbyScreen')
export const SpyfallLocationsScreen   = screen(() => import('./screens/SpyfallLocationsScreen'), 'SpyfallLocationsScreen')
export const SpyfallPlayScreen        = screen(() => import('./screens/SpyfallPlayScreen'), 'SpyfallPlayScreen')
export const TwoRoomsLobbyScreen      = screen(() => import('./screens/TwoRoomsLobbyScreen'), 'TwoRoomsLobbyScreen')
export const TwoRoomsPlayScreen       = screen(() => import('./screens/TwoRoomsPlayScreen'), 'TwoRoomsPlayScreen')
