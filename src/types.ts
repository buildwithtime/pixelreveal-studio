export type AspectRatioMode = '9:16' | '16:9';

export type StudioMode = 'ascii' | 'text' | 'experience';

export type FitMode = 'cover' | 'contain';

export type RenderBackend = 'webgl2' | 'canvas2d';

export type GlowQuality = 'off' | 'fast' | 'high';

export type OverlayPosition = 'top' | 'bottom' | 'center-bottom';

export type ExportPresetId = 'reels-9x16' | 'youtube-16x9' | 'cinematic-60' | 'compact';

export interface TitleOverlaySettings {
  enabled: boolean;
  title: string;
  subtitle: string;
  position: OverlayPosition;
  color: string;
  /** Scale multiplier [0.6..1.8]. */
  size: number;
  /** Normalized time [0..1] when overlay begins fading in. */
  fadeInAt: number;
  /** Subtle CRT monospace backdrop scrim behind text. */
  backdrop: boolean;
}

export interface StudioRecipe {
  schema: 'pixelreveal-recipe/v1';
  transform: ImageTransform;
  renderSettings: Omit<AsciiRenderSettings, 'fontFamily'>;
  animSettings: AnimationSettings;
  overlaySettings: TitleOverlaySettings;
}

/* ==================== TEXT PORTRAIT STUDIO TYPES ==================== */

export type LanguageId =
  | 'en'
  | 'hi'
  | 'sa'
  | 'es'
  | 'fr'
  | 'de'
  | 'ja'
  | 'ko'
  | 'ar'
  | 'bn'
  | 'ta'
  | 'te';

export type PhraseCollectionId =
  | 'i-love-you'
  | 'i-miss-you'
  | 'sorry'
  | 'forever'
  | 'happy-birthday'
  | 'custom';

export type TextColorMode = 'sampled' | 'monochrome' | 'duotone';

export type TextPortraitPriority = 'likeness' | 'balanced' | 'readability';

export type TextOrientation = 'horizontal' | 'diagonal' | 'alternating' | 'wave' | 'radial';

export type TextAnimationPresetId =
  | 'love-letter-reveal'
  | 'floating-words'
  | 'color-reveal'
  | 'particle-text'
  | 'word-rain'
  | 'heartbeat-text';

export interface TextPortraitSettings {
  collection: PhraseCollectionId;
  /** Custom single/multi-line phrases (separated by newline or comma). */
  customText: string;
  /** Active languages mixed into the portrait when using built-in collections (or combined with custom text). */
  languages: LanguageId[];
  /** Include custom text alongside selected collection phrases. */
  mixCustomWithCollection: boolean;
  /** Phrase repeat multiplier per line / cycle [1..5]. */
  repetitions: number;
  /** Horizontal gap between repeated phrases (in em units) [0.2..2.5]. */
  wordSpacing: number;
  /** Base font size scale factor [0.6..2.0]. */
  fontSizeScale: number;
  /** Preferred typography font stack key. */
  fontFamily: string;
  /** Relative grid sampling density (number of text rows across portrait height) [24..140]. */
  density: number;
  /** Optimization priority balancing facial likeness vs phrase readability. */
  priorityMode: TextPortraitPriority;
  /** Minimum glyph size in px at output resolution [6..28]. */
  minFontSize: number;
  /** Maximum glyph size in px at output resolution [14..72]. */
  maxFontSize: number;
  /** Font weight [400..900]. */
  fontWeight: number;
  /** Extra letter spacing in em units [-0.08..0.35]. */
  letterSpacing: number;
  /** Vertical line spacing multiplier [0.70..1.45]. */
  lineSpacing: number;
  /** Uniform rotation angle offset in degrees [-45..45]. */
  textRotation: number;
  /** Facial feature emphasis (eyes/brows/nose/lips/outline micro-detail) [0..1]. */
  facialDetail: number;
  /** Portrait likeness adherence (boosts edge-aware short tokens) [0..1]. */
  portraitLikeness: number;
  /** Edge preservation strength (Sobel saliency weighting) [0..1]. */
  edgePreservation: number;
  /** Automatically weave all selected languages together per line. */
  mixedLanguageMode: boolean;
  /** Enable 2× supersampled offscreen rendering for razor-sharp typography. */
  supersampling: boolean;
  /** Orientation mode for placed words. */
  orientation: TextOrientation;
  /** Variable font sizing modulated by luminance. */
  variableSizing: boolean;
  /** Color mapping mode for text portrait. */
  colorMode: TextColorMode;
  /** Saturation multiplier when colorMode === 'sampled'. */
  colorAccuracy: number;
  /** Monochrome base ink hex color. */
  monoColor: string;
  /** Duotone shadow hex color. */
  duoDark: string;
  /** Duotone highlight hex color. */
  duoLight: string;
  /** Contrast [-80..80]. */
  contrast: number;
  /** Brightness [-60..60]. */
  brightness: number;
  /** Tone gamma [0.6..1.8]. */
  gamma: number;
  /** Local unsharp edge emphasis [0..1]. */
  edgeBoost: number;
  /** Backdrop luminance cutoff [0..0.4]. */
  backgroundThreshold: number;
  /** Invert luminance mapping. */
  invertLuminance: boolean;
  /** Canvas background color hex. */
  backgroundColor: string;
  /** Active text-specific animation preset. */
  animPreset: TextAnimationPresetId;
  /** Reveal direction. */
  direction: RevealDirection;
}

