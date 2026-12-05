// The drawings, as data. Every shape is in a 100 x 100 box (marks: 24 x 24).
// Only these cards and heroes have art; others fall back to their type (see CardArt).
import type { CardArtData, CardType, HeroId } from './types';

export const cardArt: Partial<Record<string, CardArtData>> = {
  punch: {
    rays: [
      "#cec2af",
      "#bbaf9c"
    ],
    layers: [
      {
        d: "M50.0 6.0L56.7 24.9L72.0 11.9L68.4 31.6L88.1 28.0L75.1 43.3L94.0 50.0L75.1 56.7L88.1 72.0L68.4 68.4L72.0 88.1L56.7 75.1L50.0 94.0L43.3 75.1L28.0 88.1L31.6 68.4L11.9 72.0L24.9 56.7L6.0 50.0L24.9 43.3L11.9 28.0L31.6 31.6L28.0 11.9L43.3 24.9Z",
        fill: "#f4cd4b",
        stroke: "#2b2119",
        strokeWidth: 3.5
      },
      {
        d: "M2 22L22 34M0 50H18M4 80L24 66",
        fill: "none",
        stroke: "#2b2119",
        strokeWidth: 5
      },
      {
        d: "M50 40A10 10 0 1 1 49.99 40Z",
        fill: "#faf5e6",
        stroke: "#2b2119",
        strokeWidth: 3
      }
    ],
    sfx: "POW!"
  },
  vulnerability: {
    rays: [
      "#cec2af",
      "#bbaf9c"
    ],
    layers: [
      {
        d: "M20 62A14 14 0 0 1 28 36A19 19 0 0 1 64 30A15 15 0 0 1 82 62Z",
        fill: "#faf5e6",
        stroke: "#2b2119",
        strokeWidth: 3.5
      },
      {
        d: "M32 72L27 86M50 72L45 86M68 72L63 86",
        fill: "none",
        stroke: "#1f6a96",
        strokeWidth: 5
      }
    ],
    sfx: "SIGH"
  },
  wlVp: {
    rays: [
      "#f3ecd6",
      "#ddd2b0"
    ],
    layers: [
      {
        d: "M30 50L18 94L36 84L50 96L50 60Z",
        fill: "#e6443a",
        stroke: "#2b2119",
        strokeWidth: 3.5
      },
      {
        d: "M70 50L82 94L64 84L50 96L50 60Z",
        fill: "#cc2823",
        stroke: "#2b2119",
        strokeWidth: 3.5
      },
      {
        d: "M50 8A32 32 0 1 1 49.99 8Z",
        fill: "#f4cd4b",
        stroke: "#2b2119",
        strokeWidth: 3.5
      },
      {
        d: "M50 18A22 22 0 1 1 49.99 18Z",
        fill: "#faf5e6",
        stroke: "#2b2119",
        strokeWidth: 2.5
      },
      {
        d: "M50.0 24.0L54.4 34.9L66.2 35.7L57.1 43.3L60.0 54.8L50.0 48.5L40.0 54.8L42.9 43.3L33.8 35.7L45.6 34.9Z",
        fill: "#f4cd4b",
        stroke: "#2b2119",
        strokeWidth: 3
      },
      {
        d: "M31 70Q50 78 69 70",
        fill: "none",
        stroke: "#2b2119",
        strokeWidth: 2.5
      }
    ],
    sfx: "+1 VP"
  },
  // ── Saltroad's stand-ins (docs/games/dc-saltroad.md "The look"): sand and bone, indigo night, gold leaf, lapis ──
  // The Mirage: a city of domes and towers over the dunes, wavering in the heat (its lower half a broken reflection)
  srMirage: {
    rays: ["#efe0bd", "#e2cd9f"],
    layers: [
      {
        d: "M14 56V42h8v-6l4-5 4 5v6h6V30l6-9 6 9v12h6v-8a8 8 0 0 1 16 0v8h6v-6l4-5 4 5v20Z",
        fill: "#b9a6e0",
        stroke: "#1e2140",
        strokeWidth: 3
      },
      {
        d: "M14 64h20M40 64h28M74 64h12M20 71h16M44 71h20M70 71h10M28 78h12M48 78h14",
        fill: "none",
        stroke: "#9a82c9",
        strokeWidth: 3.5
      },
      {
        d: "M2 92C18 80 34 80 50 88S82 96 98 84V100H2Z",
        fill: "#d9b77a",
        stroke: "#1e2140",
        strokeWidth: 3
      }
    ],
    sfx: "SHIMMER"
  },
  // Thirst: a cracked, empty waterskin under a hard sun
  srThirst: {
    rays: ["#e8d3a6", "#d6b97f"],
    layers: [
      {
        d: "M50 6A11 11 0 1 1 49.99 6Z",
        fill: "#d9a63a",
        stroke: "#1e2140",
        strokeWidth: 3
      },
      {
        d: "M38 34h24l-2 8c10 6 16 16 16 28 0 14-11 24-26 24S24 84 24 70c0-12 6-22 16-28Z",
        fill: "#b58554",
        stroke: "#1e2140",
        strokeWidth: 3.5
      },
      {
        d: "M44 52l6 10-5 8 7 10M62 60l-5 8 4 7",
        fill: "none",
        stroke: "#1e2140",
        strokeWidth: 3
      }
    ],
    sfx: "PARCHED"
  },
  // An Inscription: a stone tablet with a sun-disc carved in gold over three lines of script (Omens made into Legend)
  srInscription: {
    rays: ["#2f3768", "#1e2140"],
    layers: [
      {
        d: "M24 14Q50 2 76 14V92H24Z",
        fill: "#e8d9b8",
        stroke: "#1e2140",
        strokeWidth: 3.5
      },
      {
        d: "M50 22A11 11 0 1 1 49.99 22Z",
        fill: "#d9a63a",
        stroke: "#1e2140",
        strokeWidth: 3
      },
      {
        d: "M34 56h32M34 66h26M34 76h30M50 16v-3M37 23l-2-2M63 23l2-2",
        fill: "none",
        stroke: "#2f4f9e",
        strokeWidth: 3.5
      }
    ],
    sfx: "INSCRIBED"
  },
  kick: {
    rays: [
      "#e6443a",
      "#cc2823"
    ],
    layers: [
      {
        d: "M8 84Q26 44 58 46",
        fill: "none",
        stroke: "#2b2119",
        strokeWidth: 6
      },
      {
        d: "M62.0 14.0L69.6 33.5L90.5 34.7L74.4 48.0L79.6 68.3L62.0 57.0L44.4 68.3L49.6 48.0L33.5 34.7L54.4 33.5Z",
        fill: "#f4cd4b",
        stroke: "#2b2119",
        strokeWidth: 3.5
      },
      {
        d: "M14 66L6 58M22 56L16 46",
        fill: "none",
        stroke: "#2b2119",
        strokeWidth: 4
      }
    ],
    sfx: "WHAM!"
  },
  superStrength: {
    rays: [
      "#e6443a",
      "#cc2823"
    ],
    layers: [
      {
        d: "M6 74L44 64Q56 61 60 49L78 10",
        fill: "none",
        stroke: "#2b2119",
        strokeWidth: 20
      },
      {
        d: "M6 74L44 64Q56 61 60 49L78 10",
        fill: "none",
        stroke: "#9dadbe",
        strokeWidth: 12
      },
      {
        d: "M18 68A3 3 0 1 1 17.99 68ZM32 64A3 3 0 1 1 31.99 64ZM68 27A3 3 0 1 1 67.99 27Z",
        fill: "#2b2119"
      }
    ],
    sfx: "KRANNG!"
  },
  kidFlash: {
    rays: [
      "#2580c1",
      "#036eae"
    ],
    layers: [
      {
        d: "M4 28H58M10 44H66M2 60H62M14 76H54",
        fill: "none",
        stroke: "#faf5e6",
        strokeWidth: 5
      },
      {
        d: "M70 30Q96 30 96 52Q96 74 70 74Q80 52 70 30Z",
        fill: "#f4cd4b",
        stroke: "#2b2119",
        strokeWidth: 3.5
      },
      {
        d: "M30 20H48M24 86H44",
        fill: "none",
        stroke: "#faf5e6",
        strokeWidth: 4
      }
    ],
    sfx: "WHOOSH"
  },
  robin: {
    rays: [
      "#2580c1",
      "#036eae"
    ],
    layers: [
      {
        d: "M14 92L70 28",
        fill: "none",
        stroke: "#faf5e6",
        strokeWidth: 4
      },
      {
        d: "M70 28L84 10M70 28L92 30M70 28L62 8",
        fill: "none",
        stroke: "#2b2119",
        strokeWidth: 7
      },
      {
        d: "M0 92H44V100H0Z",
        fill: "#2b2119"
      }
    ],
    sfx: "HUP!"
  },
  xRayVision: {
    rays: [
      "#e6443a",
      "#cc2823"
    ],
    layers: [
      {
        d: "M4 52Q50 12 96 52Q50 92 4 52Z",
        fill: "#faf5e6",
        stroke: "#2b2119",
        strokeWidth: 3.5
      },
      {
        d: "M50 37A15 15 0 1 1 49.99 37Z",
        fill: "#2b2119"
      },
      {
        d: "M50 4V18M18 14L27 27M82 14L73 27",
        fill: "none",
        stroke: "#f4cd4b",
        strokeWidth: 5
      }
    ],
    sfx: "ZZAP"
  },
  riddler: {
    rays: [
      "#8c3287",
      "#791f75"
    ],
    layers: [
      {
        d: "M50 50H58V42H42V58H66V34H34V66H74V26H26V74H82V18H18V82",
        fill: "none",
        stroke: "#2b2119",
        strokeWidth: 9
      },
      {
        d: "M50 50H58V42H42V58H66V34H34V66H74V26H26V74H82V18H18V82",
        fill: "none",
        stroke: "#faf5e6",
        strokeWidth: 4.5
      },
      {
        d: "M50 46A4 4 0 1 1 49.99 46Z",
        fill: "#f4cd4b",
        stroke: "#2b2119",
        strokeWidth: 2
      }
    ],
    sfx: "WHICH WAY?"
  },
  utilityBelt: {
    rays: [
      "#e0af3b",
      "#d09a21"
    ],
    layers: [
      {
        d: "M0 44H100V60H0Z",
        fill: "#513721",
        stroke: "#2b2119",
        strokeWidth: 3
      },
      {
        d: "M8 38H24V68H8Z M30 38H42V68H30Z M58 38H70V68H58Z M76 38H92V68H76Z",
        fill: "#906847",
        stroke: "#2b2119",
        strokeWidth: 3
      },
      {
        d: "M44 34H56V70H44Z",
        fill: "#faf5e6",
        stroke: "#2b2119",
        strokeWidth: 3.5
      }
    ],
    sfx: "KLIK",
    sfxColor: "#faf5e6"
  },
  bane: {
    rays: [
      "#8c3287",
      "#791f75"
    ],
    layers: [
      {
        d: "M6 20H94V80H6Z",
        fill: "#b07661",
        stroke: "#2b2119",
        strokeWidth: 3
      },
      {
        d: "M6 40H94M6 60H94M30 20V40M62 20V40M46 40V60M78 40V60M20 60V80M56 60V80",
        fill: "none",
        stroke: "#2b2119",
        strokeWidth: 2.5
      },
      {
        d: "M52 6L42 34L58 46L40 70L54 96",
        fill: "none",
        stroke: "#faf5e6",
        strokeWidth: 6
      }
    ],
    sfx: "KRAK!"
  },
  bulletproof: {
    rays: [
      "#e6443a",
      "#cc2823"
    ],
    layers: [
      {
        d: "M50 16A34 34 0 1 1 49.99 16Z",
        fill: "#9dadbe",
        stroke: "#2b2119",
        strokeWidth: 4
      },
      {
        d: "M50.0 36.0L52.3 44.5L59.9 40.1L55.5 47.7L64.0 50.0L55.5 52.3L59.9 59.9L52.3 55.5L50.0 64.0L47.7 55.5L40.1 59.9L44.5 52.3L36.0 50.0L44.5 47.7L40.1 40.1L47.7 44.5Z",
        fill: "#2b2119"
      },
      {
        d: "M8 20L24 32M6 78L24 66M92 14L76 30",
        fill: "none",
        stroke: "#faf5e6",
        strokeWidth: 5
      }
    ],
    sfx: "PING!"
  },
  lassoOfTruth: {
    rays: [
      "#e0af3b",
      "#d09a21"
    ],
    layers: [
      {
        d: "M18 40A32 18 0 1 0 82 40A32 18 0 1 0 18 40Z",
        fill: "none",
        stroke: "#ffeea0",
        strokeWidth: 7
      },
      {
        d: "M28 52Q16 78 38 94",
        fill: "none",
        stroke: "#ffeea0",
        strokeWidth: 6
      }
    ],
    sfx: "SNAP",
    sfxColor: "#faf5e6"
  },
  heatVision: {
    rays: [
      "#e6443a",
      "#cc2823"
    ],
    layers: [
      {
        d: "M0 34L70 50M0 62L70 54",
        fill: "none",
        stroke: "#ff6728",
        strokeWidth: 7
      },
      {
        d: "M74.0 26.0L77.7 40.6L89.3 31.0L83.7 44.9L98.7 44.0L86.0 52.0L98.7 60.0L83.7 59.1L89.3 73.0L77.7 63.4L74.0 78.0L70.3 63.4L58.7 73.0L64.3 59.1L49.3 60.0L62.0 52.0L49.3 44.0L64.3 44.9L58.7 31.0L70.3 40.6Z",
        fill: "#f4cd4b",
        stroke: "#2b2119",
        strokeWidth: 3
      }
    ],
    sfx: "FZZT"
  },
  watchtower: {
    rays: [
      "#30376c",
      "#242a5d"
    ],
    layers: [
      {
        d: "M40 94L44 34H56L60 94Z M34 34H66V24H34Z",
        fill: "#faf5e6",
        stroke: "#2b2119",
        strokeWidth: 3
      },
      {
        d: "M50 24L18 4H82Z",
        fill: "#f7dd7d",
        stroke: "#2b2119",
        strokeWidth: 2
      },
      {
        d: "M80 68A6 6 0 1 1 79.99 68Z",
        fill: "#f4cd4b",
        stroke: "#2b2119",
        strokeWidth: 2
      }
    ]
  },
  darkseid: {
    rays: [
      "#431d41",
      "#331331"
    ],
    layers: [
      {
        d: "M50 16A38 38 0 1 1 49.99 16Z",
        fill: "#3e2f23",
        stroke: "#2b2119",
        strokeWidth: 4
      },
      {
        d: "M22 40L40 50L34 68M50 18L56 40L74 46M58 62L66 86",
        fill: "none",
        stroke: "#ff8c1e",
        strokeWidth: 5
      }
    ],
    sfx: "BOOM"
  },
  rasAlGhul: {
    rays: [
      "#711d6d",
      "#5c0e59"
    ],
    layers: [
      {
        d: "M28 10H72V19L54 50L72 81V90H28V81L46 50L28 19Z",
        fill: "#faf5e6",
        stroke: "#2b2119",
        strokeWidth: 4
      },
      {
        d: "M37 81H63L50 64Z",
        fill: "#f4cd4b",
        stroke: "#2b2119",
        strokeWidth: 3
      },
      {
        d: "M40 22H60L50 38Z",
        fill: "#f4cd4b",
        stroke: "#2b2119",
        strokeWidth: 3
      }
    ],
    sfx: "TICK"
  },
  weakness: {
    rays: [
      "#cec2af",
      "#bbaf9c"
    ],
    layers: [
      {
        d: "M50 12L90 84H10Z",
        fill: "#faf5e6",
        stroke: "#2b2119",
        strokeWidth: 4
      },
      {
        d: "M50 36V60M50 70V72",
        fill: "none",
        stroke: "#2b2119",
        strokeWidth: 7
      }
    ],
    sfx: "UGH"
  }
};

