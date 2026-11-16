import type { HeatDesign, HeatDesignProps } from './types'

const Stub = ({ state }: HeatDesignProps) => <div style={{ padding: 24, color: '#fff' }}>Design M stub · {state.phase}</div>
const design: HeatDesign = { Lobby: Stub, Plan: Stub, Resolve: Stub }
export default design