/**
 * Pure text word placement item. Contains NO reference to source photos or bitmaps.
 */
export interface TextWordCell {
  text: string;
  /** Normalized canvas center [0..1]. */
  x: number;
  y: number;
  /** Normalized grid coordinate [0..1]. */
  nx: number;
  ny: number;
  /** Local edge/saliency magnitude [0..1] (higher on eyes, brows, nose, lips, hairline). */
  edge: number;
  /** Absolute font size in output px when using adaptive multi-scale placement. */
  fontPx?: number;
  /** Font weight override for high-contrast feature locking. */
  weight?: number;
  /** Letter spacing in em units. */
  letterSpacing?: number;
  /** Opacity multiplier [0..1] derived from local luminance & feature importance. */
  alpha?: number;
  /** Row / column indices. */
  row: number;
  col: number;
  /** Size multiplier relative to base font size. */
  sizeScale: number;
  /** Resting rotation angle in radians. */
  baseRot: number;
  /** Final RGB color [0..1]. */
  r: number;
  g: number;
  b: number;
  /** Perceptual luminance [0..1]. */
  lum: number;
  /** True when script requires RTL rendering (Arabic). */
  rtl: boolean;
  /** Language tag for font fallback & reporting. */
  lang: LanguageId | 'custom';
}

/**
 * Complete generated Text Portrait representation.
 * Intentionally carries NO photographic textures or bitmap references.
 */
export interface TextPortraitGrid {
  words: TextWordCell[];
  rows: number;
  outputWidth: number;
  outputHeight: number;
  baseFontPx: number;
  fontFamily: string;
  fontWeight?: number;
  letterSpacing?: number;
  supersampling?: boolean;
  priorityMode?: TextPortraitPriority;
  bgColor: [number, number, number];
  bgHex: string;
  /** Characters detected as unsupported by available system fonts. */
  unsupportedChars: string[];
  /** Languages with missing glyphs detected. */
  unsupportedLangs: LanguageId[];
  version: number;
}

export interface TextWordState {
  count: number;
  x: Float32Array;
  y: Float32Array;
  scale: Float32Array;
  rot: Float32Array;
  r: Float32Array;
  g: Float32Array;
  b: Float32Array;
  alpha: Float32Array;
  glow: Float32Array;
}

export interface TextPortraitRecipe {
  schema: 'pixelreveal-text-recipe/v1';
  transform: ImageTransform;
  textSettings: TextPortraitSettings;
  animSettings: Pick<
    AnimationSettings,
    'duration' | 'revealFraction' | 'exitDissolve' | 'particleDensity' | 'glowIntensity' | 'subtleMotion'
  >;
  glowQuality: GlowQuality;
  overlaySettings: TitleOverlaySettings;
}

/* ==================== CREATIVE EXPERIENCES TYPES ==================== */

export type CreativeExperienceId =
  | 'love-letter-portrait'
  | 'sorry-portrait'
  | 'christmas-tree-sentences'
  | 'i-miss-you-universe'
  | 'love-words-flower'
  | 'love-heart-td'
  | 'sorry-teddy'
  | 'particle-rose-bouquet'
  | 'code-sakura'
  | 'her-garden'
  | 'one-tree-four-seasons'
  | 'krishna-beats'
  | 'krishna-divine-motion'
  | 'krishna-divine-journey';

export type ExperienceCategory = 'portraits' | 'trees' | 'cosmic' | 'botanical' | 'audio';