export const heroArt: Partial<Record<HeroId, CardArtData>> = {
  cyborg: {
    rays: [
      "#6e8398",
      "#5d7186"
    ],
    layers: [
      {
        d: "M8 50H34M66 50H92M50 8V34M50 66V92M20 20L36 36M80 80L64 64",
        fill: "none",
        stroke: "#2b2119",
        strokeWidth: 7
      },
      {
        d: "M50 32A18 18 0 1 1 49.99 32Z",
        fill: "#d02d27",
        stroke: "#2b2119",
        strokeWidth: 6
      },
      {
        d: "M8 44A6 6 0 1 1 7.99 44ZM92 44A6 6 0 1 1 91.99 44ZM50 2A6 6 0 1 1 49.99 2ZM50 86A6 6 0 1 1 49.99 86Z",
        fill: "#f4cd4b",
        stroke: "#2b2119",
        strokeWidth: 3
      }
    ]
  },
  batman: {
    rays: [
      "#30376c",
      "#242a5d"
    ],
    layers: [
      {
        d: "M64 6A44 44 0 1 0 64 94A50 50 0 0 1 64 6Z",
        fill: "#f4cd4b",
        stroke: "#2b2119",
        strokeWidth: 6
      }
    ]
  },
  aquaman: {
    rays: [
      "#1d97a3",
      "#008590"
    ],
    layers: [
      {
        d: "M50 8A42 42 0 1 1 49.99 8Z",
        fill: "#f5886c",
        stroke: "#2b2119",
        strokeWidth: 6
      },
      {
        d: "M18 40Q29 30 40 40T62 40T84 40M18 60Q29 50 40 60T62 60T84 60",
        fill: "none",
        stroke: "#003643",
        strokeWidth: 9
      }
    ]
  },
  flash: {
    rays: [
      "#f4cd4b",
      "#e8b631"
    ],
    layers: [
      {
        d: "M6 30H70M16 50H90M6 70H62",
        fill: "none",
        stroke: "#2b2119",
        strokeWidth: 10
      }
    ]
  }
};

