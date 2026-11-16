import type { ComponentType } from 'react'
import type { HeatState } from '../../types/heat'

/** Every design supplies these three screens, drawn on pretend data (use viewW()/viewH() like the real screens). */
export interface HeatDesignProps { state: HeatState; me: string }
/** An extra screen of a full set (design W): its own pretend situation, built with the real engine. */
export interface HeatDesignExtra { label: string; state: () => HeatState; C: ComponentType<HeatDesignProps> }
export interface HeatDesign { Lobby: ComponentType<HeatDesignProps>; Plan: ComponentType<HeatDesignProps>; Resolve: ComponentType<HeatDesignProps>; extras?: Record<string, HeatDesignExtra> }