export type SeasonMode = 'cycle' | 'spring' | 'summer' | 'autumn' | 'winter';

export type ExperiencePaletteId = 'signature' | 'rose-gold' | 'cyber-aurora' | 'warm-candle' | 'emerald-mist';

export interface CreativeExperienceMeta {
  id: CreativeExperienceId;
  label: string;
  shortLabel: string;
  category: ExperienceCategory;
  icon: string;
  usesPortrait: boolean;
  supportsBrush: boolean;
  supportsSeasons?: boolean;
  supportsKrishnaMotion?: boolean;
  defaultDuration: number;
  defaultFooter: string;
  description: string;
}

export const CREATIVE_EXPERIENCES: CreativeExperienceMeta[] = [
  {
    id: 'love-letter-portrait',
    label: 'Love Letter Portrait',
    shortLabel: 'Love Portrait',
    category: 'portraits',
    icon: '✎♥',
    usesPortrait: true,
    supportsBrush: true,
    defaultDuration: 8,
    defaultFooter: 'forever yours',
    description: 'Multilingual love phrases form a high-clarity portrait sweeping from monochrome ink into rich colour with floating words.',
  },
  {
    id: 'sorry-portrait',
    label: 'Sorry Portrait',
    shortLabel: 'Sorry Portrait',
    category: 'portraits',
    icon: '♥…',
    usesPortrait: true,
    supportsBrush: true,
    defaultDuration: 8,
    defaultFooter: 'please forgive me',
    description: 'Apology phrases across 12 languages paint your portrait with a crimson-rose colour reveal and beating footer message.',
  },
  {
    id: 'christmas-tree-sentences',
    label: 'Christmas Tree Sentences',
    shortLabel: 'Xmas Tree',
    category: 'trees',
    icon: '★▲',
    usesPortrait: false,
    supportsBrush: false,
    defaultDuration: 10,
    defaultFooter: 'Merry Christmas',
    description: '3D spiral tree drawn in glowing multilingual sentences with twinkling ornaments, gifts, falling snow, and rotating star.',
  },
  {
    id: 'i-miss-you-universe',
    label: 'I Miss You Universe',
    shortLabel: 'Miss Universe',
    category: 'cosmic',
    icon: '◎✦',
    usesPortrait: false,
    supportsBrush: false,
    defaultDuration: 10,
    defaultFooter: 'always in my orbit',
    description: 'Tilted 3D orbital rings of multilingual phrases assembling from deep space around a luminous central sun.',
  },
  {
    id: 'love-words-flower',
    label: 'Love Words Flower',
    shortLabel: 'Words Flower',
    category: 'botanical',
    icon: '✿·',
    usesPortrait: false,
    supportsBrush: false,
    defaultDuration: 10,
    defaultFooter: 'blooming with love',
    description: 'Multilingual love phrases gather into a glowing bud, rise on a stem, and unfurl into a peony-rose over a mirror floor.',
  },
  {
    id: 'love-heart-td',
    label: 'Love Heart 3D',
    shortLabel: 'Love Heart',
    category: 'cosmic',
    icon: '♥✧',
    usesPortrait: false,
    supportsBrush: false,
    defaultDuration: 10,
    defaultFooter: 'my heart beats for you',
    description: 'Wireframe bird streaks dissolve into a rotating 3D parametric heart crafted from multilingual love expressions.',
  },
  {
    id: 'sorry-teddy',
    label: 'Sorry Teddy',
    shortLabel: 'Sorry Teddy',
    category: 'cosmic',
    icon: 'ʕ♥ʔ',
    usesPortrait: false,
    supportsBrush: false,
    defaultDuration: 10,
    defaultFooter: 'I am truly sorry',
    description: 'A glowing letter of multilingual apologies unravels row by row and knits itself into a teddy bear holding a pulsing heart.',
  },
  {
    id: 'particle-rose-bouquet',
    label: 'Particle Rose Bouquet',
    shortLabel: 'Rose Bouquet',
    category: 'botanical',
    icon: '❀✦',
    usesPortrait: false,
    supportsBrush: false,
    defaultDuration: 10,
    defaultFooter: 'for someone special',
    description: 'A dome bouquet of particle-crafted roses unfolding from buds to full bloom with curved stems, thorns, and glowing leaves.',
  },
  {
    id: 'code-sakura',
    label: 'Code Sakura',
    shortLabel: 'Code Sakura',
    category: 'trees',
    icon: '❀⌥',
    usesPortrait: false,
    supportsBrush: false,
    defaultDuration: 10,
    defaultFooter: 'spring in motion',
    description: 'Four-stage sakura tree generation: wireframe skeleton → sculpted wood → dense pink blossoms → drifting falling petals.',
  },
  {
    id: 'her-garden',
    label: 'Her Garden',
    shortLabel: 'Her Garden',
    category: 'botanical',
    icon: '⚘☽',
    usesPortrait: false,
    supportsBrush: false,
    defaultDuration: 12,
    defaultFooter: 'for you',
    description: 'A valley of glowing multi-species flowers transitioning golden hour → sunset → moonlit night as fireflies spell "for you".',
  },
  {
    id: 'one-tree-four-seasons',
    label: 'One Tree Four Seasons',
    shortLabel: 'Four Seasons',
    category: 'trees',
    icon: '❄❀',
    usesPortrait: false,
    supportsBrush: false,
    supportsSeasons: true,
    defaultDuration: 12,
    defaultFooter: 'through every season',
    description: 'A single tree growing from roots and transforming across Spring sakura, Summer canopy, Autumn foliage, and Winter snow.',
  },
  {
    id: 'krishna-beats',
    label: 'Krishna Beats',
    shortLabel: 'Krishna Beats',
    category: 'audio',
    icon: '♪ॐ',
    usesPortrait: false,
    supportsBrush: false,
    defaultDuration: 10,
    defaultFooter: 'राधे कृष्ण',
    description: 'Procedural beat-synced radiant window, rising silhouette halo, shockwave pulses, golden embers, and Hindi word particles.',
  },
  {
    id: 'krishna-divine-motion',
    label: 'Krishna Divine Motion',
    shortLabel: 'Krishna Motion',
    category: 'portraits',
    icon: '✺ॐ',
    usesPortrait: true,
    supportsBrush: false,
    supportsKrishnaMotion: true,
    defaultDuration: 8,
    defaultFooter: '',
    description: 'Pure ASCII recreation preserving Krishna’s face, crown, jewellery, and hand completely still while animating the Mor Pankh feather and spinning Sudarshan Chakra independently.',
  },
  {
    id: 'krishna-divine-journey',
    label: 'Krishna: The Divine Journey',
    shortLabel: 'Divine Journey',
    category: 'portraits',
    icon: '◎→ॐ',
    usesPortrait: true,
    supportsBrush: false,
    supportsKrishnaMotion: true,
    defaultDuration: 24,
    defaultFooter: '',
    description: '9-scene continuous ASCII story: Universe → Earth → India → Vrindavan → Childhood → Demon Encounter → Transformation → Krishna Portrait Revelation & Divine Finale.',
  },
];

