import { buildPhraseList, SUPPORTED_LANGUAGES } from '../data/textPhrases.ts';
import type { AsciiCellGrid, CreativeExperienceId, ExperienceSettings, GlowQuality, TextPortraitGrid } from '../types.ts';
import { renderHerGarden, renderLoveWordsFlower, renderParticleRoseBouquet } from './botanicals.ts';
import { renderIMissYouUniverse, renderLoveHeart3D, renderSorryTeddy } from './cosmicHearts.ts';
import { renderKrishnaBeats } from './krishnaBeats.ts';
import { renderKrishnaDivineJourney } from './krishnaDivineJourney.ts';
import { renderKrishnaDivineMotion } from './krishnaDivineMotion.ts';
import { renderChristmasTreeSentences, renderCodeSakura, renderOneTreeFourSeasons } from './natureTrees.ts';
import { renderLoveLetterPortrait, renderSorryPortrait } from './portraits.ts';
import { clamp01, EXPERIENCE_PALETTES, type CreativeExperienceContext } from './types.ts';

export type ExperienceRendererFn = (ec: CreativeExperienceContext) => void;

export const EXPERIENCE_RENDERERS: Record<CreativeExperienceId, ExperienceRendererFn> = {
  'love-letter-portrait': renderLoveLetterPortrait,
  'sorry-portrait': renderSorryPortrait,
  'christmas-tree-sentences': renderChristmasTreeSentences,
  'i-miss-you-universe': renderIMissYouUniverse,
  'love-words-flower': renderLoveWordsFlower,
  'love-heart-td': renderLoveHeart3D,
  'sorry-teddy': renderSorryTeddy,
  'particle-rose-bouquet': renderParticleRoseBouquet,
  'code-sakura': renderCodeSakura,
  'her-garden': renderHerGarden,
  'one-tree-four-seasons': renderOneTreeFourSeasons,
  'krishna-beats': renderKrishnaBeats,
  'krishna-divine-motion': renderKrishnaDivineMotion,
  'krishna-divine-journey': renderKrishnaDivineJourney,
};

const REFERENCE_EXPERIENCE_SEC = 10.0;

/**
 * Resolves the phrase list for a given experience, respecting user custom text & selected languages.
 */
export function resolveExperiencePhrases(settings: ExperienceSettings) {
  const collection = settings.experienceId === 'sorry-portrait' || settings.experienceId === 'sorry-teddy'
    ? 'sorry'
    : settings.experienceId === 'i-miss-you-universe'
      ? 'i-miss-you'
      : 'i-love-you';

  if (settings.experienceId === 'christmas-tree-sentences' && !settings.customPhrase.trim()) {
    return [
      { text: 'Merry Christmas', lang: 'en' as const, rtl: false },
      { text: 'क्रिसमस की शुभकामनाएँ', lang: 'hi' as const, rtl: false },
      { text: 'Feliz Navidad', lang: 'es' as const, rtl: false },
      { text: 'Joyeux Noël', lang: 'fr' as const, rtl: false },
      { text: 'Frohe Weihnachten', lang: 'de' as const, rtl: false },
      { text: 'メリークリスマス', lang: 'ja' as const, rtl: false },
    ];
  }

  return buildPhraseList(
    collection,
    settings.languages.length > 0 ? settings.languages : ['en'],
    settings.customPhrase,
    Boolean(settings.customPhrase.trim()),
  );
}

/**
 * Renders any of the 12 registered Creative Experiences deterministically at progress `t ∈ [0..1]`.
 */
export function renderCreativeExperience(opts: {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  t: number;
  settings: ExperienceSettings;
  beatEnergy: number;
  glowIntensity: number;
  quality: GlowQuality;
  exitDissolve: boolean;
  textPortraitGrid?: TextPortraitGrid | null;
  asciiGrid?: AsciiCellGrid | null;
  hoverPoint?: { x: number; y: number; radius: number } | null;
}): void {
  const { ctx, width, height, settings, beatEnergy, glowIntensity, quality, exitDissolve } = opts;
  const t = clamp01(opts.t);
  const fn = EXPERIENCE_RENDERERS[settings.experienceId];
  const palette = EXPERIENCE_PALETTES[settings.palette] ?? EXPERIENCE_PALETTES.signature;
  const phrases = resolveExperiencePhrases(settings);

  const langFallbacks = (settings.languages.length > 0 ? settings.languages : ['en'])
    .map((id) => SUPPORTED_LANGUAGES.find((l) => l.id === id)?.fontStack)
    .filter(Boolean)
    .join(', ');
  const fontFamily = `'Segoe UI', ${langFallbacks || 'system-ui'}, sans-serif`;

  ctx.save();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  ctx.direction = 'ltr';

  fn({
    ctx,
    width,
    height,
    t,
    normTime: t * REFERENCE_EXPERIENCE_SEC,
    settings,
    palette,
    beatEnergy: settings.beatReactive ? beatEnergy : 0,
    glowIntensity,
    quality,
    phrases,
    fontFamily,
    textPortraitGrid: opts.textPortraitGrid,
    asciiGrid: opts.asciiGrid,
    hoverPoint: opts.hoverPoint,
    exitDissolve,
  });

  // Optional smooth exit fade to black for seamless looping reels
  if (exitDissolve && t > 0.86) {
    const fade = clamp01((t - 0.86) / 0.14);
    ctx.fillStyle = `rgba(4,6,14,${(fade * fade).toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();
}
