import type { Point } from "@sinus/shape";
import { wave } from "@sinus/core";

/** Ondulation des tracés : chaque point se déplace d'au plus `amplitude` par axe. */
export interface Undulation {
  /** En part du corps. */
  readonly amplitude: number;
  /** En ondulations par corps. */
  readonly frequency: number;
  /** En radians. La faire avancer anime le texte en continu. */
  readonly phase: number;
}

/** Aspect du texte. Ne change jamais les caractères. */
export interface TextStyle {
  /** Inclinaison : 0,2 décale le haut d'une lettre d'un cinquième de sa hauteur. */
  readonly slant: number;
  /** Nombre d'harmoniques gardés dans chaque courbe ; Infinity garde la forme exacte. */
  readonly harmonics: number;
  /** Écart admis pour tailler les courbes en facettes, en part du corps ; 0 garde les courbes. */
  readonly facets: number;
  readonly undulation: Undulation | null;
  /** Espace ajouté entre les lettres, en part du corps. */
  readonly letterSpacing: number;
  /** Distance entre deux lignes, en part du corps. */
  readonly lineHeight: number;
}

const READING: TextStyle = { slant: 0, harmonics: Infinity, facets: 0, undulation: null, letterSpacing: 0.01, lineHeight: 1.55 };

export const STYLES = {
  /** Forme exacte de la police, un peu plus d'air. */
  reading: READING,
  /** Trait légèrement irrégulier. */
  natural: { ...READING, undulation: { amplitude: 0.008, frequency: 1.4, phase: 0 } },
  /** Courbes taillées en facettes, dont les sommets restent sur la lettre. */
  geometric: { ...READING, facets: 0.04 },
  /** Penché et ondulé. Le contraste entre pleins et déliés reste celui de la police. */
  calligraphic: { ...READING, slant: 0.2, letterSpacing: 0, undulation: { amplitude: 0.01, frequency: 0.8, phase: 0 } },
  /** Courbes réduites à un harmonique. */
  simplified: { ...READING, harmonics: 1 },
} as const satisfies Record<string, TextStyle>;

export type StyleName = keyof typeof STYLES;

/** Au-delà de cette pente, les lettres deviennent difficiles à reconnaître. */
export const MAX_SHEAR = 0.5;

export function checkStyle(style: TextStyle): void {
  const { slant, harmonics, facets, undulation: u, letterSpacing, lineHeight } = style;
  if (![slant, letterSpacing, lineHeight].every(Number.isFinite) || !(harmonics >= 0) || !(facets >= 0)) throw new RangeError("style invalide");
  if (u && !([u.amplitude, u.frequency, u.phase].every(Number.isFinite) && u.amplitude >= 0 && u.frequency >= 0)) {
    throw new RangeError("ondulation invalide");
  }
  // Pente maximale du déplacement. Sous 1, deux points distincts ne peuvent jamais se rejoindre : aucun trait ne se croise.
  if (u && 2 * Math.PI * u.amplitude * u.frequency > MAX_SHEAR) {
    throw new RangeError(`ondulation trop forte : 2π · amplitude · frequency doit rester sous ${MAX_SHEAR}`);
  }
}

/** Déplace un point, exprimé en corps. x ondule selon y, et y selon x. */
export function undulate([x, y]: Point, u: Undulation, variant = 0): Point {
  return [
    x + wave(y, u.frequency, u.amplitude, u.phase + variant),
    y + wave(x, u.frequency, u.amplitude, u.phase + variant + 1),
  ];
}