export interface KrishnaMotionSettings {
  featherEnabled: boolean;
  /** Gentle sway amplitude [0..1]. */
  featherIntensity: number;
  /** Integer seamless loop cycles per animation duration [1..6]. */
  featherSpeed: number;
  /** Iridescent peacock colour shimmer intensity [0..1]. */
  featherShimmer: number;
  chakraEnabled: boolean;
  /** Integer seamless loop rotations per animation duration [1..12]. */
  chakraSpeed: number;
  /** Golden chakra illumination & halo intensity [0..1.5]. */
  chakraGlow: number;
  /** Controlled curved light-trail intensity [0..1]. */
  chakraTrail: number;
  /** Preserve the uploaded reference image aspect ratio when active. */
  preserveOriginalAspect: boolean;
}

export const DEFAULT_KRISHNA_MOTION: KrishnaMotionSettings = {
  featherEnabled: true,
  featherIntensity: 0.65,
  featherSpeed: 2,
  featherShimmer: 0.72,
  chakraEnabled: true,
  chakraSpeed: 4,
  chakraGlow: 0.9,
  chakraTrail: 0.65,
  preserveOriginalAspect: true,
};

export interface ExperienceSettings {
  experienceId: CreativeExperienceId;
  customPhrase: string;
  languages: LanguageId[];
  palette: ExperiencePaletteId;
  seasonMode: SeasonMode;
  cameraOrbitSpeed: number;
  particleScale: number;
  beatReactive: boolean;
  showFooterMessage: boolean;
  footerMessage: string;
  interactiveBrush: boolean;
  backgroundColor: string;
  /** Independent Mor Pankh & Sudarshan Chakra controls (used by krishna-divine-motion). */
  krishnaMotion?: KrishnaMotionSettings;
}