export const typeMarkPath: Record<CardType, string> = {
  hero: "M12 1.5L21 4.5V11C21 16.8 17.2 20.6 12 22.5C6.8 20.6 3 16.8 3 11V4.5Z",
  villain: "M12.00 0.60L13.66 5.82L17.70 2.13L16.53 7.47L21.87 6.30L18.18 10.34L23.40 12.00L18.18 13.66L21.87 17.70L16.53 16.53L17.70 21.87L13.66 18.18L12.00 23.40L10.34 18.18L6.30 21.87L7.47 16.53L2.13 17.70L5.82 13.66L0.60 12.00L5.82 10.34L2.13 6.30L7.47 7.47L6.30 2.13L10.34 5.82Z",
  superPower: "M12 1.5L22.5 12L12 22.5L1.5 12Z",
  equipment: "M12 1.5L21.1 6.75V17.25L12 22.5L2.9 17.25V6.75Z",
  location: "M12 2L22 10V22H2V10Z",
  starter: "M12 2.5A9.5 9.5 0 1 1 11.99 2.5Z",
  weakness: "M2 3.5H22L12 21.5Z",
  none: "M12 2.5A9.5 9.5 0 1 1 11.99 2.5ZM12 7A5 5 0 1 0 12.01 7Z"
};

/** 24-point Power burst, 24 x 24. Also the centre of the card back. */
export const burstPath = 'M12.00 0.60L13.66 5.82L17.70 2.13L16.53 7.47L21.87 6.30L18.18 10.34L23.40 12.00L18.18 13.66L21.87 17.70L16.53 16.53L17.70 21.87L13.66 18.18L12.00 23.40L10.34 18.18L6.30 21.87L7.47 16.53L2.13 17.70L5.82 13.66L0.60 12.00L5.82 10.34L2.13 6.30L7.47 7.47L6.30 2.13L10.34 5.82Z';
