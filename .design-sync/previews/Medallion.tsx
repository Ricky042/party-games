import type { ReactNode } from 'react'
import { Medallion, GameThemeProvider, getGame, clocktower, colors, type } from 'party-games-ds'

// The engraved role medallions: Trouble Brewing's characters by type, on the day and night surfaces and on a card.
const tb = clocktower.scriptRoles('troubleBrewing')
const bmr = clocktower.scriptRoles('badMoonRising')
const Row = ({ ids, surface, bg }: { ids: string[]; surface: 'day' | 'night' | 'bone'; bg: string }) => (
  <div style={{ background: bg, width: 375, padding: 12, boxSizing: 'border-box', display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', rowGap: 10 }}>
    {ids.map(id => (
      <div key={id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
        <Medallion roleId={id as never} size={44} surface={surface} />
        <span style={{ ...type.small, fontSize: 11, lineHeight: '13px', textAlign: 'center', color: surface === 'bone' ? colors.ink : colors.smoke }}>{clocktower.roles[id as never].name}</span>
      </div>
    ))}
  </div>
)
const Lamp = ({ children }: { children: ReactNode }) => <GameThemeProvider flavor={getGame('botc')}>{children}</GameThemeProvider>
const lamp = getGame('botc')!.lamp

export const TroubleBrewingByDay = () => <Lamp><Row ids={[...tb.townsfolk, ...tb.outsiders, ...tb.minions, ...tb.demons]} surface="day" bg={lamp.table} /></Lamp>
export const AtNight = () => <Lamp><Row ids={[...tb.minions, ...tb.demons, 'monk', 'ravenkeeper', 'empath', 'fortuneTeller', 'butler', 'drunk']} surface="night" bg={lamp.night} /></Lamp>
export const OnACard = () => <Lamp><Row ids={['washerwoman', 'investigator', 'chef', 'slayer', 'imp']} surface="bone" bg={colors.bone} /></Lamp>
export const BadMoonRising = () => <Lamp><Row ids={[...bmr.townsfolk, ...bmr.outsiders, ...bmr.minions, ...bmr.demons]} surface="day" bg={lamp.table} /></Lamp>
export const Sizes = () => (
  <Lamp><div style={{ background: lamp.table, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', gap: 16, alignItems: 'center', justifyContent: 'center' }}>
    <Medallion roleId={'imp' as never} size={96} surface="day" />
    <Medallion roleId={'imp' as never} size={44} surface="day" />
    <Medallion roleId={'imp' as never} size={24} surface="day" />
    <Medallion roleId={'imp' as never} size={16} surface="day" />
  </div></Lamp>
)