export interface ExperienceRecipe {
  schema: 'pixelreveal-experience-recipe/v1';
  aspectRatio: AspectRatioMode;
  experienceSettings: ExperienceSettings;
  animSettings: Pick<
    AnimationSettings,
    'duration' | 'exitDissolve' | 'particleDensity' | 'glowIntensity' | 'subtleMotion'
  >;
  glowQuality: GlowQuality;
  overlaySettings: TitleOverlaySettings;
}

export const TEXT_ANIMATION_PRESETS: {
  id: TextAnimationPresetId;
  label: string;
  icon: string;
  description: string;
  defaultDirection: RevealDirection;
}[] = [
  {
    id: 'love-letter-reveal',
    label: 'Love Letter Reveal',
    icon: '✎ ·',
    description: 'Phrases write themselves row by row like ink blooming from monochrome into colour.',
    defaultDirection: 'top-bottom',
  },
  {
    id: 'floating-words',
    label: 'Floating Words',
    icon: '≈ ~',
    description: 'Words drift gracefully along buoyant currents and settle into the portrait.',
    defaultDirection: 'bottom-top',
  },
  {
    id: 'color-reveal',
    label: 'Color Reveal',
    icon: '◐ →',
    description: 'Starts as crisp monochrome typography and sweeps alive into sampled portrait colours.',
    defaultDirection: 'left-right',
  },
  {
    id: 'particle-text',
    label: 'Particle Text',
    icon: '✦ ·',
    description: 'Swirling rotated words orbit inward from dark space and lock into exact positions.',
    defaultDirection: 'center-out',
  },
  {
    id: 'word-rain',
    label: 'Word Rain',
    icon: '↓ |',
    description: 'Glowing word streams cascade down columns and crystallize into the portrait.',
    defaultDirection: 'top-bottom',
  },
  {
    id: 'heartbeat-text',
    label: 'Heartbeat Text',
    icon: '♥ ~',
    description: 'Words pulse in a rhythmic double-beat wave radiating from the portrait center.',
    defaultDirection: 'center-out',
  },
];

export type ColorMode =
  | 'rgb'
  | 'mono-white'
  | 'matrix-green'
  | 'cyber-cyan'
  | 'amber-crt'
  | 'rose-neon'
  | 'custom-tint';

export type CharacterSetId =
  | 'detailed'
  | 'standard'
  | 'blocks'
  | 'sharp'
  | 'matrix'
  | 'minimal'
  | 'binary'
  | 'custom';

export type AnimationPresetId =
  | 'particle-assembly'
  | 'digital-rain'
  | 'scanning-reveal'
  | 'glitch-formation'
  | 'wave-formation'
  | 'random-scatter';

export type RevealDirection =
  | 'bottom-top'
  | 'top-bottom'
  | 'left-right'
  | 'right-left'
  | 'center-out'
  | 'edges-in';

export interface ImageTransform {
  aspectRatio: AspectRatioMode;
  fitMode: FitMode;
  /** Focal center X in [0..1], where 0.5 is centered. */
  focalX: number;
  /** Focal center Y in [0..1], where 0.5 is centered. */
  focalY: number;
  /** Zoom multiplier >= 1.0 when fitMode is 'cover'. */
  zoom: number;
}

export interface AsciiRenderSettings {
  characterSetId: CharacterSetId;
  customCharacters: string;
  /** Target number of ASCII columns across the output width. */
  columns: number;
  /** Visual size multiplier for each glyph inside its cell [0.6..1.6]. */
  characterSize: number;
  /** Horizontal spacing multiplier between characters [0.75..1.5]. */
  letterSpacing: number;
  /** Vertical spacing multiplier between rows [0.75..1.5]. */
  lineSpacing: number;
  /** Contrast adjustment [-100..100]. */
  contrast: number;
  /** Brightness adjustment [-100..100]. */
  brightness: number;
  /** Color saturation / accuracy [0..2], 1.0 = accurate RGB, 0 = monochrome. */
  colorAccuracy: number;
  /** Color gamma lift for shadow/highlight preservation [0.5..2.0]. */
  gamma: number;
  /** Local unsharp-inspired edge boost to emphasize eyes, lips, and contours [0..1]. */
  edgeBoost: number;
  /** Color rendering mode (full RGB or stylized monochrome/duotone tint). */
  colorMode: ColorMode;
  /** Tint hex color used when colorMode is 'custom-tint'. */
  customTintColor: string;
  /** Glow pass quality ('off' | 'fast' 1-tap | 'high' 9-tap). */
  glowQuality: GlowQuality;
  /** Output background color hex string. */
  backgroundColor: string;
  /** Apply 4x4 Bayer ordered dithering before glyph mapping. */
  dithering: boolean;
  /** Invert luminance-to-character mapping (useful on light backgrounds). */
  invertLuminance: boolean;
  /** Monospace font family used in glyph atlas and Canvas2D fallback. */
  fontFamily: string;
  /** Suppress very dark background cells for cleaner floating portraits. */
  backgroundThreshold: number;
}

