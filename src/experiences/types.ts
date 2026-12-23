import type { ResolvedPhrase } from '../data/textPhrases.ts';
import type {
  AsciiCellGrid,
  ExperiencePaletteId,
  ExperienceSettings,
  GlowQuality,
  TextPortraitGrid,
} from '../types.ts';

export interface ExperiencePalette {
  bgTop: string;
  bgBottom: string;
  primary: string;
  secondary: string;
  accent: string;
  gold: string;
  glow: string;
  rgbPrimary: [number, number, number];
  rgbSecondary: [number, number, number];
  rgbAccent: [number, number, number];
}

export const EXPERIENCE_PALETTES: Record<ExperiencePaletteId, ExperiencePalette> = {
  signature: {
    bgTop: '#04060e',
    bgBottom: '#0b0e1e',
    primary: '#ff6ba6',
    secondary: '#7dd3fc',
    accent: '#fde68a',
    gold: '#fbbf24',
    glow: 'rgba(255,107,166,0.55)',
    rgbPrimary: [255, 107, 166],
    rgbSecondary: [125, 211, 252],
    rgbAccent: [253, 230, 138],
  },
  'rose-gold': {
    bgTop: '#0d0408',
    bgBottom: '#1c0b13',
    primary: '#fb7185',
    secondary: '#f5b787',
    accent: '#ffe4e6',
    gold: '#f59e0b',
    glow: 'rgba(251,113,133,0.55)',
    rgbPrimary: [251, 113, 133],
    rgbSecondary: [245, 183, 135],
    rgbAccent: [255, 228, 230],
  },
  'cyber-aurora': {
    bgTop: '#020711',
    bgBottom: '#071426',
    primary: '#22d3ee',
    secondary: '#a78bfa',
    accent: '#5eead4',
    gold: '#38bdf8',
    glow: 'rgba(34,211,238,0.55)',
    rgbPrimary: [34, 211, 238],
    rgbSecondary: [167, 139, 250],
    rgbAccent: [94, 234, 212],
  },
  'warm-candle': {
    bgTop: '#0a0502',
    bgBottom: '#1a0d06',
    primary: '#fb923c',
    secondary: '#fcd34d',
    accent: '#ffedd5',
    gold: '#f59e0b',
    glow: 'rgba(251,146,60,0.55)',
    rgbPrimary: [251, 146, 60],
    rgbSecondary: [252, 211, 77],
    rgbAccent: [255, 237, 213],
  },
  'emerald-mist': {
    bgTop: '#020b07',
    bgBottom: '#071a12',
    primary: '#34d399',
    secondary: '#a7f3d0',
    accent: '#fde68a',
    gold: '#10b981',
    glow: 'rgba(52,211,153,0.55)',
    rgbPrimary: [52, 211, 153],
    rgbSecondary: [167, 243, 208],
    rgbAccent: [253, 230, 138],
  },
};

export interface CreativeExperienceContext {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  /** Normalized progress [0..1] controlling full animation timeline. */
  t: number;
  /** Reference-scaled time (`t * 10.0`) so speed adapts proportionally to duration. */
  normTime: number;
  settings: ExperienceSettings;
  palette: ExperiencePalette;
  beatEnergy: number;
  glowIntensity: number;
  quality: GlowQuality;
  phrases: ResolvedPhrase[];
  fontFamily: string;
  /** Pure text portrait grid supplied ONLY to portrait-based experiences (no bitmaps!). */
  textPortraitGrid?: TextPortraitGrid | null;
  /** Pure ASCII cell grid supplied ONLY to ASCII-based experiences like krishna-divine-motion (no bitmaps!). */
  asciiGrid?: AsciiCellGrid | null;
  /** Optional interactive pointer reveal coordinate (live preview only). */
  hoverPoint?: { x: number; y: number; radius: number } | null;
  exitDissolve: boolean;
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(0.0001, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

export function easeOutQuad(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u;
}

export function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * clamp01(t)) - 1) / 2;
}

export function hash1(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function lerpRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  const k = clamp01(t);
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

export function rgbaStr(rgb: [number, number, number], a: number): string {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${clamp01(a).toFixed(3)})`;
}

export function qualityCount(base: number, quality: GlowQuality, particleScale: number): number {
  const qMul = quality === 'high' ? 1.0 : quality === 'fast' ? 0.68 : 0.45;
  return Math.max(24, Math.round(base * qMul * Math.max(0.4, Math.min(1.6, particleScale))));
}
