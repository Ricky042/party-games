// A hero's emote (final_A/dc-chat §7, §7b): every hero's 8, and their 16 taunts and memes as tiles (tauntArt.ts), drawn as a kit on the same poses (emoteArt.ts, emoteHeroes.ts);
// the stand-in (the burst, the hero's card picture, the word) only for a hero not drawn. The loops run as CSS keyframes;
// `still` (a picker tile), reduced motion, or a `.reduced` ancestor stops them.
import { memo, useMemo } from 'react'
import './emotes.css'
import type { DcEmoteMood } from '../../../types/dc'
import { emoteHeroId, hero as drawHero, standIn } from './emoteArt'
import { isTaunt, taunt } from './tauntArt'
import { heroArtUrl } from './heroTalk'

export const HeroEmote = memo(function HeroEmote({ hero, mood, still, size, wordDelay }: {
  hero: string | undefined; mood: DcEmoteMood; still?: boolean; size: number | string
  /** when the word stamps in (ms after mount): 360 as an emote arrives */
  wordDelay?: number
}) {
  const html = useMemo(() => {
    const kit = emoteHeroId(hero)
    // a taunt or meme: a tile (120 × 100), drawn with the hero's kit (Batman's for a hero not drawn)
    if (isTaunt(mood)) return taunt(mood, { hero: kit, still })
    return kit ? drawHero(kit, mood, { still }) : standIn(heroArtUrl(hero), mood, { still })
  }, [hero, mood, still])
  const d = typeof size === 'number' ? size + 'px' : size
  const h = isTaunt(mood) ? (typeof size === 'number' ? Math.round(size * 100 / 120) + 'px' : '100%') : d
  return (
    <div aria-hidden style={{ width: d, height: h, position: 'relative', ['--wd' as string]: (wordDelay ?? 0) + 'ms' }}
      className={wordDelay ? 'emo-wd-delay' : undefined} dangerouslySetInnerHTML={{ __html: html }} />
  )
})