export interface AudioSettings {
  /** Gain multiplier [0..1]. */
  volume: number;
  /** Start offset inside source audio track in seconds. */
  startOffset: number;
  /** Apply smooth 0.35s fade-in. */
  fadeIn: boolean;
  /** Apply smooth 0.6s fade-out at end of video duration. */
  fadeOut: boolean;
  /** Mute live preview playback (does not mute export unless volume = 0). */
  muted: boolean;
  /** Pulse ASCII glow subtly in sync with deterministic audio RMS envelope. */
  beatReactive: boolean;
}

export interface AudioTrackMeta {
  fileName: string;
  duration: number;
  sampleRate: number;
  channels: number;
  peaks: number[];
  /** Normalized RMS envelope sampled at 30 Hz for deterministic beat-reactive glow. */
  energyBins: Float32Array;
  energyRateHz: number;
}

export interface LookPresetDefinition {
  id: string;
  label: string;
  swatch: string;
  patch: Partial<AsciiRenderSettings>;
}

export interface AnimationSettings {
  preset: AnimationPresetId;
  direction: RevealDirection;
  /** Total video / loop duration in seconds [2..15]. */
  duration: number;
  /** Fraction of duration spent animating before holding the finished portrait [0.45..0.92]. */
  revealFraction: number;
  /** Smoothly scatter/fade portrait back out during final 14% for seamless reel loops. */
  exitDissolve: boolean;
  /** Extra ambient / converging ASCII particle density [0..1]. */
  particleDensity: number;
  /** Glow / bloom intensity [0..1.5]. */
  glowIntensity: number;
  /** Subtle living motion / shimmer once characters settle [0..1]. */
  subtleMotion: number;
  /** Character scrambling intensity during transition [0..1]. */
  scrambleIntensity: number;
}

export interface ExportSettings {
  fps: number;
  bitrateMbps: number;
  aspectRatio: AspectRatioMode;
  duration: number;
  includeAudio: boolean;
}

export interface SourceImageMeta {
  fileName: string;
  mimeType: string;
  width: number;
  height: number;
  aspectRatio: number;
  isSyntheticSample: boolean;
}

/**
 * Pure ASCII representation of a processed photograph.
 * Intentionally contains NO reference to the source image bitmap or URL,
 * guaranteeing that rendering engines can NEVER draw the original photograph.
 */
export interface AsciiCellGrid {
  cols: number;
  rows: number;
  /** Active characters ordered sparse -> dense. */
  charset: string;
  /** Additional characters appended to atlas for rain/glitch/scramble effects. */
  effectCharset: string;
  /** Full combined glyph lookup string (charset + effectCharset). */
  atlasChars: string;
  /** Index into `atlasChars` for each cell (length = cols * rows). */
  charIndices: Uint16Array;
  /** Original/adjusted RGB values per cell (length = cols * rows * 3, 0..255). */
  colors: Uint8Array;
  /** Normalized perceptual luminance [0..1] per cell (length = cols * rows). */
  luminance: Float32Array;
  /** True if cell passes backgroundThreshold and should render as a portrait glyph. */
  visible: Uint8Array;
  /** RGB background color [0..255]. */
  bgColor: [number, number, number];
  /** Background color hex string. */
  bgHex: string;
  /** Logical output canvas dimensions matching target aspect ratio. */
  outputWidth: number;
  outputHeight: number;
  /** Computed cell size in normalized [0..1] output coordinates. */
  cellNormW: number;
  cellNormH: number;
  /** Top-left offset of grid in normalized [0..1] coordinates (for centering). */
  originX: number;
  originY: number;
  /** Glyph visual scale factor inside cell. */
  glyphScale: number;
  /** Font family used for atlas generation. */
  fontFamily: string;
  /** Aspect ratio of a single rendered glyph box (height / width). */
  glyphAspect: number;
  /** Stable hash/version number incremented whenever grid changes. */
  version: number;
}

