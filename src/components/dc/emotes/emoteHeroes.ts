// The other 17 heroes' emote kits (final_A/dc-chat/design/emote-heroes.js, ported as written), on Batman's grid and
// poses: colours (cowl/skin/suit/cape/glove/sleeve…) + layers: back, base, over, top, chest (or body). `mask: true`
// gives glowing slit eyes (kit.eye); otherwise white eyes with ink pupils.
import type { EmoteKit, EmoteLib } from './emoteArt'

export function heroKits(lib: EmoteLib): Record<string, EmoteKit> {
  const { INK, YEL, S, star, lower, face, torso } = lib
  const K: Record<string, EmoteKit> = {}
  const add = (id: string, kit: EmoteKit) => { K[id] = kit }
  const ln = (d: string, c: string, w = 2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
  const sh = (d: string, f: string, w = 2.5) => `<path d="${d}" fill="${f}" ${S} stroke-width="${w}"/>`
  // long hair falling behind the head and onto the shoulders
  const longHair = (c: string) => sh('M30,52 Q26,17 60,16 Q94,17 90,52 L95,100 Q84,105 78,93 L42,93 Q36,105 25,100Z', c, 2.8)
  const cowlRound = 'M38,40 Q37,16 60,15 Q83,16 82,40 Q88,55 84,68 L79,80 Q60,90 41,80 L36,68 Q32,55 38,40Z'
  const pal = (o: Record<string, string>) => Object.entries(o)

  // ── BASE SET ──
  {
    const c = { hair: '#1f2433', skin: '#f0c49b', skinSh: '#d39a6c', suit: '#2a62c4', cape: '#c62a2a' }
    add('superman', { name: 'Superman', set: 'base', skin: c.skin, neck: c.skin, suit: c.suit, cape: c.cape, glove: c.skin, sleeve: c.suit, hi: '#fff3e2',
      pal: pal({ hair: c.hair, skin: c.skin, suit: c.suit, cape: c.cape, glove: c.skin }),
      base: face(c.skin, c.skinSh),
      over: sh('M36,48 Q32,20 60,18 Q88,20 84,48 Q82,36 74,32 Q66,34 58,31 Q50,35 42,33 Q38,38 36,48Z', c.hair) + ln('M57,32 q-6,5 -1,10', INK, 2.6) + ln('M44,26 Q52,22 62,22', '#4a5470', 2.4),
      chest: sh('M47,100 L73,100 L77,105 L60,121 L43,105Z', YEL, 2.2) + `<text x="60" y="114" text-anchor="middle" font-family="Bangers" font-size="14" fill="#c62a2a" stroke="${INK}" stroke-width=".8">S</text>` })
  }
  {
    const c = { hair: '#1b1620', skin: '#e2a77c', skinSh: '#b97a50', suit: '#c22a2e', glove: '#e2a77c', bracer: '#c9cdd4' }
    const ww: Omit<EmoteKit, 'name'> = { set: 'base', skin: c.skin, neck: c.skin, suit: c.suit, cape: c.skin, glove: c.glove, sleeve: c.bracer, hi: '#fbe1cc', lash: true, lip: '#8e1f24',
      pal: pal({ hair: c.hair, skin: c.skin, suit: c.suit, tiara: YEL, bracer: c.bracer }),
      back: longHair(c.hair), base: face(c.skin, c.skinSh),
      over: sh('M37,48 Q34,22 60,21 Q86,22 83,48 Q78,34 64,32 Q52,32 44,38 Q39,42 37,48Z', c.hair),
      top: sh('M39,39 Q60,27 81,39 L80,44 Q60,33 40,44Z', YEL, 2) + `<polygon points="${star(5, 5.2, 2.3, 60, 33.5)}" fill="#d02d27" ${S} stroke-width="1.5"/>`,
      body: sh('M4,121 Q8,96 34,88 L60,95 L86,88 Q112,96 116,121Z', c.skin, 3) + sh('M26,121 Q28,104 38,100 Q50,104 60,100 Q70,104 82,100 Q92,104 94,121Z', c.suit) + sh('M42,103 L49,110 L54,104 L60,111 L66,104 L71,110 L78,103 L73,114 L60,118 L47,114Z', YEL, 2) }
    add('wonderWoman', { name: 'Wonder Woman', ...ww })
    add('wonderWomanJld', { name: 'Wonder Woman (JLD)', ...ww, set: 'jld' })
  }
  {
    const c = { cowl: '#d32f23', hi: '#f06a52', skin: '#f0c49b', skinSh: '#d39a6c', cape: '#a8221a' }
    add('flash', { name: 'The Flash', set: 'base', mask: true, cowl: c.cowl, skin: c.skin, suit: c.cowl, cape: c.cape, glove: c.cowl, hi: c.hi,
      pal: pal({ cowl: c.cowl, skin: c.skin, suit: c.cowl, shoulders: c.cape, bolt: YEL }),
      back: sh('M36,44 L22,35 L29,47 L17,46 L34,57Z M84,44 L98,35 L91,47 L103,46 L86,57Z', YEL, 2),
      base: sh(cowlRound, c.cowl, 3) + ln('M41,37 Q45,25 55,22', c.hi, 3) + lower(c.skin, c.skinSh),
      chest: `<circle cx="60" cy="108" r="9.5" fill="#fff" ${S} stroke-width="2.2"/>` + sh('M64,99 L54.5,108.5 L60,109 L55.5,117.5 L66,106.5 L60.5,106Z', YEL, 1.4) })
  }
  {
    const c = { hair: '#6b4226', skin: '#f0c49b', skinSh: '#d39a6c', suit: '#2f9a3a', cape: '#1d2b20', hi: '#7fdc6f' }
    add('greenLantern', { name: 'Green Lantern', set: 'base', mask: true, skin: c.skin, neck: c.skin, suit: c.suit, cape: c.cape, glove: c.suit, hi: c.hi,
      pal: pal({ hair: c.hair, skin: c.skin, suit: c.suit, shoulders: c.cape, glove: c.suit }),
      base: face(c.skin, c.skinSh),
      over: sh('M36,48 Q33,19 60,18 Q87,19 84,48 Q80,33 70,30 Q60,35 50,30 Q41,34 36,48Z', c.hair) + ln('M46,24 Q54,20 64,21', '#8f5e38', 2.4)
        + sh('M38,45 Q49,39 60,45 Q71,39 82,45 L80,56 Q70,58 60,52 Q50,58 40,56Z', c.suit, 2.2),
      chest: `<circle cx="60" cy="108" r="10" fill="#fff" ${S} stroke-width="2.2"/><circle cx="60" cy="108" r="4.6" fill="none" stroke="${c.suit}" stroke-width="2.8"/>` + ln('M53,102.5 L67,102.5 M53,113.5 L67,113.5', c.suit, 2.8) })
  }
  {
    const c = { hair: '#c98e2a', hairHi: '#ecc066', skin: '#e8b58c', skinSh: '#c08560', suit: '#e8892c', cape: '#2f8a4f' }
    add('aquaman', { name: 'Aquaman', set: 'base', skin: c.skin, neck: c.skin, suit: c.suit, cape: c.cape, glove: c.cape, hi: '#6fc48e', brow: '#7a4f12',
      pal: pal({ hair: c.hair, skin: c.skin, suit: c.suit, sleeves: c.cape, glove: c.cape }),
      back: sh('M32,50 Q28,15 60,14 Q92,15 88,50 L93,90 Q81,95 76,86 L44,86 Q39,95 27,90Z', c.hair, 2.8),
      base: face(c.skin, c.skinSh),
      over: sh('M36,48 Q34,19 60,18 Q86,19 84,48 Q80,31 66,29 Q56,33 48,29 Q40,35 36,48Z', c.hair) + ln('M44,25 Q54,20 66,22', c.hairHi, 2.4)
        + sh('M38,60 Q37,90 60,93 Q83,90 82,60 Q80,72 74,73 Q66,68 60,70 Q54,68 46,73 Q40,72 38,60Z', c.hair),
      chest: ln('M30,106 q5,5 10,0 q5,5 10,0 q5,5 10,0 q5,5 10,0 q5,5 10,0 q5,5 10,0 M36,115 q5,5 10,0 q5,5 10,0 q5,5 10,0 q5,5 10,0 q5,5 10,0', '#a85a14', 2) })
  }
  {
    const c = { skin: '#7a4a2e', skinSh: '#5a321e', metal: '#b8c2cc', hi: '#e6edf2', suit: '#9aa6b2', cape: '#5b6874' }
    add('cyborg', { name: 'Cyborg', set: 'base', skin: c.skin, neck: c.metal, suit: c.suit, cape: c.cape, glove: c.suit, hi: c.hi,
      pal: pal({ skin: c.skin, metal: c.metal, suit: c.suit, plates: c.cape, eye: '#d02d27' }),
      base: face(c.skin, c.skinSh, false) + sh('M81,50 Q89,48 89,56 Q88,64 81,63Z', c.metal),
      over: sh('M37,46 Q35,21 60,19 Q85,21 84,46 L83,64 Q80,82 66,87 L65,72 Q73,64 71,58 L62,40 Q50,35 37,46Z', c.metal) + ln('M44,28 L56,29 M72,24 L74,36 M79,68 L71,72', INK, 1.6) + ln('M50,24 Q60,21 70,23', c.hi, 2.4)
        + `<circle cx="70" cy="50" r="9" fill="#d02d27" ${S} stroke-width="2"/>`,
      chest: `<circle cx="60" cy="106" r="7.5" fill="#d02d27" ${S} stroke-width="2.2"/><circle cx="60" cy="106" r="3" fill="#ff9d8f"/>` + ln('M36,100 L46,112 M84,100 L74,112 M60,114 L60,121', INK, 1.8) })
  }

  // ── JUSTICE LEAGUE DARK ──
  {
    const c = { hair: '#d9b24a', hairSh: '#a8842a', skin: '#f0c49b', skinSh: '#d39a6c', shirt: '#f3efe6', coat: '#c9a46a', tie: '#c4262a' }
    add('constantine', { name: 'John Constantine', set: 'jld', skin: c.skin, neck: c.skin, glove: c.skin, sleeve: c.coat, hi: '#fff3e2', brow: '#8a6420',
      pal: pal({ hair: c.hair, skin: c.skin, shirt: c.shirt, coat: c.coat, tie: c.tie }),
      base: face(c.skin, c.skinSh),
      over: sh('M36,48 Q32,24 41,18 L46,24 L49,13 L56,21 L62,11 L66,21 L74,14 L75,23 L84,21 Q88,34 84,48 Q80,34 70,32 Q60,37 50,32 Q40,36 36,48Z', c.hair) + ln('M48,22 L50,30 M62,18 L61,28 M72,22 L70,29', c.hairSh, 1.8)
        + `<g fill="${c.skinSh}" opacity=".55"><circle cx="48" cy="80" r=".9"/><circle cx="53" cy="83" r=".9"/><circle cx="67" cy="83" r=".9"/><circle cx="72" cy="80" r=".9"/><circle cx="60" cy="85" r=".9"/></g>`,
      body: torso(c.coat, c.shirt) + sh('M56,96 L64,96 L65,101 L60,103 L55,101Z', c.tie, 2) + sh('M56,103 L64,103 L67,121 L53,121Z', c.tie, 2) + ln('M44,91 L52,108 L46,121 M76,91 L68,108 L74,121', INK, 2.4) })
  }
  {
    const c = { hair: '#1b1620', skin: '#f2c8a6', skinSh: '#d39a6c', shirt: '#f6f2ea', coat: '#1e1b26', band: '#c4262a' }
    add('zatanna', { name: 'Zatanna', set: 'jld', skin: c.skin, neck: c.skin, glove: c.shirt, sleeve: c.coat, hi: '#ffffff', lash: true, lip: '#b0264f',
      pal: pal({ hair: c.hair, skin: c.skin, shirt: c.shirt, tailcoat: c.coat, glove: c.shirt }),
      back: longHair(c.hair), base: face(c.skin, c.skinSh),
      over: sh('M37,48 Q34,24 60,23 Q86,24 83,48 Q80,36 70,33 Q58,40 44,36 Q39,40 37,48Z', c.hair),
      top: `<g transform="rotate(-8 60 22)">` + sh('M32,26 Q60,20 88,26 Q86,32 60,30 Q34,32 32,26Z', c.coat) + sh('M42,26 L44,1 Q60,-2 76,1 L78,26 Q60,29 42,26Z', c.coat) + sh('M43,20 Q60,23 77,20 L77.4,14.5 Q60,17.5 43.4,14.5Z', c.band, 1.8) + ln('M47,5 L46,12', '#4a4658', 2.2) + `</g>`,
      body: torso(c.coat, c.shirt) + sh('M51,93 L60,98 L69,93 L69,103 L60,98 L51,103Z', INK, 1.6) + ln('M44,91 L54,112 L50,121 M76,91 L66,112 L70,121', INK, 2.4) })
  }
  {
    const c = { skin: '#6a9a3e', skinSh: '#3f6a26', moss: '#3f6a26', root: '#25401a', suit: '#557f30', cape: '#2f5a20' }
    add('swamp', { name: 'Swamp Thing', set: 'jld', mask: true, eye: '#ff6a48', skin: c.skin, neck: c.moss, suit: c.suit, cape: c.cape, glove: c.skin, sleeve: c.suit, hi: '#a6d27a',
      pal: pal({ moss: c.moss, skin: c.skin, body: c.suit, shoulders: c.cape, eye: '#ff6a48' }),
      base: face(c.skin, c.skinSh, false),
      over: sh('M35,48 Q30,19 60,16 Q90,19 85,48 Q80,38 72,40 Q66,34 60,38 Q54,34 48,40 Q40,38 35,48Z', c.moss) + ln('M44,21 Q48,29 46,35 M60,17 L60,30 M76,21 Q72,29 74,35 M40,60 Q44,66 42,74 M80,60 Q76,66 78,74', c.root, 2)
        + `<path d="M30,30 Q24,24 26,16 Q34,20 34,28Z M90,30 Q96,24 94,16 Q86,20 86,28Z" fill="#7cbf4a" ${S} stroke-width="1.8"/>`,
      chest: ln('M40,100 Q50,106 52,121 M80,100 Q70,106 68,121 M60,97 L60,121 M60,108 Q54,110 50,116 M60,104 Q66,106 70,112', c.root, 2.2) + `<circle cx="46" cy="106" r="2.6" fill="#f28ab8" ${S} stroke-width="1.4"/><circle cx="75" cy="114" r="2.2" fill="#f4cd4b" ${S} stroke-width="1.4"/>` })
  }
  {
    type FateColors = { helm: string; hi: string; plate: string; plateSh: string; visor: string; suit: string; cape: string }
    const fate = (o: { eye: string; c: FateColors; halo?: string; over?: string; chest?: string }): Omit<EmoteKit, 'name'> => {
      const c = o.c
      return { set: 'jld', mask: true, eye: o.eye, cowl: c.helm, skin: c.plate, suit: c.suit, cape: c.cape, glove: c.helm, sleeve: c.suit, hi: c.hi, brow: '#5a4000',
        pal: pal({ helmet: c.helm, visor: c.visor, suit: c.suit, cape: c.cape, glove: c.helm }),
        back: (o.halo || '') + sh('M37,50 L24,58 L36,67Z M83,50 L96,58 L84,67Z', c.helm, 2.2),
        base: sh('M38,42 Q38,12 60,9 Q82,12 82,42 Q88,56 84,68 L79,80 Q60,90 41,80 L36,68 Q32,56 38,42Z', c.helm, 3) + ln('M60,9 L60,30', INK, 2) + ln('M42,36 Q44,20 56,14', c.hi, 3) + lower(c.plate, c.plateSh),
        over: sh('M40,44 Q60,38 80,44 L79,56 Q60,60 41,56Z', c.visor, 2.2) + (o.over || ''),
        chest: sh('M36,93 Q60,105 84,93 L86,100 Q60,113 34,100Z', c.helm, 2.2) + `<g fill="${c.hi}" ${S} stroke-width="1.8"><ellipse cx="60" cy="109" rx="3.6" ry="4.2"/><path d="M53,113 L67,113 L67,116 L62,116 L62,122 L58,122 L58,116 L53,116Z"/></g>` + (o.chest || '') }
    }
    add('fate', { name: 'Doctor Fate', ...fate({ eye: '#fff', c: { helm: '#d4a72c', hi: '#f4d572', plate: '#e6bd4a', plateSh: '#b0861c', visor: '#1f2a5a', suit: '#2b4fa8', cape: '#d4a72c' } }) })
    add('fateOrder', { name: 'Doctor Fate, Lord of Order', ...fate({ eye: '#c6f6ff',
      c: { helm: '#f2c230', hi: '#fff0a8', plate: '#f7d65c', plateSh: '#c99a12', visor: '#0f1c4a', suit: '#1f3d94', cape: '#f2c230' },
      halo: `<circle cx="60" cy="46" r="41" fill="none" stroke="${INK}" stroke-width="7"/><circle cx="60" cy="46" r="41" fill="none" stroke="#f7d65c" stroke-width="3.6"/>` + [0, 90, 180, 270].map(a => `<polygon points="${star(4, 6, 2, 60 + 41 * Math.cos(a * Math.PI / 180), 46 + 41 * Math.sin(a * Math.PI / 180))}" fill="#c6f6ff" ${S} stroke-width="1.6"/>`).join(''),
      over: ln('M42,50 L33,47 M78,50 L87,47', '#c6f6ff', 2.6),
      chest: `<circle cx="60" cy="109" r="1.8" fill="#c6f6ff"/>` }) })
  }
  {
    const c = { hair: '#1b1620', skin: '#ece6db', skinSh: '#b3a898', socket: '#4a3a44', suit: '#c4262a', cape: '#8a1a1a' }
    add('deadman', { name: 'Deadman', set: 'jld', mask: true, skin: c.skin, neck: c.skin, suit: c.suit, cape: c.cape, glove: c.suit, hi: '#ef6a5e',
      pal: pal({ hair: c.hair, skin: c.skin, sockets: c.socket, 'suit · collar': c.suit, shoulders: c.cape }),
      back: sh('M28,98 L34,68 L47,86 L60,94 L73,86 L86,68 L92,98Z', c.suit, 2.6),
      base: face(c.skin, c.skinSh),
      over: sh('M36,46 Q34,17 60,16 Q86,17 84,46 Q80,31 70,29 L60,37 L50,29 Q40,31 36,46Z', c.hair) + `<path d="M42,44 Q50,40 57,46 L56,56 Q49,58 43,55Z M78,44 Q70,40 63,46 L64,56 Q71,58 77,55Z" fill="${c.socket}"/>` + ln('M44,64 Q47,70 46,76 M76,64 Q73,70 74,76', c.skinSh, 1.8),
      chest: `<text x="60" y="114" text-anchor="middle" font-family="Bangers" font-size="15" letter-spacing=".5" fill="${YEL}" stroke="${INK}" stroke-width="3" paint-order="stroke">DM</text>` })
  }
  {
    const c = { fur: '#6b4226', furHi: '#8f5e38', face: '#d9a878', faceSh: '#b07c50', hat: '#b08a52', plaid: '#7a5a2a', coat: '#8a6a3a', suit: '#2f6a8a' }
    add('chimp', { name: 'Detective Chimp', set: 'jld', skin: c.face, neck: c.fur, suit: c.suit, cape: c.coat, glove: '#c99868', sleeve: c.coat, hi: '#ecc79e', brow: '#3a2414',
      pal: pal({ fur: c.fur, face: c.face, hat: c.hat, coat: c.coat, sweater: c.suit }),
      back: `<circle cx="31" cy="55" r="10" fill="${c.fur}" ${S}/><circle cx="31" cy="55" r="5" fill="${c.face}"/><circle cx="89" cy="55" r="10" fill="${c.fur}" ${S}/><circle cx="89" cy="55" r="5" fill="${c.face}"/>`,
      base: sh('M34,52 Q32,22 60,20 Q88,22 86,52 Q88,74 76,84 Q60,92 44,84 Q32,74 34,52Z', c.fur, 3)
        + sh('M40,52 Q40,37 50,39 Q60,44 70,39 Q80,37 80,52 Q85,64 78,77 Q70,89 60,89 Q50,89 42,77 Q35,64 40,52Z', c.face, 2.2)
        + ln('M48,67 Q60,62 72,67', c.faceSh, 2) + `<circle cx="57" cy="64.5" r="1.4" fill="${INK}"/><circle cx="63" cy="64.5" r="1.4" fill="${INK}"/>`,
      top: sh('M33,33 Q35,9 60,8 Q85,9 87,33 Q60,27 33,33Z', c.hat) + ln('M43,16 L46,31 M60,9 L60,29 M77,16 L74,31 M36,23 Q60,16 84,23', c.plaid, 1.6) + `<circle cx="60" cy="8" r="3" fill="${c.hat}" ${S} stroke-width="1.8"/>`,
      chest: sh('M51,94 L60,98 L69,94 L69,103 L60,98 L51,103Z', '#c4262a', 1.8) + ln('M44,91 L54,112 L50,121 M76,91 L66,112 L70,121', INK, 2.2) })
  }
  {
    const c = { hair: '#16121c', skin: '#f3d2bb', skinSh: '#d1a587', suit: '#6a3fb0', cape: '#3a2266', lip: '#7a2a8a', gem: '#8fd3d0' }
    add('xanadu', { name: 'Madame Xanadu', set: 'jld', skin: c.skin, neck: c.skin, suit: c.suit, cape: c.cape, glove: c.skin, sleeve: c.suit, cuff: YEL, hi: '#fff1e6', lash: true, lip: c.lip,
      pal: pal({ hair: c.hair, skin: c.skin, dress: c.suit, shawl: c.cape, circlet: YEL }),
      back: sh('M28,54 Q22,15 60,14 Q98,15 92,54 Q100,80 96,104 Q86,108 80,94 L40,94 Q34,108 24,104 Q20,80 28,54Z', c.hair, 2.8),
      base: face(c.skin, c.skinSh, false),
      over: sh('M37,50 Q34,20 60,19 Q86,20 83,50 Q80,34 62,30 L60,36 L58,30 Q40,34 37,50Z', c.hair),
      top: ln('M38,36 Q60,27 82,36', INK, 6.5) + ln('M38,36 Q60,27 82,36', YEL, 3.4) + `<circle cx="60" cy="31" r="3.6" fill="${c.gem}" ${S} stroke-width="1.8"/><circle cx="37" cy="66" r="2.6" fill="${YEL}" ${S} stroke-width="1.4"/><circle cx="83" cy="66" r="2.6" fill="${YEL}" ${S} stroke-width="1.4"/>`,
      chest: ln('M48,96 Q60,104 72,96', YEL, 2.4) + `<circle cx="60" cy="108" r="5.4" fill="${YEL}" ${S} stroke-width="1.8"/><circle cx="60" cy="108" r="2.2" fill="${c.lip}"/>` })
  }
  {
    const c = { fur: '#5a3a2a', hi: '#7a5440', muzzle: '#a07a5a', muzzleSh: '#7a5a40', inner: '#b06a6a', wing: '#2e2026', suit: '#4a3a30' }
    add('manbat', { name: 'Man-Bat', set: 'jld', mask: true, eye: '#fff', cowl: c.fur, skin: c.muzzle, suit: c.suit, cape: c.wing, glove: c.fur, hi: c.hi,
      pal: pal({ fur: c.fur, muzzle: c.muzzle, ears: c.inner, wings: c.wing, body: c.suit }),
      back: sh('M38,46 L20,0 L54,30Z M82,46 L100,0 L66,30Z', c.fur, 2.8) + `<path d="M38,38 L26,10 L48,30Z M82,38 L94,10 L72,30Z" fill="${c.inner}"/>`,
      base: sh('M37,40 Q38,23 60,21 Q82,23 83,40 Q88,55 84,68 L79,80 Q60,90 41,80 L36,68 Q32,55 37,40Z', c.fur, 3) + ln('M42,36 Q46,28 54,26', c.hi, 3) + lower(c.muzzle, c.muzzleSh)
        + `<path d="M54,62 Q60,57 66,62 Q63,66 60,65 Q57,66 54,62Z" fill="#3a2418" ${S} stroke-width="1.8"/>`,
      top: `<path d="M53,71 L55.5,77 L58,71Z M62,71 L64.5,77 L67,71Z" fill="#fff" ${S} stroke-width="1.4"/>`,
      chest: ln('M14,121 Q20,104 34,92 M106,121 Q100,104 86,92 M30,121 Q32,110 38,100 M90,121 Q88,110 82,100', INK, 2) + ln('M44,104 Q52,108 56,104 M64,104 Q68,108 76,104', '#6a5040', 2) })
  }
  {
    const c = { rag: '#8a6a44', hi: '#b08a5a', wrap: '#a58258', wrapSh: '#6a4e30', shadow: '#2a2018', cape: '#5a4630', suit: '#7a5a36' }
    const patch = (d: string, f: string) => sh(d, f, 1.6)
    add('ragman', { name: 'Ragman', set: 'jld', mask: true, eye: '#fff', cowl: c.rag, skin: c.wrap, suit: c.suit, cape: c.cape, glove: c.wrap, sleeve: c.rag, hi: c.hi,
      pal: pal({ hood: c.rag, wraps: c.wrap, cape: c.cape, body: c.suit, patch: '#6a7a5a' }),
      base: sh('M36,44 Q32,13 60,9 Q88,13 84,44 Q90,58 84,70 L79,80 Q60,90 41,80 L36,70 Q30,58 36,44Z', c.rag, 3)
        + patch('M43,19 L53,17 L54,27 L44,29Z', '#6a7a5a') + patch('M66,15 L76,19 L74,29 L65,26Z', '#9a4a3a')
        + `<path d="M40,36 L46,34 M74,34 L80,36 M38,64 L42,61 M82,64 L78,61 M48,18 L49,28 M70,17 L69,27" stroke="${INK}" stroke-width="1.4" stroke-dasharray="2 2" fill="none"/>`
        + lower(c.wrap, c.wrapSh) + ln('M42,68 Q60,74 78,68 M44,76 Q60,81 76,76', c.wrapSh, 1.6),
      over: sh('M40,42 Q60,36 80,42 L80,56 Q60,60 40,56Z', c.shadow, 2),
      chest: patch('M34,100 L46,98 L48,110 L36,112Z', '#6a7a5a') + patch('M70,104 L84,102 L86,114 L72,116Z', '#9a4a3a') + patch('M52,108 L64,106 L66,121 L54,121Z', '#c9b07a')
        + `<path d="M6,121 L10,112 L14,121 L18,112 M102,112 L106,121 L110,112 L114,121" fill="none" stroke="${INK}" stroke-width="2"/>` })
  }
  return K
}
