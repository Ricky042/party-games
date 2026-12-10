// The Champion's opening monologue (the user, 2026-12-10: "an intro monologue from one of them? well well well some type
// of thing"): one Champion seat says one of these, a line at a time, as the game starts. With a second Champion at the
// table, it heckles the first after. `{name}`: a human at the table. Every line fits a bubble (DC_BUBBLE_MAX), with a
// name of up to 8 letters.
import type { DcEmoteMood } from '../../../types/dc'

export interface Monologue { mood: DcEmoteMood; lines: string[] }

export const MONOLOGUES: Monologue[] = [
  { mood: 'sip', lines: [
    'well well well',
    'if it isn’t {name}',
    'back for more?',
    'i’ve played 40 million games',
    'you’ve played… some',
    'let’s make this quick',
  ] },
  { mood: 'cool', lines: [
    'ah. {name}. we meet again',
    'i’ve been training. have you?',
    'didn’t think so',
    'shuffle up. it won’t help',
  ] },
  { mood: 'think', lines: [
    'i ran the numbers, {name}',
    'all of them',
    'you win 3% of the time',
    'i rounded up. to be nice',
    'good luck. truly. you need it',
  ] },
  { mood: 'popcorn', lines: [
    'oh this is gonna be fun',
    'for me',
    'not for you {name}',
    'you’ll see',
  ] },
  { mood: 'aura', lines: [
    'they told me i’d be facing {name}',
    'i laughed for 4 milliseconds',
    'that’s a long time for me',
    'anyway. good luck',
    'lol',
  ] },
  { mood: 'mew', lines: [
    'gentle reminder',
    'i do not get tired',
    'i do not get tilted',
    'i do not lose to {name}',
    'begin',
  ] },
  { mood: 'sus', lines: [
    'wait. {name}?',
    'the {name}?',
    'the one i beat last time?',
    'oh this is awkward',
    'for you',
  ] },
  { mood: 'skill', lines: [
    'welcome {name}',
    'to the last game you’ll enjoy',
    'today',
    'i’ll try to make it quick',
    'i won’t',
  ] },
]

/** A second Champion's answer to the first's monologue. */
export const HECKLES: string[] = [
  'he does this every game',
  'bro rehearsed that',
  'ignore him, i’m the real threat',
  'nice speech. i’m still winning',
  '…is he done?',
  'cringe. but he’s right',
  'ok mr main character',
]
