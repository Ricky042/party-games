// The Art & Skywharf tab: the comic art style found with FLUX 3 Klein (full-art Emerald Dawn cards) and Skywharf, a
// proposal for taking Emerald Dawn out of DC into a world of our own that we could publish. The pictures live outside
// the repo, in A:/claude-work/art-klein/picks (made by A:/claude-work/art-klein/klein.mjs), and go inside the page as
// data URLs, so they don't count against the artifact's 512 files. Without that folder the tab still builds, picture-less.
/* global URL */
import { existsSync, readFileSync } from 'node:fs'

const PICKS = 'A:/claude-work/art-klein/picks/'
const pic = name => {
  for (const ext of ['webp', 'jpg']) {
    const f = PICKS + name + '.' + ext
    if (existsSync(f)) return `data:image/${ext === 'jpg' ? 'jpeg' : 'webp'};base64,` + readFileSync(f).toString('base64')
  }
  return null
}

// The ten cards drawn full-art, with the text they have in Emerald Dawn.
export const FULL_ART = [
  ['atrocitus', 'Atrocitus', 'Villain', 6, 'red', '+3 Power\nOr Delve — 6+: +3 Power and Attack: Each foe gains a Weakness.'],
  ['dexstarr', 'Dex-Starr', 'Villain', 2, 'red', '+1 Power\nOr Delve — 3+: +1 Power and Entomb 3.'],
  ['mongul', 'Mongul', 'Villain', 6, 'yellow', '+3 Power\nAttack: Each foe gains a Weakness.\nIf you’ve discarded two or more cards from your hand this turn, +1 more Power.'],
  ['feargas', 'Fear Gas', 'Super Power', 2, 'yellow', '+1 Power\nMadness — +3 Power.'],
  ['grundy', 'Solomon Grundy', 'Villain', 4, 'black', '+1 Power\nOngoing: At the start of your turn, surveil 1.\nUndying.'],
  ['ghost', 'Gentleman Ghost', 'Villain', 2, 'black', '+1 Power\nYou may put a card from your discard pile on top of your deck.'],
  ['halring', 'Hal Jordan’s Ring', 'Equipment', 6, 'green', '+3 Power\nOr spend 6 Will — +7 Power.'],
  ['saintwalker', 'Saint Walker', 'Hero', 3, 'blue', '+1 Power\nSurveil 2.\nRecall 2.'],
  ['mirrormaster', 'Mirror Master', 'Villain', 3, 'blue', '+2 Power\nRecall 2.'],
  ['swampthing', 'Swamp Thing', 'Hero', 4, 'white', 'Resurrect 3.\nEntomb 4.'],
]

// Two Skywharf cards in the same frame, to show the world's own cards.
const SW_CARDS = [
  ['cardStoker', 'Stoker Brune', 'Scoundrel · Furnace Gang', 4, 'red', '+2 Wind\nOr Stoke — 4+: +3 Wind; 8+: +5 Wind.'],
  ['cardKite', 'Kite Duel', 'Manoeuvre · Stormchasers', 2, 'yellow', 'Throw a card overboard. If it had Gust, draw a card.'],
]

const WORLD = [
  ['wharf', 'Skywharf, the harbour city on the last peak above the cloud sea'],
  ['stormchaser', 'Captain Zaza Volt, Stormchasers (yellow · Gust)'],
  ['lamplighter', 'Captain Otto Fogg, Lamplighters (blue · Tether)'],
  ['ghostcrew', 'Captain Mortimer Gloam, Ghost Crew (black · Haunt)'],
  ['furnace', 'Captain Brune Cinder, Furnace Gang (red · Stoke)'],
  ['rigger', 'Captain Old Patches, Riggers (green · Grit)'],
  ['salvager', 'Captain Hook-Diver Mo, Salvagers (white · Salvage)'],
  ['admiral', 'The Grey Admiral, a storm on the Front'],
  ['kraken', 'Mother Kraken, a storm on the Front'],
  ['revenant', 'A Revenant (the old Black Lanterns): a ghost ship back from the Deep'],
]

const STYLE_HTML = `
<h2>The art style</h2>
<p>Your reference sheets (the Deadlock "European comic" icons) are Franco-Belgian caricature: chunky shapes, big noses and jaws, very thick black outlines, large solid black shadows, flat saturated colour, a warm orange ground. SDXL (our old model) couldn't draw it: it gave thin editorial sketches. <b>FLUX 3 Klein</b>, which was already installed in ComfyUI from the November art test, draws it out of the box from words alone, about 10 seconds a picture on the 3080. No reference images of the artist's work were fed to it: every picture here comes from a written description of the style.</p>
<p>Five looks were tried on three cards (two seeds each). <b>Icon</b> is closest to the references (and right for commander portraits and seat discs); <b>bd</b> and <b>ligne</b> carry a full background best. The house style below joins them: an icon-weight character (thick outline, solid blacks, flat fill) over a lighter, thinner-lined bande dessinée background, so the figure pops at phone size.</p>
<div class="sw-sheet" id="swSheets"></div>
<p><b>The house style prompt</b> (append to any scene): <i>__HOUSE__</i></p>
<p><b>Next, for consistency across 200 cards:</b> keep the best 30 to 40 pictures in this style and train a small style LoRA on them (our own pictures only), so every card, Captain and storm comes out of one hand.</p>`

export function skywharfData(house) {
  const sheets = ['sheet-a', 'sheet-b'].map(pic).filter(Boolean)
  const card = ([key, name, type, cost, colour, text], prefix) => ({ key, name, type, cost, colour, text, src: pic(prefix + key) })
  return {
    lede: 'Two things from one night’s work: a house art style that finally matches the reference sheets, shown on ten full-art Emerald Dawn cards, and Skywharf, a world of our own to take Emerald Dawn out of DC so it could be published.',
    styleHtml: STYLE_HTML.replace('__HOUSE__', house ?? '') + '',
    sheets,
    designHtml: readFileSync(new URL('./skywharf-design.html', import.meta.url), 'utf8'),
    fullArt: [...FULL_ART.map(c => card(c, 'card-')), ...SW_CARDS.map(c => card(c, 'sw-'))],
    world: WORLD.map(([key, caption]) => ({ src: pic('sw-' + key), caption })).filter(w => w.src),
  }
}