/**
 * Structure-of-arrays buffer uploaded directly to WebGL2 instanced attributes
 * (or iterated by the Canvas2D fallback renderer).
 */
export interface InstanceBuffer {
  count: number;
  maxCount: number;
  positions: Float32Array;
  scales: Float32Array;
  rotations: Float32Array;
  colors: Float32Array;
  glyphs: Float32Array;
  glows: Float32Array;
}

export interface CharacterSetDefinition {
  id: CharacterSetId;
  label: string;
  description: string;
  chars: string;
}

export interface AnimationPresetDefinition {
  id: AnimationPresetId;
  label: string;
  shortLabel: string;
  description: string;
  defaultDirection: RevealDirection;
}

export const COLOR_MODES: { id: ColorMode; label: string; tintHex?: string }[] = [
  { id: 'rgb', label: 'Full RGB (True Colour)' },
  { id: 'mono-white', label: 'Monochrome Silver', tintHex: '#e2e8f0' },
  { id: 'matrix-green', label: 'Matrix Green', tintHex: '#22ff88' },
  { id: 'cyber-cyan', label: 'Cyber Cyan', tintHex: '#22d3ee' },
  { id: 'amber-crt', label: 'Amber CRT', tintHex: '#ffb020' },
  { id: 'rose-neon', label: 'Rose Neon', tintHex: '#fb7185' },
  { id: 'custom-tint', label: 'Custom Duotone' },
];

export const LOOK_PRESETS: LookPresetDefinition[] = [
  {
    id: 'true-color',
    label: 'True Color',
    swatch: 'linear-gradient(135deg,#22d3ee,#f472b6)',
    patch: {
      characterSetId: 'detailed',
      colorMode: 'rgb',
      contrast: 18,
      brightness: 4,
      colorAccuracy: 1.15,
      gamma: 1.08,
      edgeBoost: 0.25,
      backgroundColor: '#05070d',
      backgroundThreshold: 0.05,
      dithering: true,
      invertLuminance: false,
    },
  },
  {
    id: 'cyber-neon',
    label: 'Cyber Neon',
    swatch: 'linear-gradient(135deg,#06b6d4,#8b5cf6)',
    patch: {
      characterSetId: 'sharp',
      colorMode: 'rgb',
      contrast: 36,
      brightness: 6,
      colorAccuracy: 1.55,
      gamma: 1.15,
      edgeBoost: 0.55,
      backgroundColor: '#050814',
      backgroundThreshold: 0.06,
      dithering: true,
      invertLuminance: false,
    },
  },
  {
    id: 'matrix-crt',
    label: 'Matrix',
    swatch: 'linear-gradient(135deg,#052e16,#22ff88)',
    patch: {
      characterSetId: 'matrix',
      colorMode: 'matrix-green',
      contrast: 30,
      brightness: 2,
      colorAccuracy: 1.0,
      gamma: 1.12,
      edgeBoost: 0.45,
      backgroundColor: '#030b06',
      backgroundThreshold: 0.06,
      dithering: true,
      invertLuminance: false,
    },
  },
  {
    id: 'amber-crt',
    label: 'Amber CRT',
    swatch: 'linear-gradient(135deg,#451a03,#ffb020)',
    patch: {
      characterSetId: 'standard',
      colorMode: 'amber-crt',
      contrast: 28,
      brightness: 4,
      colorAccuracy: 1.0,
      gamma: 1.1,
      edgeBoost: 0.4,
      backgroundColor: '#0d0703',
      backgroundThreshold: 0.06,
      dithering: true,
      invertLuminance: false,
    },
  },
  {
    id: 'noir-silver',
    label: 'Noir',
    swatch: 'linear-gradient(135deg,#0f172a,#f1f5f9)',
    patch: {
      characterSetId: 'detailed',
      colorMode: 'mono-white',
      contrast: 42,
      brightness: -2,
      colorAccuracy: 0,
      gamma: 1.02,
      edgeBoost: 0.5,
      backgroundColor: '#040507',
      backgroundThreshold: 0.08,
      dithering: true,
      invertLuminance: false,
    },
  },
  {
    id: 'rose-editorial',
    label: 'Rose Glow',
    swatch: 'linear-gradient(135deg,#4c0519,#fb7185)',
    patch: {
      characterSetId: 'detailed',
      colorMode: 'rose-neon',
      contrast: 26,
      brightness: 5,
      colorAccuracy: 1.1,
      gamma: 1.12,
      edgeBoost: 0.35,
      backgroundColor: '#0e050a',
      backgroundThreshold: 0.05,
      dithering: true,
      invertLuminance: false,
    },
  },
];

