import type { ComponentType } from 'react'
import type { HeatState } from '../../types/heat'

/** Every design supplies these three screens, drawn on pretend data. They fill the phone (use viewW()/viewH() like the real screens). */
export interface HeatDesignProps { state: HeatState; me: string }
export interface HeatDesign { Lobby: ComponentType<HeatDesignProps>; Plan: ComponentType<HeatDesignProps>; Resolve: ComponentType<HeatDesignProps> }
