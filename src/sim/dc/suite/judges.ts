// The judges a patch is tried against. A balance change is only believed if it helps (or at least does no harm) under every one:
//   A  Champion, the strongest player, against Masters (does depth of play still win?)
//   B  Master against Hard bots (the main skill read, and the table most of the scorecard uses)
//   C  a human-like mixed table: Hard, Planner, Greedy and a shallow Master, which plays more like a person than the net does
import { champBot, masterBot } from './run'

export interface Judge { id: 'A' | 'B' | 'C'; label: string; /** the seat whose results are the judge's */ strong: string; bots: (players: number) => string[] }
const rest = (p: number, b: string) => Array(p - 1).fill(b) as string[]

export const JUDGES: Judge[] = [
  { id: 'A', label: 'Champion against Masters', strong: 'A', bots: p => [champBot('A'), ...rest(p, masterBot('B'))] },
  { id: 'B', label: 'Master against Hard bots', strong: 'M', bots: p => [masterBot('M'), ...rest(p, 'hard')] },
  { id: 'C', label: 'a human-like table', strong: 'M', bots: p => [masterBot('M', 'n=4'), ...['hard', 'planner', 'greedy', 'hard'].slice(0, p - 1)] },
]
export const judgeOf = (id: string): Judge => JUDGES.find(j => j.id === id) ?? JUDGES[1]