export const CHARACTER_SETS: CharacterSetDefinition[] = [
  {
    id: 'detailed',
    label: 'Detailed Portrait (70)',
    description: 'Smooth tonal range ideal for high-detail faces',
    chars: " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  },
  {
    id: 'standard',
    label: 'Classic ASCII (10)',
    description: 'Crisp high-contrast classic density ramp',
    chars: ' .:-=+*#%@',
  },
  {
    id: 'sharp',
    label: 'Crisp Editorial (24)',
    description: 'Clean geometric density for bold portraits',
    chars: ' .,_-:;!i/+*=?csz#%&@WB$',
  },
  {
    id: 'blocks',
    label: 'Unicode Blocks',
    description: 'Dense graphic shading using block elements',
    chars: ' ·░▒▓█',
  },
  {
    id: 'matrix',
    label: 'Cyber / Code',
    description: 'Technical symbols great for Digital Rain & Glitch',
    chars: ' .:;<>+=xX#%01&$@',
  },
  {
    id: 'minimal',
    label: 'Minimal Dots',
    description: 'Airy halftone-inspired dot/cross ramp',
    chars: ' ·•+*#',
  },
  {
    id: 'binary',
    label: 'Binary',
    description: 'Pure 0/1 cyber portrait',
    chars: ' .01',
  },
  {
    id: 'custom',
    label: 'Custom Ramp',
    description: 'Enter your own characters (sparse → dense)',
    chars: ' .:-=+*#%@',
  },
];

export const ANIMATION_PRESETS: AnimationPresetDefinition[] = [
  {
    id: 'particle-assembly',
    label: 'Particle Assembly',
    shortLabel: 'Assembly',
    description: 'Characters drift as swirling RGB particles and magnetically lock into the portrait.',
    defaultDirection: 'center-out',
  },
  {
    id: 'digital-rain',
    label: 'Digital Rain',
    shortLabel: 'Rain',
    description: 'Glowing glyph streams cascade down columns and crystallize into true portrait colours.',
    defaultDirection: 'top-bottom',
  },
  {
    id: 'scanning-reveal',
    label: 'Scanning Reveal',
    shortLabel: 'Scan',
    description: 'A luminous ASCII laser bar sweeps across, resolving scrambled data into sharp detail.',
    defaultDirection: 'left-right',
  },
  {
    id: 'glitch-formation',
    label: 'Glitch Formation',
    shortLabel: 'Glitch',
    description: 'Chromatic ASCII slices jitter and cycle symbols before snapping cleanly into focus.',
    defaultDirection: 'top-bottom',
  },
  {
    id: 'wave-formation',
    label: 'Wave Formation',
    shortLabel: 'Wave',
    description: 'Harmonic character waves ripple across the frame and settle calmly into the portrait.',
    defaultDirection: 'left-right',
  },
  {
    id: 'random-scatter',
    label: 'Random Scatter',
    shortLabel: 'Scatter',
    description: 'Rotated glyphs fly inward from chaotic space along curved arcs with smooth easing.',
    defaultDirection: 'edges-in',
  },
];

export const OUTPUT_DIMENSIONS: Record<AspectRatioMode, { width: number; height: number }> = {
  '9:16': { width: 1080, height: 1920 },
  '16:9': { width: 1920, height: 1080 },
};

export const EFFECT_CHARSET = '0123456789ABCDEF$#@%*+=!?/\\|<>{}[]~^:;アイウエオカキクケコ';

export function getActiveCharset(settings: Pick<AsciiRenderSettings, 'characterSetId' | 'customCharacters'>): string {
  if (settings.characterSetId === 'custom') {
    const cleaned = settings.customCharacters.replace(/[\r\n]/g, '');
    return cleaned.length >= 2 ? cleaned : ' .:-=+*#%@';
  }
  const found = CHARACTER_SETS.find((c) => c.id === settings.characterSetId);
  return found ? found.chars : CHARACTER_SETS[0].chars;
}

export function buildAtlasChars(charset: string): string {
  const seen = new Set<string>();
  let result = '';
  for (const ch of charset + EFFECT_CHARSET) {
    if (!seen.has(ch)) {
      seen.add(ch);
      result += ch;
    }
  }
  return result;
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  return [5, 7, 13];
}
