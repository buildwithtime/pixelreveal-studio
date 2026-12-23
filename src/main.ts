import { AudioEngine } from './engines/AudioEngine';
import { exportGridAsText, ImageProcessingEngine } from './engines/ImageProcessingEngine';
import { PreviewEngine } from './engines/PreviewEngine';
import { exportTextPortraitAsText, TextPortraitEngine } from './engines/TextPortraitEngine';
import {
  probeExportCapabilities,
  triggerDownload,
  VideoExportEngine,
} from './engines/VideoExportEngine';
import { PHRASE_COLLECTIONS, SUPPORTED_LANGUAGES, TEXT_FONT_PRESETS } from './data/textPhrases';
import {
  ANIMATION_PRESETS,
  CHARACTER_SETS,
  COLOR_MODES,
  CREATIVE_EXPERIENCES,
  DEFAULT_KRISHNA_MOTION,
  LOOK_PRESETS,
  OUTPUT_DIMENSIONS,
  TEXT_ANIMATION_PRESETS,
  type AnimationPresetId,
  type AnimationSettings,
  type AsciiCellGrid,
  type AsciiRenderSettings,
  type AspectRatioMode,
  type AudioSettings,
  type AudioTrackMeta,
  type CharacterSetId,
  type ColorMode,
  type CreativeExperienceId,
  type ExperienceCategory,
  type ExperiencePaletteId,
  type ExperienceSettings,
  type FitMode,
  type GlowQuality,
  type ImageTransform,
  type LanguageId,
  type PhraseCollectionId,
  type RevealDirection,
  type SeasonMode,
  type SourceImageMeta,
  type StudioMode,
  type TextAnimationPresetId,
  type TextColorMode,
  type TextOrientation,
  type TextPortraitGrid,
  type TextPortraitPriority,
  type TextPortraitSettings,
} from './types';
import { createSamplePortraitCanvas } from './utils/samplePortrait';
import { parseAnyRecipe, serializeExperienceRecipe, serializeRecipe, serializeTextRecipe } from './utils/recipe';
import type { ExportPresetId, OverlayPosition, TitleOverlaySettings } from './types';

const MONO_FONT = "'JetBrains Mono', 'Cascadia Code', 'SF Mono', 'Fira Code', Consolas, monospace";

const DEFAULT_RENDER_SETTINGS: AsciiRenderSettings = {
  characterSetId: 'detailed',
  customCharacters: ' .:-=+*#%@',
  columns: 108,
  characterSize: 1.08,
  letterSpacing: 1.0,
  lineSpacing: 0.98,
  contrast: 18,
  brightness: 4,
  colorAccuracy: 1.15,
  gamma: 1.08,
  edgeBoost: 0.25,
  colorMode: 'rgb',
  customTintColor: '#22d3ee',
  glowQuality: 'fast',
  backgroundColor: '#05070d',
  dithering: true,
  invertLuminance: false,
  fontFamily: MONO_FONT,
  backgroundThreshold: 0.05,
};

const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  volume: 0.85,
  startOffset: 0,
  fadeIn: true,
  fadeOut: true,
  muted: false,
  beatReactive: true,
};

const DEFAULT_OVERLAY_SETTINGS: TitleOverlaySettings = {
  enabled: false,
  title: 'PIXELREVEAL',
  subtitle: '@pixelreveal.studio',
  position: 'bottom',
  color: '#eef2ff',
  size: 1.0,
  fadeInAt: 0.68,
  backdrop: true,
};

const DEFAULT_ANIM_SETTINGS: AnimationSettings = {
  preset: 'particle-assembly',
  direction: 'center-out',
  duration: 6.0,
  revealFraction: 1.0,
  exitDissolve: false,
  particleDensity: 0.7,
  glowIntensity: 0.75,
  subtleMotion: 0.45,
  scrambleIntensity: 0.7,
};

const DEFAULT_TRANSFORM: ImageTransform = {
  aspectRatio: '9:16',
  fitMode: 'cover',
  focalX: 0.5,
  focalY: 0.4,
  zoom: 1.0,
};

const DEFAULT_TEXT_SETTINGS: TextPortraitSettings = {
  collection: 'i-love-you',
  customText: 'FOREVER',
  languages: ['en', 'hi', 'fr', 'ja'],
  mixCustomWithCollection: false,
  repetitions: 1,
  wordSpacing: 0.45,
  fontSizeScale: 1.0,
  fontFamily: TEXT_FONT_PRESETS[0].stack,
  density: 48,
  priorityMode: 'likeness',
  minFontSize: 9,
  maxFontSize: 28,
  fontWeight: 700,
  letterSpacing: 0,
  lineSpacing: 0.94,
  textRotation: 0,
  facialDetail: 0.82,
  portraitLikeness: 0.85,
  edgePreservation: 0.8,
  mixedLanguageMode: true,
  supersampling: true,
  orientation: 'horizontal',
  variableSizing: true,
  colorMode: 'sampled',
  colorAccuracy: 1.25,
  monoColor: '#f8fafc',
  duoDark: '#312e81',
  duoLight: '#f472b6',
  contrast: 24,
  brightness: 6,
  gamma: 1.08,
  edgeBoost: 0.35,
  backgroundThreshold: 0.05,
  invertLuminance: false,
  backgroundColor: '#05070d',
  animPreset: 'love-letter-reveal',
  direction: 'top-bottom',
};

const DEFAULT_EXPERIENCE_SETTINGS: ExperienceSettings = {
  experienceId: 'love-letter-portrait',
  customPhrase: '',
  languages: ['en', 'hi', 'fr', 'ja'],
  palette: 'signature',
  seasonMode: 'cycle',
  cameraOrbitSpeed: 1.0,
  particleScale: 1.0,
  beatReactive: true,
  showFooterMessage: true,
  footerMessage: 'forever yours',
  interactiveBrush: true,
  backgroundColor: '#05070d',
  krishnaMotion: { ...DEFAULT_KRISHNA_MOTION },
};

const PRESET_ICONS: Record<AnimationPresetId, string> = {
  'particle-assembly': '* . @',
  'digital-rain': '| ! 0',
  'scanning-reveal': '═╬═',
  'glitch-formation': '▓▒░',
  'wave-formation': '≈∿≈',
  'random-scatter': '✦ · #',
};

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing required element #${id}`);
  return node as T;
}

class PixelRevealApp {
  private imageEngine = new ImageProcessingEngine();
  private textEngine = new TextPortraitEngine();
  private audioEngine = new AudioEngine();
  private exportEngine = new VideoExportEngine();
  private previewEngine: PreviewEngine;

  private mode: StudioMode = 'ascii';
  private transform: ImageTransform = { ...DEFAULT_TRANSFORM };
  private renderSettings: AsciiRenderSettings = { ...DEFAULT_RENDER_SETTINGS };
  private textSettings: TextPortraitSettings = { ...DEFAULT_TEXT_SETTINGS, languages: [...DEFAULT_TEXT_SETTINGS.languages] };
  private expSettings: ExperienceSettings = { ...DEFAULT_EXPERIENCE_SETTINGS, languages: [...DEFAULT_EXPERIENCE_SETTINGS.languages] };
  private activeExpCategory: ExperienceCategory | 'all' = 'all';
  private animSettings: AnimationSettings = { ...DEFAULT_ANIM_SETTINGS };
  private audioSettings: AudioSettings = { ...DEFAULT_AUDIO_SETTINGS };
  private overlaySettings: TitleOverlaySettings = { ...DEFAULT_OVERLAY_SETTINGS };
  private currentGrid: AsciiCellGrid | null = null;
  private currentTextGrid: TextPortraitGrid | null = null;
  private activeLookId = 'true-color';
  private isExporting = false;
  private reprocessRaf = 0;
  private toastTimer = 0;
  private loopEnabled = true;

  // UI refs
  private previewCanvas = el<HTMLCanvasElement>('previewCanvas');
  private textCanvas = el<HTMLCanvasElement>('textCanvas');
  private experienceCanvas = el<HTMLCanvasElement>('experienceCanvas');
  private overlayCanvas = el<HTMLCanvasElement>('overlayCanvas');
  private canvasFrame = el<HTMLDivElement>('canvasFrame');
  private emptyState = el<HTMLDivElement>('emptyState');
  private statusToast = el<HTMLDivElement>('statusToast');
  private dropOverlay = el<HTMLDivElement>('dropOverlay');

  constructor() {
    this.populateStaticControls();

    this.previewEngine = new PreviewEngine(
      this.previewCanvas,
      this.animSettings,
      'webgl2',
      (stats) => this.updateStats(stats),
      () => this.syncAudioPreview(true),
      (timeSec) => this.audioEngine.getEnergyAt(timeSec, this.audioSettings),
    );
    this.previewEngine.attachTextCanvas(this.textCanvas);
    this.previewEngine.attachExperienceCanvas(this.experienceCanvas);
    this.previewEngine.setGlowQuality(this.renderSettings.glowQuality);
    this.previewEngine.setOverlay(this.overlayCanvas, this.overlaySettings);

    this.bindEvents();
    this.syncBackendBadge();
    this.syncCropPad();
    this.syncAspectUI();
    this.previewEngine.start();

    void this.probeAndShowEncoder();
    void this.loadDemoPortrait();
  }

  private populateStaticControls(): void {
    // Animation preset cards
    const presetGrid = el<HTMLDivElement>('presetGrid');
    presetGrid.innerHTML = '';
    for (const preset of ANIMATION_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `preset-card${preset.id === this.animSettings.preset ? ' active' : ''}`;
      btn.dataset.preset = preset.id;
      btn.title = preset.description;
      btn.innerHTML = `
        <span class="preset-glyph">${PRESET_ICONS[preset.id]}</span>
        <span class="preset-name">${preset.label}</span>
      `;
      btn.addEventListener('click', () => this.selectPreset(preset.id));
      presetGrid.appendChild(btn);
    }

    // Character sets
    const charsetSelect = el<HTMLSelectElement>('inputCharset');
    charsetSelect.innerHTML = '';
    for (const cs of CHARACTER_SETS) {
      const opt = document.createElement('option');
      opt.value = cs.id;
      opt.textContent = cs.label;
      if (cs.id === this.renderSettings.characterSetId) opt.selected = true;
      charsetSelect.appendChild(opt);
    }

    // Studio Look Presets
    const lookGrid = el<HTMLDivElement>('lookGrid');
    lookGrid.innerHTML = '';
    for (const look of LOOK_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `look-btn${look.id === this.activeLookId ? ' active' : ''}`;
      btn.dataset.look = look.id;
      btn.innerHTML = `<span class="look-swatch" style="background:${look.swatch}"></span><span>${look.label}</span>`;
      btn.addEventListener('click', () => this.applyLookPreset(look.id));
      lookGrid.appendChild(btn);
    }

    // Color modes
    const colorModeSelect = el<HTMLSelectElement>('inputColorMode');
    colorModeSelect.innerHTML = '';
    for (const cm of COLOR_MODES) {
      const opt = document.createElement('option');
      opt.value = cm.id;
      opt.textContent = cm.label;
      if (cm.id === this.renderSettings.colorMode) opt.selected = true;
      colorModeSelect.appendChild(opt);
    }

    // Glow quality buttons match default ('fast')
    document.querySelectorAll('#glowQualityGroup .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', (btn as HTMLElement).dataset.glowq === this.renderSettings.glowQuality);
    });

    // Text Portrait animation preset cards
    const textPresetGrid = el<HTMLDivElement>('textPresetGrid');
    textPresetGrid.innerHTML = '';
    for (const preset of TEXT_ANIMATION_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `preset-card${preset.id === this.textSettings.animPreset ? ' active' : ''}`;
      btn.dataset.textPreset = preset.id;
      btn.title = preset.description;
      btn.innerHTML = `
        <span class="preset-glyph">${preset.icon}</span>
        <span class="preset-name">${preset.label}</span>
      `;
      btn.addEventListener('click', () => this.selectTextPreset(preset.id));
      textPresetGrid.appendChild(btn);
    }

    // Text Portrait phrase collections
    const colSelect = el<HTMLSelectElement>('inputTextCollection');
    colSelect.innerHTML = '';
    for (const col of PHRASE_COLLECTIONS) {
      const opt = document.createElement('option');
      opt.value = col.id;
      opt.textContent = col.label;
      if (col.id === this.textSettings.collection) opt.selected = true;
      colSelect.appendChild(opt);
    }

    // Text Portrait font presets
    const fontSelect = el<HTMLSelectElement>('inputTextFont');
    fontSelect.innerHTML = '';
    for (const fp of TEXT_FONT_PRESETS) {
      const opt = document.createElement('option');
      opt.value = fp.stack;
      opt.textContent = fp.label;
      if (fp.stack === this.textSettings.fontFamily) opt.selected = true;
      fontSelect.appendChild(opt);
    }

    // Text Portrait multi-select language chips (all 12 languages)
    const langGrid = el<HTMLDivElement>('languageGrid');
    langGrid.innerHTML = '';
    for (const lang of SUPPORTED_LANGUAGES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.lang = lang.id;
      const isActive = this.textSettings.languages.includes(lang.id);
      btn.className = `lang-chip${isActive ? ' active' : ''}`;
      btn.title = `${lang.label} (${lang.nativeLabel})`;
      btn.innerHTML = `<strong>${lang.nativeLabel}</strong><span>${lang.label}</span>`;
      btn.addEventListener('click', () => this.toggleTextLanguage(lang.id));
      langGrid.appendChild(btn);
    }
    this.updateLangCountLabel();

    // Creative Experiences cards (all 12 experiences)
    this.renderExperienceCards();

    // Creative Experiences multi-select language chips
    const expLangGrid = el<HTMLDivElement>('expLanguageGrid');
    expLangGrid.innerHTML = '';
    for (const lang of SUPPORTED_LANGUAGES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.expLang = lang.id;
      const isActive = this.expSettings.languages.includes(lang.id);
      btn.className = `lang-chip${isActive ? ' active' : ''}`;
      btn.title = `${lang.label} (${lang.nativeLabel})`;
      btn.innerHTML = `<strong>${lang.nativeLabel}</strong><span>${lang.label}</span>`;
      btn.addEventListener('click', () => this.toggleExpLanguage(lang.id));
      expLangGrid.appendChild(btn);
    }
    this.syncExperienceInputs();
  }

  private renderExperienceCards(): void {
    const grid = el<HTMLDivElement>('experienceCardGrid');
    grid.innerHTML = '';
    const filtered = this.activeExpCategory === 'all'
      ? CREATIVE_EXPERIENCES
      : CREATIVE_EXPERIENCES.filter((e) => e.category === this.activeExpCategory);

    for (const exp of filtered) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `exp-card${exp.id === this.expSettings.experienceId ? ' active' : ''}`;
      btn.dataset.expId = exp.id;
      btn.title = exp.description;
      btn.innerHTML = `
        <span class="exp-card-icon">${exp.icon}</span>
        <span class="exp-card-name">${exp.shortLabel}</span>
      `;
      btn.addEventListener('click', () => this.selectExperience(exp.id));
      grid.appendChild(btn);
    }
  }

  private bindEvents(): void {
    // Upload controls
    const uploadZone = el<HTMLDivElement>('uploadZone');
    const fileInput = el<HTMLInputElement>('fileInput');

    uploadZone.addEventListener('click', () => fileInput.click());
    uploadZone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
      }
    });

    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (file) void this.handleFileUpload(file);
      fileInput.value = '';
    });

    // Global drag & drop
    let dragDepth = 0;
    window.addEventListener('dragenter', (e) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      dragDepth++;
      this.dropOverlay.hidden = false;
      uploadZone.classList.add('drag-active');
    });
    window.addEventListener('dragover', (e) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
    });
    window.addEventListener('dragleave', () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) {
        this.dropOverlay.hidden = true;
        uploadZone.classList.remove('drag-active');
      }
    });
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      dragDepth = 0;
      this.dropOverlay.hidden = true;
      uploadZone.classList.remove('drag-active');
      const file = e.dataTransfer?.files?.[0];
      if (file) void this.handleFileUpload(file);
    });

    // Clipboard image paste (Ctrl+V) — 100% local
    window.addEventListener('paste', (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void this.handleFileUpload(file);
            return;
          }
        }
      }
    });

    el<HTMLButtonElement>('loadSampleBtn').addEventListener('click', () => void this.loadDemoPortrait());
    el<HTMLButtonElement>('emptyLoadBtn').addEventListener('click', () => void this.loadDemoPortrait());

    // Aspect ratio selector
    el<HTMLDivElement>('aspectRatioGroup').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-aspect]');
      if (!btn) return;
      this.setAspectRatio(btn.dataset.aspect as AspectRatioMode);
    });

    // Fit mode selector
    el<HTMLDivElement>('fitModeGroup').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-fit]');
      if (!btn) return;
      this.transform.fitMode = btn.dataset.fit as FitMode;
      document.querySelectorAll('#fitModeGroup .seg-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      this.syncCropPad();
      this.scheduleReprocess();
    });

    // Focal pad drag
    this.bindFocalPad();
    el<HTMLButtonElement>('resetCropBtn').addEventListener('click', () => {
      this.transform.focalX = 0.5;
      this.transform.focalY = 0.4;
      this.transform.zoom = 1.0;
      this.syncCropInputs();
      this.syncCropPad();
      this.scheduleReprocess();
    });

    el<HTMLInputElement>('inputZoom').addEventListener('input', (e) => {
      this.transform.zoom = parseFloat((e.target as HTMLInputElement).value);
      el('valZoom').textContent = `${this.transform.zoom.toFixed(2)}×`;
      this.syncCropPad();
      this.scheduleReprocess();
    });
    el<HTMLInputElement>('inputFocalX').addEventListener('input', (e) => {
      this.transform.focalX = parseFloat((e.target as HTMLInputElement).value);
      el('valFocalX').textContent = `${Math.round(this.transform.focalX * 100)}%`;
      this.syncCropPad();
      this.scheduleReprocess();
    });
    el<HTMLInputElement>('inputFocalY').addEventListener('input', (e) => {
      this.transform.focalY = parseFloat((e.target as HTMLInputElement).value);
      el('valFocalY').textContent = `${Math.round(this.transform.focalY * 100)}%`;
      this.syncCropPad();
      this.scheduleReprocess();
    });

    // Mode switcher (ASCII Portrait <-> Text Portrait)
    el<HTMLDivElement>('modeSwitcher').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-mode]');
      if (!btn) return;
      this.setMode(btn.dataset.mode as StudioMode);
    });

    // Animation controls
    el<HTMLSelectElement>('inputDirection').addEventListener('change', (e) => {
      const dir = (e.target as HTMLSelectElement).value as RevealDirection;
      if (this.mode === 'text') {
        this.textSettings.direction = dir;
        this.previewEngine.setTextSettings(this.textSettings);
      } else {
        this.animSettings.direction = dir;
        this.previewEngine.setAnimationSettings(this.animSettings);
      }
    });

    el<HTMLInputElement>('inputDuration').addEventListener('input', (e) => {
      const nextDuration = Math.max(2, Math.min(60, parseFloat((e.target as HTMLInputElement).value)));
      this.animSettings.duration = nextDuration;
      el('valDuration').textContent = `${nextDuration.toFixed(1)}s`;
      el('timeTotal').textContent = `${nextDuration.toFixed(2)}s`;
      this.previewEngine.setAnimationSettings(this.animSettings);
      if (this.previewEngine.isPlaying()) {
        this.syncAudioPreview(true);
      }
    });

    el<HTMLInputElement>('inputParticleDensity').addEventListener('input', (e) => {
      const v = parseFloat((e.target as HTMLInputElement).value);
      this.animSettings.particleDensity = v;
      el('valParticleDensity').textContent = `${Math.round(v * 100)}%`;
      this.previewEngine.setAnimationSettings(this.animSettings);
    });

    el<HTMLInputElement>('inputGlow').addEventListener('input', (e) => {
      const v = parseFloat((e.target as HTMLInputElement).value);
      this.animSettings.glowIntensity = v;
      el('valGlow').textContent = v.toFixed(2);
      this.previewEngine.setAnimationSettings(this.animSettings);
    });

    el<HTMLDivElement>('glowQualityGroup').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-glowq]');
      if (!btn) return;
      const q = btn.dataset.glowq as GlowQuality;
      this.renderSettings.glowQuality = q;
      document.querySelectorAll('#glowQualityGroup .seg-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      this.previewEngine.setGlowQuality(q);
    });

    el<HTMLInputElement>('inputMotion').addEventListener('input', (e) => {
      const v = parseFloat((e.target as HTMLInputElement).value);
      this.animSettings.subtleMotion = v;
      el('valMotion').textContent = `${Math.round(v * 100)}%`;
      this.previewEngine.setAnimationSettings(this.animSettings);
    });

    el<HTMLInputElement>('inputScramble').addEventListener('input', (e) => {
      const v = parseFloat((e.target as HTMLInputElement).value);
      this.animSettings.scrambleIntensity = v;
      el('valScramble').textContent = `${Math.round(v * 100)}%`;
      this.previewEngine.setAnimationSettings(this.animSettings);
    });

    el<HTMLInputElement>('inputRevealFrac').addEventListener('input', (e) => {
      const v = parseFloat((e.target as HTMLInputElement).value);
      this.animSettings.revealFraction = v;
      el('valRevealFrac').textContent = `${Math.round(v * 100)}%`;
      this.previewEngine.setAnimationSettings(this.animSettings);
    });

    el<HTMLInputElement>('inputExitDissolve').addEventListener('change', (e) => {
      this.animSettings.exitDissolve = (e.target as HTMLInputElement).checked;
      this.previewEngine.setAnimationSettings(this.animSettings);
    });

    // Rendering controls
    el<HTMLSelectElement>('inputCharset').addEventListener('change', (e) => {
      const id = (e.target as HTMLSelectElement).value as CharacterSetId;
      this.renderSettings.characterSetId = id;
      el<HTMLInputElement>('inputCustomChars').hidden = id !== 'custom';
      this.scheduleReprocess();
    });

    el<HTMLInputElement>('inputCustomChars').addEventListener('input', (e) => {
      this.renderSettings.customCharacters = (e.target as HTMLInputElement).value;
      this.scheduleReprocess();
    });

    const bindRenderSlider = (
      id: string,
      outId: string,
      apply: (v: number) => void,
      format: (v: number) => string,
    ) => {
      el<HTMLInputElement>(id).addEventListener('input', (e) => {
        const v = parseFloat((e.target as HTMLInputElement).value);
        apply(v);
        el(outId).textContent = format(v);
        this.scheduleReprocess();
      });
    };

    bindRenderSlider('inputColumns', 'valColumns', (v) => (this.renderSettings.columns = v), (v) => `${Math.round(v)}`);
    bindRenderSlider('inputCharSize', 'valCharSize', (v) => (this.renderSettings.characterSize = v), (v) => `${v.toFixed(2)}×`);
    bindRenderSlider('inputLetterSpacing', 'valLetterSpacing', (v) => (this.renderSettings.letterSpacing = v), (v) => v.toFixed(2));
    bindRenderSlider('inputLineSpacing', 'valLineSpacing', (v) => (this.renderSettings.lineSpacing = v), (v) => v.toFixed(2));
    bindRenderSlider('inputContrast', 'valContrast', (v) => (this.renderSettings.contrast = v), (v) => (v > 0 ? `+${Math.round(v)}` : `${Math.round(v)}`));
    bindRenderSlider('inputBrightness', 'valBrightness', (v) => (this.renderSettings.brightness = v), (v) => (v > 0 ? `+${Math.round(v)}` : `${Math.round(v)}`));
    bindRenderSlider('inputColorAccuracy', 'valColorAccuracy', (v) => (this.renderSettings.colorAccuracy = v), (v) => `${v.toFixed(2)}×`);
    bindRenderSlider('inputGamma', 'valGamma', (v) => (this.renderSettings.gamma = v), (v) => v.toFixed(2));
    bindRenderSlider('inputEdgeBoost', 'valEdgeBoost', (v) => (this.renderSettings.edgeBoost = v), (v) => `${Math.round(v * 100)}%`);
    bindRenderSlider('inputBgThreshold', 'valBgThreshold', (v) => (this.renderSettings.backgroundThreshold = v), (v) => `${Math.round(v * 100)}%`);

    el<HTMLSelectElement>('inputColorMode').addEventListener('change', (e) => {
      const mode = (e.target as HTMLSelectElement).value as ColorMode;
      this.renderSettings.colorMode = mode;
      el<HTMLInputElement>('inputCustomTint').hidden = mode !== 'custom-tint';
      this.scheduleReprocess();
    });
    el<HTMLInputElement>('inputCustomTint').addEventListener('input', (e) => {
      this.renderSettings.customTintColor = (e.target as HTMLInputElement).value;
      this.scheduleReprocess();
    });

    const bgColorInput = el<HTMLInputElement>('inputBgColor');
    bgColorInput.addEventListener('input', () => {
      this.renderSettings.backgroundColor = bgColorInput.value;
      this.scheduleReprocess();
    });
    el<HTMLDivElement>('bgSwatches').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-color]');
      if (!btn?.dataset.color) return;
      bgColorInput.value = btn.dataset.color;
      this.renderSettings.backgroundColor = btn.dataset.color;
      this.scheduleReprocess();
    });

    el<HTMLInputElement>('inputDithering').addEventListener('change', (e) => {
      this.renderSettings.dithering = (e.target as HTMLInputElement).checked;
      this.scheduleReprocess();
    });
    el<HTMLInputElement>('inputInvert').addEventListener('change', (e) => {
      this.renderSettings.invertLuminance = (e.target as HTMLInputElement).checked;
      this.scheduleReprocess();
    });

    el<HTMLButtonElement>('resetRenderBtn').addEventListener('click', () => {
      this.renderSettings = { ...DEFAULT_RENDER_SETTINGS };
      this.syncRenderInputs();
      this.scheduleReprocess();
      this.showToast('Rendering settings reset to portrait defaults.');
    });

    // Text Portrait controls
    el<HTMLDivElement>('textPriorityGroup').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-priority]');
      if (!btn) return;
      const p = btn.dataset.priority as TextPortraitPriority;
      this.textSettings.priorityMode = p;
      document.querySelectorAll('#textPriorityGroup .seg-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      this.scheduleReprocess();
    });
    el<HTMLSelectElement>('inputTextCollection').addEventListener('change', (e) => {
      this.textSettings.collection = (e.target as HTMLSelectElement).value as PhraseCollectionId;
      this.scheduleReprocess();
    });
    el<HTMLTextAreaElement>('inputCustomText').addEventListener('input', (e) => {
      this.textSettings.customText = (e.target as HTMLTextAreaElement).value;
      this.scheduleReprocess();
    });
    el<HTMLInputElement>('inputMixCustom').addEventListener('change', (e) => {
      this.textSettings.mixCustomWithCollection = (e.target as HTMLInputElement).checked;
      this.scheduleReprocess();
    });
    el<HTMLSelectElement>('inputTextFont').addEventListener('change', (e) => {
      this.textSettings.fontFamily = (e.target as HTMLSelectElement).value;
      this.scheduleReprocess();
    });
    bindRenderSlider('inputTextDensity', 'valTextDensity', (v) => (this.textSettings.density = v), (v) => `${Math.round(v)}`);
    bindRenderSlider('inputTextFontSize', 'valTextFontSize', (v) => (this.textSettings.fontSizeScale = v), (v) => `${v.toFixed(2)}×`);
    bindRenderSlider('inputTextMinFont', 'valTextMinFont', (v) => (this.textSettings.minFontSize = v), (v) => `${Math.round(v)}`);
    bindRenderSlider('inputTextMaxFont', 'valTextMaxFont', (v) => (this.textSettings.maxFontSize = v), (v) => `${Math.round(v)}`);
    bindRenderSlider('inputTextWeight', 'valTextWeight', (v) => (this.textSettings.fontWeight = v), (v) => `${Math.round(v)}`);
    bindRenderSlider('inputTextLetterSpacing', 'valTextLetterSpacing', (v) => (this.textSettings.letterSpacing = v), (v) => v.toFixed(2));
    bindRenderSlider('inputTextLineSpacing', 'valTextLineSpacing', (v) => (this.textSettings.lineSpacing = v), (v) => v.toFixed(2));
    bindRenderSlider('inputTextRotation', 'valTextRotation', (v) => (this.textSettings.textRotation = v), (v) => `${Math.round(v)}°`);
    bindRenderSlider('inputFacialDetail', 'valFacialDetail', (v) => (this.textSettings.facialDetail = v), (v) => `${Math.round(v * 100)}%`);
    bindRenderSlider('inputPortraitLikeness', 'valPortraitLikeness', (v) => (this.textSettings.portraitLikeness = v), (v) => `${Math.round(v * 100)}%`);
    bindRenderSlider('inputEdgePreservation', 'valEdgePreservation', (v) => (this.textSettings.edgePreservation = v), (v) => `${Math.round(v * 100)}%`);
    bindRenderSlider('inputWordSpacing', 'valWordSpacing', (v) => (this.textSettings.wordSpacing = v), (v) => v.toFixed(2));
    bindRenderSlider('inputTextReps', 'valTextReps', (v) => (this.textSettings.repetitions = v), (v) => `${Math.round(v)}×`);
    el<HTMLSelectElement>('inputTextOrientation').addEventListener('change', (e) => {
      this.textSettings.orientation = (e.target as HTMLSelectElement).value as TextOrientation;
      this.scheduleReprocess();
    });
    el<HTMLSelectElement>('inputTextColorMode').addEventListener('change', (e) => {
      const m = (e.target as HTMLSelectElement).value as TextColorMode;
      this.textSettings.colorMode = m;
      el<HTMLDivElement>('textMonoRow').hidden = m !== 'monochrome';
      el<HTMLDivElement>('textDuoRow').hidden = m !== 'duotone';
      this.scheduleReprocess();
    });
    el<HTMLInputElement>('inputMonoColor').addEventListener('input', (e) => {
      this.textSettings.monoColor = (e.target as HTMLInputElement).value;
      this.scheduleReprocess();
    });
    el<HTMLInputElement>('inputDuoDark').addEventListener('input', (e) => {
      this.textSettings.duoDark = (e.target as HTMLInputElement).value;
      this.scheduleReprocess();
    });
    el<HTMLInputElement>('inputDuoLight').addEventListener('input', (e) => {
      this.textSettings.duoLight = (e.target as HTMLInputElement).value;
      this.scheduleReprocess();
    });
    bindRenderSlider('inputTextContrast', 'valTextContrast', (v) => (this.textSettings.contrast = v), (v) => (v > 0 ? `+${Math.round(v)}` : `${Math.round(v)}`));
    bindRenderSlider('inputTextBrightness', 'valTextBrightness', (v) => (this.textSettings.brightness = v), (v) => (v > 0 ? `+${Math.round(v)}` : `${Math.round(v)}`));
    bindRenderSlider('inputTextEdge', 'valTextEdge', (v) => (this.textSettings.edgeBoost = v), (v) => `${Math.round(v * 100)}%`);
    bindRenderSlider('inputTextCutoff', 'valTextCutoff', (v) => (this.textSettings.backgroundThreshold = v), (v) => `${Math.round(v * 100)}%`);
    el<HTMLInputElement>('inputTextBgColor').addEventListener('input', (e) => {
      this.textSettings.backgroundColor = (e.target as HTMLInputElement).value;
      this.scheduleReprocess();
    });
    el<HTMLDivElement>('textBgSwatches').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-color]');
      if (!btn?.dataset.color) return;
      el<HTMLInputElement>('inputTextBgColor').value = btn.dataset.color;
      this.textSettings.backgroundColor = btn.dataset.color;
      this.scheduleReprocess();
    });
    el<HTMLInputElement>('inputTextVarSize').addEventListener('change', (e) => {
      this.textSettings.variableSizing = (e.target as HTMLInputElement).checked;
      this.scheduleReprocess();
    });
    el<HTMLInputElement>('inputTextMixedLang').addEventListener('change', (e) => {
      this.textSettings.mixedLanguageMode = (e.target as HTMLInputElement).checked;
      this.scheduleReprocess();
    });
    el<HTMLInputElement>('inputTextSupersample').addEventListener('change', (e) => {
      this.textSettings.supersampling = (e.target as HTMLInputElement).checked;
      this.scheduleReprocess();
    });
    el<HTMLInputElement>('inputTextInvert').addEventListener('change', (e) => {
      this.textSettings.invertLuminance = (e.target as HTMLInputElement).checked;
      this.scheduleReprocess();
    });
    el<HTMLButtonElement>('resetTextBtn').addEventListener('click', () => {
      this.textSettings = { ...DEFAULT_TEXT_SETTINGS, languages: [...DEFAULT_TEXT_SETTINGS.languages] };
      this.syncTextInputs();
      this.scheduleReprocess();
      this.showToast('Text Portrait settings reset.');
    });

    // Creative Experiences controls
    el<HTMLDivElement>('expCategoryFilter').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-cat]');
      if (!btn) return;
      this.activeExpCategory = btn.dataset.cat as ExperienceCategory | 'all';
      document.querySelectorAll('#expCategoryFilter .exp-pill').forEach((p) => {
        p.classList.toggle('active', p === btn);
      });
      this.renderExperienceCards();
    });
    el<HTMLTextAreaElement>('inputExpPhrase').addEventListener('input', (e) => {
      this.expSettings.customPhrase = (e.target as HTMLTextAreaElement).value;
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
    });
    el<HTMLSelectElement>('inputExpPalette').addEventListener('change', (e) => {
      this.expSettings.palette = (e.target as HTMLSelectElement).value as ExperiencePaletteId;
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
    });
    el<HTMLSelectElement>('inputExpSeason').addEventListener('change', (e) => {
      this.expSettings.seasonMode = (e.target as HTMLSelectElement).value as SeasonMode;
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
    });
    const ensureKm = () => {
      if (!this.expSettings.krishnaMotion) {
        this.expSettings.krishnaMotion = { ...DEFAULT_KRISHNA_MOTION };
      }
      return this.expSettings.krishnaMotion;
    };
    el<HTMLInputElement>('inputKmFeatherEnabled').addEventListener('change', (e) => {
      ensureKm().featherEnabled = (e.target as HTMLInputElement).checked;
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
    });
    el<HTMLInputElement>('inputKmFeatherInt').addEventListener('input', (e) => {
      const v = parseFloat((e.target as HTMLInputElement).value);
      ensureKm().featherIntensity = v;
      el('valKmFeatherInt').textContent = `${Math.round(v * 100)}%`;
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
    });
    el<HTMLInputElement>('inputKmFeatherSpeed').addEventListener('input', (e) => {
      const v = Math.round(parseFloat((e.target as HTMLInputElement).value));
      ensureKm().featherSpeed = v;
      el('valKmFeatherSpeed').textContent = `${v}×`;
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
    });
    el<HTMLInputElement>('inputKmFeatherShimmer').addEventListener('input', (e) => {
      const v = parseFloat((e.target as HTMLInputElement).value);
      ensureKm().featherShimmer = v;
      el('valKmFeatherShimmer').textContent = `${Math.round(v * 100)}%`;
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
    });
    el<HTMLInputElement>('inputKmChakraEnabled').addEventListener('change', (e) => {
      ensureKm().chakraEnabled = (e.target as HTMLInputElement).checked;
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
    });
    el<HTMLInputElement>('inputKmChakraSpeed').addEventListener('input', (e) => {
      const v = Math.round(parseFloat((e.target as HTMLInputElement).value));
      ensureKm().chakraSpeed = v;
      el('valKmChakraSpeed').textContent = `${v}×`;
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
    });
    el<HTMLInputElement>('inputKmChakraGlow').addEventListener('input', (e) => {
      const v = parseFloat((e.target as HTMLInputElement).value);
      ensureKm().chakraGlow = v;
      el('valKmChakraGlow').textContent = `${Math.round(v * 100)}%`;
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
    });
    el<HTMLInputElement>('inputKmChakraTrail').addEventListener('input', (e) => {
      const v = parseFloat((e.target as HTMLInputElement).value);
      ensureKm().chakraTrail = v;
      el('valKmChakraTrail').textContent = `${Math.round(v * 100)}%`;
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
    });
    el<HTMLInputElement>('inputKmPreserveAspect').addEventListener('change', (e) => {
      ensureKm().preserveOriginalAspect = (e.target as HTMLInputElement).checked;
      this.syncKrishnaExperienceGrid();
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
    });
    el<HTMLInputElement>('inputExpOrbit').addEventListener('input', (e) => {
      const v = parseFloat((e.target as HTMLInputElement).value);
      this.expSettings.cameraOrbitSpeed = v;
      el('valExpOrbit').textContent = `${v.toFixed(1)}×`;
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
    });
    el<HTMLInputElement>('inputExpParticles').addEventListener('input', (e) => {
      const v = parseFloat((e.target as HTMLInputElement).value);
      this.expSettings.particleScale = v;
      el('valExpParticles').textContent = `${v.toFixed(1)}×`;
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
    });
    el<HTMLInputElement>('inputExpFooterEnabled').addEventListener('change', (e) => {
      this.expSettings.showFooterMessage = (e.target as HTMLInputElement).checked;
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
    });
    el<HTMLInputElement>('inputExpFooterText').addEventListener('input', (e) => {
      this.expSettings.footerMessage = (e.target as HTMLInputElement).value;
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
    });
    el<HTMLInputElement>('inputExpBeat').addEventListener('change', (e) => {
      this.expSettings.beatReactive = (e.target as HTMLInputElement).checked;
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
    });
    el<HTMLInputElement>('inputExpBrush').addEventListener('change', (e) => {
      this.expSettings.interactiveBrush = (e.target as HTMLInputElement).checked;
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
    });
    el<HTMLButtonElement>('resetExpBtn').addEventListener('click', () => {
      const currentId = this.expSettings.experienceId;
      const meta = CREATIVE_EXPERIENCES.find((x) => x.id === currentId);
      this.expSettings = {
        ...DEFAULT_EXPERIENCE_SETTINGS,
        experienceId: currentId,
        languages: [...DEFAULT_EXPERIENCE_SETTINGS.languages],
        footerMessage: meta?.defaultFooter ?? 'forever yours',
      };
      this.syncExperienceInputs();
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
      this.showToast('Experience settings reset.');
    });

    // Interactive hover colour reveal brush on experienceCanvas (for Love Letter / Sorry Portrait)
    this.experienceCanvas.addEventListener('pointermove', (e) => {
      const rect = this.experienceCanvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      this.previewEngine.setHoverPoint({
        x: (e.clientX - rect.left) / rect.width,
        y: (e.clientY - rect.top) / rect.height,
        radius: 0.24,
      });
    });
    this.experienceCanvas.addEventListener('pointerleave', () => {
      this.previewEngine.setHoverPoint(null);
    });

    // Transport controls
    el<HTMLButtonElement>('playPauseBtn').addEventListener('click', () => {
      const playing = this.previewEngine.togglePlay();
      el('playPauseBtn').textContent = playing ? '⏸' : '▶';
      this.syncAudioPreview(playing);
    });
    el<HTMLButtonElement>('restartBtn').addEventListener('click', () => {
      this.previewEngine.restart();
      el('playPauseBtn').textContent = '⏸';
      this.syncAudioPreview(true);
    });
    el<HTMLButtonElement>('loopBtn').addEventListener('click', (e) => {
      this.loopEnabled = !this.loopEnabled;
      this.previewEngine.setLoop(this.loopEnabled);
      (e.currentTarget as HTMLButtonElement).classList.toggle('active-toggle', this.loopEnabled);
    });

    const scrubber = el<HTMLInputElement>('timelineScrubber');
    scrubber.addEventListener('input', () => {
      const progress = parseFloat(scrubber.value) / 1000;
      this.previewEngine.pause();
      this.audioEngine.stopPreview();
      el('playPauseBtn').textContent = '▶';
      this.previewEngine.seek(progress);
    });

    // Keyboard shortcuts & modal
    const shortcutsModal = el<HTMLDivElement>('shortcutsModal');
    const toggleShortcuts = (show?: boolean) => {
      shortcutsModal.hidden = show !== undefined ? !show : !shortcutsModal.hidden;
    };
    el<HTMLButtonElement>('shortcutsBtn').addEventListener('click', () => toggleShortcuts());
    el<HTMLButtonElement>('closeShortcutsBtn').addEventListener('click', () => toggleShortcuts(false));
    shortcutsModal.addEventListener('click', (e) => {
      if (e.target === shortcutsModal) toggleShortcuts(false);
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !shortcutsModal.hidden) {
        toggleShortcuts(false);
        return;
      }
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '?') {
        toggleShortcuts();
      } else if (e.code === 'Space') {
        e.preventDefault();
        const playing = this.previewEngine.togglePlay();
        el('playPauseBtn').textContent = playing ? '⏸' : '▶';
      } else if (e.key === 'r' || e.key === 'R') {
        this.previewEngine.restart();
        el('playPauseBtn').textContent = '⏸';
        this.syncAudioPreview(true);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        this.previewEngine.pause();
        this.audioEngine.stopPreview();
        const fps = parseInt(el<HTMLSelectElement>('inputExportFps').value, 10) || 30;
        const step = 1 / Math.max(1, fps * this.animSettings.duration);
        const next = this.previewEngine.getProgress() + (e.key === 'ArrowRight' ? step : -step);
        this.previewEngine.seek(next);
      }
    });

    // Header backend toggle & privacy clear
    el<HTMLButtonElement>('backendToggleBtn').addEventListener('click', () => {
      const next = this.previewEngine.getBackend() === 'webgl2' ? 'canvas2d' : 'webgl2';
      const result = this.previewEngine.setBackend(next);
      this.previewCanvas = this.previewEngine.getCanvas();
      this.syncBackendBadge();
      if (result.fallbackReason) {
        this.showToast(`WebGL2 unavailable — using Canvas2D fallback.`, true);
      } else {
        this.showToast(`Switched renderer to ${result.backend === 'webgl2' ? 'WebGL2 GPU' : 'Canvas2D Fallback'}.`);
      }
    });

    el<HTMLButtonElement>('clearSessionBtn').addEventListener('click', () => {
      this.imageEngine.disposeSource();
      this.audioEngine.clear();
      this.syncAudioUI(null);
      this.currentGrid = null;
      this.currentTextGrid = null;
      this.previewEngine.clearGrid();
      this.emptyState.hidden = false;
      el<HTMLDivElement>('glyphWarningBox').hidden = true;
      el('metaFileName').textContent = 'Cleared';
      el('metaDimensions').textContent = '—';
      el('statGrid').textContent = 'Grid: —';
      el('statGlyphs').textContent = 'Glyphs: —';
      el('statRenderMs').textContent = '— ms';
      this.showToast('Session cleared. Uploaded photo, audio & generated buffers purged.');
    });

    // Save Recipe / Load Recipe (pure JSON settings — zero media ever saved)
    el<HTMLButtonElement>('saveRecipeBtn').addEventListener('click', () => this.handleSaveRecipe());
    const recipeInput = el<HTMLInputElement>('recipeInput');
    el<HTMLButtonElement>('loadRecipeBtn').addEventListener('click', () => recipeInput.click());
    recipeInput.addEventListener('change', () => {
      const file = recipeInput.files?.[0];
      if (file) void this.handleLoadRecipe(file);
      recipeInput.value = '';
    });

    // Copy ASCII, Save TXT & Full-Res Snapshot PNG
    el<HTMLButtonElement>('copyAsciiBtn').addEventListener('click', () => void this.handleCopyAscii());
    el<HTMLButtonElement>('saveTxtBtn').addEventListener('click', () => this.handleSaveText());
    el<HTMLButtonElement>('snapshotBtn').addEventListener('click', () => void this.handleSnapshot());

    // Export target presets
    el<HTMLDivElement>('exportPresetGroup').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-exp]');
      if (!btn) return;
      this.applyExportPreset(btn.dataset.exp as ExportPresetId, btn);
    });

    // Title / Handle Overlay controls
    const syncOverlay = () => {
      this.previewEngine.setOverlay(this.overlayCanvas, this.overlaySettings);
    };
    el<HTMLInputElement>('inputOverlayEnabled').addEventListener('change', (e) => {
      this.overlaySettings.enabled = (e.target as HTMLInputElement).checked;
      el<HTMLDivElement>('overlayFieldsWrap').hidden = !this.overlaySettings.enabled;
      syncOverlay();
    });
    el<HTMLInputElement>('inputOverlayTitle').addEventListener('input', (e) => {
      this.overlaySettings.title = (e.target as HTMLInputElement).value;
      syncOverlay();
    });
    el<HTMLInputElement>('inputOverlaySubtitle').addEventListener('input', (e) => {
      this.overlaySettings.subtitle = (e.target as HTMLInputElement).value;
      syncOverlay();
    });
    el<HTMLSelectElement>('inputOverlayPosition').addEventListener('change', (e) => {
      this.overlaySettings.position = (e.target as HTMLSelectElement).value as OverlayPosition;
      syncOverlay();
    });
    el<HTMLInputElement>('inputOverlayColor').addEventListener('input', (e) => {
      this.overlaySettings.color = (e.target as HTMLInputElement).value;
      syncOverlay();
    });
    el<HTMLInputElement>('inputOverlayBackdrop').addEventListener('change', (e) => {
      this.overlaySettings.backdrop = (e.target as HTMLInputElement).checked;
      syncOverlay();
    });
    el<HTMLInputElement>('inputOverlaySize').addEventListener('input', (e) => {
      const v = parseFloat((e.target as HTMLInputElement).value);
      this.overlaySettings.size = v;
      el('valOverlaySize').textContent = `${v.toFixed(2)}×`;
      syncOverlay();
    });
    el<HTMLInputElement>('inputOverlayFade').addEventListener('input', (e) => {
      const v = parseFloat((e.target as HTMLInputElement).value);
      this.overlaySettings.fadeInAt = v;
      el('valOverlayFade').textContent = `${Math.round(v * 100)}%`;
      syncOverlay();
    });

    // Optional local background audio controls
    const audioInput = el<HTMLInputElement>('audioInput');
    el<HTMLButtonElement>('addAudioBtn').addEventListener('click', () => audioInput.click());
    audioInput.addEventListener('change', () => {
      const file = audioInput.files?.[0];
      if (file) void this.handleAudioUpload(file);
      audioInput.value = '';
    });
    el<HTMLButtonElement>('clearAudioBtn').addEventListener('click', () => {
      this.audioEngine.clear();
      this.syncAudioUI(null);
      this.showToast('Background audio removed from session.');
    });
    el<HTMLInputElement>('inputAudioVolume').addEventListener('input', (e) => {
      this.audioSettings.volume = parseFloat((e.target as HTMLInputElement).value);
      el('valAudioVolume').textContent = `${Math.round(this.audioSettings.volume * 100)}%`;
      this.audioEngine.updateVolume(this.audioSettings);
    });
    el<HTMLInputElement>('inputAudioOffset').addEventListener('input', (e) => {
      this.audioSettings.startOffset = parseFloat((e.target as HTMLInputElement).value);
      el('valAudioOffset').textContent = `${this.audioSettings.startOffset.toFixed(1)}s`;
      if (this.previewEngine.isPlaying()) this.syncAudioPreview(true);
    });
    el<HTMLInputElement>('inputAudioFadeIn').addEventListener('change', (e) => {
      this.audioSettings.fadeIn = (e.target as HTMLInputElement).checked;
    });
    el<HTMLInputElement>('inputAudioFadeOut').addEventListener('change', (e) => {
      this.audioSettings.fadeOut = (e.target as HTMLInputElement).checked;
    });
    el<HTMLInputElement>('inputAudioMute').addEventListener('change', (e) => {
      this.audioSettings.muted = (e.target as HTMLInputElement).checked;
      this.audioEngine.updateVolume(this.audioSettings);
    });
    el<HTMLInputElement>('inputBeatReactive').addEventListener('change', (e) => {
      this.audioSettings.beatReactive = (e.target as HTMLInputElement).checked;
      this.previewEngine.renderCurrent();
    });

    // Export controls
    el<HTMLSelectElement>('inputExportFps').addEventListener('change', (e) => {
      el('exportFpsLabel').textContent = `${(e.target as HTMLSelectElement).value} FPS`;
      void this.probeAndShowEncoder();
    });
    el<HTMLButtonElement>('exportBtn').addEventListener('click', () => void this.handleExport(false));
    el<HTMLButtonElement>('exportBothBtn').addEventListener('click', () => void this.handleExport(true));
    el<HTMLButtonElement>('cancelExportBtn').addEventListener('click', () => this.exportEngine.cancel());

    // Responsive canvas sizing
    window.addEventListener('resize', () => this.previewEngine.syncCanvasSize());
  }

  private bindFocalPad(): void {
    const pad = el<HTMLDivElement>('focalPad');
    let dragging = false;

    const updateFromEvent = (ev: PointerEvent) => {
      const rect = pad.getBoundingClientRect();
      const fx = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const fy = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
      this.transform.focalX = fx;
      this.transform.focalY = fy;
      this.syncCropInputs();
      this.syncCropPad();
      this.scheduleReprocess();
    };

    pad.addEventListener('pointerdown', (ev) => {
      dragging = true;
      pad.setPointerCapture(ev.pointerId);
      updateFromEvent(ev);
    });
    pad.addEventListener('pointermove', (ev) => {
      if (!dragging) return;
      updateFromEvent(ev);
    });
    pad.addEventListener('pointerup', () => {
      dragging = false;
    });
  }

  private syncCropInputs(): void {
    el<HTMLInputElement>('inputZoom').value = String(this.transform.zoom);
    el<HTMLInputElement>('inputFocalX').value = String(this.transform.focalX);
    el<HTMLInputElement>('inputFocalY').value = String(this.transform.focalY);
    el('valZoom').textContent = `${this.transform.zoom.toFixed(2)}×`;
    el('valFocalX').textContent = `${Math.round(this.transform.focalX * 100)}%`;
    el('valFocalY').textContent = `${Math.round(this.transform.focalY * 100)}%`;
  }

  private syncCropPad(): void {
    const dot = el<HTMLDivElement>('focalDot');
    const frame = el<HTMLDivElement>('focalFrame');
    const cropGroup = el<HTMLDivElement>('cropControlsGroup');

    cropGroup.style.opacity = this.transform.fitMode === 'cover' ? '1' : '0.45';
    dot.style.left = `${this.transform.focalX * 100}%`;
    dot.style.top = `${this.transform.focalY * 100}%`;

    const sizePct = 100 / Math.max(1, this.transform.zoom);
    const leftPct = this.transform.focalX * (100 - sizePct);
    const topPct = this.transform.focalY * (100 - sizePct);
    frame.style.width = `${sizePct}%`;
    frame.style.height = `${sizePct}%`;
    frame.style.left = `${leftPct}%`;
    frame.style.top = `${topPct}%`;
  }

  private syncRenderInputs(): void {
    el<HTMLSelectElement>('inputCharset').value = this.renderSettings.characterSetId;
    el<HTMLInputElement>('inputCustomChars').hidden = this.renderSettings.characterSetId !== 'custom';
    el<HTMLInputElement>('inputColumns').value = String(this.renderSettings.columns);
    el('valColumns').textContent = String(this.renderSettings.columns);
    el<HTMLInputElement>('inputCharSize').value = String(this.renderSettings.characterSize);
    el('valCharSize').textContent = `${this.renderSettings.characterSize.toFixed(2)}×`;
    el<HTMLInputElement>('inputLetterSpacing').value = String(this.renderSettings.letterSpacing);
    el('valLetterSpacing').textContent = this.renderSettings.letterSpacing.toFixed(2);
    el<HTMLInputElement>('inputLineSpacing').value = String(this.renderSettings.lineSpacing);
    el('valLineSpacing').textContent = this.renderSettings.lineSpacing.toFixed(2);
    el<HTMLInputElement>('inputContrast').value = String(this.renderSettings.contrast);
    el('valContrast').textContent = `+${this.renderSettings.contrast}`;
    el<HTMLInputElement>('inputBrightness').value = String(this.renderSettings.brightness);
    el('valBrightness').textContent = `+${this.renderSettings.brightness}`;
    el<HTMLInputElement>('inputColorAccuracy').value = String(this.renderSettings.colorAccuracy);
    el('valColorAccuracy').textContent = `${this.renderSettings.colorAccuracy.toFixed(2)}×`;
    el<HTMLInputElement>('inputGamma').value = String(this.renderSettings.gamma);
    el('valGamma').textContent = this.renderSettings.gamma.toFixed(2);
    el<HTMLInputElement>('inputEdgeBoost').value = String(this.renderSettings.edgeBoost);
    el('valEdgeBoost').textContent = `${Math.round(this.renderSettings.edgeBoost * 100)}%`;
    el<HTMLSelectElement>('inputColorMode').value = this.renderSettings.colorMode;
    el<HTMLInputElement>('inputCustomTint').value = this.renderSettings.customTintColor;
    el<HTMLInputElement>('inputCustomTint').hidden = this.renderSettings.colorMode !== 'custom-tint';
    document.querySelectorAll('#glowQualityGroup .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', (btn as HTMLElement).dataset.glowq === this.renderSettings.glowQuality);
    });
    this.previewEngine.setGlowQuality(this.renderSettings.glowQuality);
    el<HTMLInputElement>('inputBgThreshold').value = String(this.renderSettings.backgroundThreshold);
    el('valBgThreshold').textContent = `${Math.round(this.renderSettings.backgroundThreshold * 100)}%`;
    el<HTMLInputElement>('inputBgColor').value = this.renderSettings.backgroundColor;
    el<HTMLInputElement>('inputDithering').checked = this.renderSettings.dithering;
    el<HTMLInputElement>('inputInvert').checked = this.renderSettings.invertLuminance;
  }

  private setAspectRatio(mode: AspectRatioMode): void {
    this.transform.aspectRatio = mode;
    document.querySelectorAll('#aspectRatioGroup .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', (btn as HTMLElement).dataset.aspect === mode);
    });
    this.syncAspectUI();
    if (this.mode === 'experience') {
      this.previewEngine.setExperienceSettings(this.expSettings, mode);
      if (this.imageEngine.hasSource()) {
        const meta = CREATIVE_EXPERIENCES.find((e) => e.id === this.expSettings.experienceId);
        if (meta?.usesPortrait) this.reprocessNow(false);
      }
    } else {
      this.reprocessNow(false);
    }
    void this.probeAndShowEncoder();
  }

  private syncAspectUI(): void {
    const dims = OUTPUT_DIMENSIONS[this.transform.aspectRatio];
    this.canvasFrame.classList.toggle('ratio-9-16', this.transform.aspectRatio === '9:16');
    this.canvasFrame.classList.toggle('ratio-16-9', this.transform.aspectRatio === '16:9');
    el('statAspectBadge').textContent = `${this.transform.aspectRatio} · ${dims.width}×${dims.height}`;
    el('exportResLabel').textContent = `${dims.width} × ${dims.height}`;
    this.previewEngine.syncCanvasSize();
  }

  private selectPreset(id: AnimationPresetId): void {
    this.animSettings.preset = id;
    const def = ANIMATION_PRESETS.find((p) => p.id === id);
    if (def) {
      this.animSettings.direction = def.defaultDirection;
      el<HTMLSelectElement>('inputDirection').value = def.defaultDirection;
    }
    document.querySelectorAll('#presetGrid .preset-card').forEach((card) => {
      card.classList.toggle('active', (card as HTMLElement).dataset.preset === id);
    });
    this.previewEngine.setAnimationSettings(this.animSettings);
    this.previewEngine.restart();
    el('playPauseBtn').textContent = '⏸';
  }

  private async loadDemoPortrait(): Promise<void> {
    try {
      const sample = createSamplePortraitCanvas(720, 1280);
      const meta = await this.imageEngine.loadCanvas(sample, 'Demo Neon Portrait');
      this.updateMetaUI(meta);
      this.reprocessNow(true);
    } catch (err) {
      this.showToast(err instanceof Error ? err.message : 'Failed to load demo portrait.', true);
    }
  }

  private async handleFileUpload(file: File): Promise<void> {
    try {
      const meta = await this.imageEngine.loadFile(file);
      this.updateMetaUI(meta);
      // Automatically match output aspect ratio orientation (landscape vs portrait).
      const suggested: AspectRatioMode = meta.width > meta.height ? '16:9' : '9:16';
      this.transform.aspectRatio = suggested;
      this.transform.focalX = 0.5;
      this.transform.focalY = suggested === '9:16' ? 0.38 : 0.42;
      this.transform.zoom = 1.0;
      document.querySelectorAll('#aspectRatioGroup .seg-btn').forEach((btn) => {
        btn.classList.toggle('active', (btn as HTMLElement).dataset.aspect === suggested);
      });
      this.syncCropInputs();
      this.syncCropPad();
      this.syncAspectUI();
      this.reprocessNow(true);
      this.showToast(`Loaded ${meta.fileName} (${meta.width}×${meta.height}) locally.`);
    } catch (err) {
      this.showToast(err instanceof Error ? err.message : 'Failed to load image.', true);
    }
  }

  private updateMetaUI(meta: SourceImageMeta): void {
    const ratio = meta.width / meta.height;
    const tag = Math.abs(ratio - 9 / 16) < 0.08 ? '9:16' :
                Math.abs(ratio - 16 / 9) < 0.08 ? '16:9' :
                `${ratio.toFixed(2)}:1`;
    el('metaFileName').textContent = meta.fileName;
    el('metaDimensions').textContent = `${meta.width} × ${meta.height} (${tag})`;
  }

  private scheduleReprocess(): void {
    if (!this.imageEngine.hasSource()) return;
    if (this.reprocessRaf) return;
    this.reprocessRaf = requestAnimationFrame(() => {
      this.reprocessRaf = 0;
      this.reprocessNow(false);
    });
  }

  private setMode(nextMode: StudioMode): void {
    if (this.mode === nextMode) return;
    this.mode = nextMode;
    document.querySelectorAll('#modeSwitcher .mode-tab').forEach((btn) => {
      const active = (btn as HTMLElement).dataset.mode === nextMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    const isAscii = nextMode === 'ascii';
    const isText = nextMode === 'text';
    const isExp = nextMode === 'experience';

    el<HTMLDivElement>('presetGrid').hidden = !isAscii;
    el<HTMLDivElement>('textPresetGrid').hidden = !isText;
    el<HTMLDivElement>('experiencePickerWrap').hidden = !isExp;
    el<HTMLElement>('asciiRenderSection').hidden = !isAscii;
    el<HTMLElement>('textRenderSection').hidden = !isText;
    el<HTMLElement>('experienceRenderSection').hidden = !isExp;
    el('modeBadgeTag').textContent = isExp ? 'CREATIVE' : isText ? 'TEXT ONLY' : 'ASCII ONLY';
    el('renderLockTag').textContent = isExp
      ? 'PROCEDURAL / TEXT RENDER'
      : isText
        ? 'PURE TEXT RENDER'
        : 'PURE ASCII RENDER';
    el<HTMLSelectElement>('inputDirection').value = isText
      ? this.textSettings.direction
      : this.animSettings.direction;

    this.previewEngine.setMode(nextMode);
    if (isExp) {
      this.emptyState.hidden = false;
      const meta = CREATIVE_EXPERIENCES.find((e) => e.id === this.expSettings.experienceId);
      if (meta?.usesPortrait && this.imageEngine.hasSource()) {
        this.reprocessNow(false);
      } else {
        this.emptyState.hidden = true;
      }
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
      this.previewEngine.restart();
      el('playPauseBtn').textContent = '⏸';
      el('statGrid').textContent = `Scene: ${meta?.shortLabel ?? this.expSettings.experienceId}`;
    } else if (this.imageEngine.hasSource()) {
      this.reprocessNow(true);
    }
  }

  private selectExperience(id: CreativeExperienceId): void {
    const meta = CREATIVE_EXPERIENCES.find((e) => e.id === id);
    if (!meta) return;
    this.expSettings.experienceId = id;
    this.expSettings.footerMessage = meta.defaultFooter;
    if (this.animSettings.duration < 4 || this.animSettings.duration === 6 || (id === 'krishna-divine-journey' && this.animSettings.duration < 12)) {
      this.animSettings.duration = meta.defaultDuration;
      el<HTMLInputElement>('inputDuration').value = String(meta.defaultDuration);
      el('valDuration').textContent = `${meta.defaultDuration.toFixed(1)}s`;
      el('timeTotal').textContent = `${meta.defaultDuration.toFixed(2)}s`;
      this.previewEngine.setAnimationSettings(this.animSettings);
    }
    this.renderExperienceCards();
    this.syncExperienceInputs();
    if (id === 'krishna-divine-motion' || id === 'krishna-divine-journey') {
      this.syncKrishnaExperienceGrid();
    } else if (meta.usesPortrait && this.imageEngine.hasSource()) {
      this.previewEngine.setExperienceAsciiGrid(null, null);
      const tGrid = this.textEngine.generate(this.imageEngine, this.transform, {
        ...this.textSettings,
        collection: id === 'sorry-portrait' ? 'sorry' : 'i-love-you',
        languages: [...this.expSettings.languages],
        customText: this.expSettings.customPhrase,
        mixCustomWithCollection: Boolean(this.expSettings.customPhrase.trim()),
      });
      this.currentTextGrid = tGrid;
      this.previewEngine.setTextGrid(tGrid, this.textSettings);
    } else {
      this.previewEngine.setExperienceAsciiGrid(null, null);
    }
    this.emptyState.hidden = true;
    this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
    this.previewEngine.restart();
    el('playPauseBtn').textContent = '⏸';
    el('statGrid').textContent = `Scene: ${meta.shortLabel}`;
  }

  private getKrishnaOutputDims(aspect: AspectRatioMode, forceStandard = false): { width: number; height: number } | null {
    const km = this.expSettings.krishnaMotion ?? DEFAULT_KRISHNA_MOTION;
    if (forceStandard || !km.preserveOriginalAspect) {
      return null;
    }
    if (!this.imageEngine.hasSource()) {
      return this.expSettings.experienceId === 'krishna-divine-journey'
        ? { width: 1280, height: 960 }
        : null;
    }
    const meta = this.imageEngine.getMeta();
    if (!meta) return null;
    const maxDim = 1440;
    const scale = Math.min(1, maxDim / Math.max(meta.width, meta.height));
    const width = Math.max(256, Math.round((meta.width * scale) / 2) * 2);
    const height = Math.max(256, Math.round((meta.height * scale) / 2) * 2);
    void aspect;
    return { width, height };
  }

  private syncKrishnaExperienceGrid(): void {
    const customDims = this.getKrishnaOutputDims(this.transform.aspectRatio, false);
    if (!this.imageEngine.hasSource()) {
      this.previewEngine.setExperienceAsciiGrid(null, customDims);
      if (customDims) {
        el('exportResLabel').textContent = `${customDims.width} × ${customDims.height}`;
        el('statAspectBadge').textContent = `4:3 · ${customDims.width}×${customDims.height}`;
      }
      return;
    }
    const krishnaRender: AsciiRenderSettings = {
      ...this.renderSettings,
      characterSetId: 'blocks',
      colorMode: 'rgb',
      columns: 185,
      characterSize: 1.16,
      letterSpacing: 0.96,
      lineSpacing: 0.92,
      brightness: 10,
      contrast: 16,
      colorAccuracy: 1.25,
      gamma: 1.24,
      edgeBoost: 0.42,
      backgroundThreshold: 0.0,
      dithering: true,
    };
    const grid = this.imageEngine.process(this.transform, krishnaRender, customDims ?? undefined);
    this.currentGrid = grid;
    this.previewEngine.setExperienceAsciiGrid(grid, customDims);
    if (customDims) {
      el('exportResLabel').textContent = `${customDims.width} × ${customDims.height}`;
      el('statAspectBadge').textContent = `ORIG · ${customDims.width}×${customDims.height}`;
    } else {
      const std = OUTPUT_DIMENSIONS[this.transform.aspectRatio];
      el('exportResLabel').textContent = `${std.width} × ${std.height}`;
      el('statAspectBadge').textContent = `${this.transform.aspectRatio} · ${std.width}×${std.height}`;
    }
  }

  private toggleExpLanguage(id: LanguageId): void {
    const idx = this.expSettings.languages.indexOf(id);
    if (idx >= 0) {
      if (this.expSettings.languages.length === 1) {
        this.showToast('At least one language must remain selected.');
        return;
      }
      this.expSettings.languages.splice(idx, 1);
    } else {
      this.expSettings.languages.push(id);
    }
    document.querySelectorAll('#expLanguageGrid .lang-chip').forEach((c) => {
      const lid = (c as HTMLElement).dataset.expLang as LanguageId;
      c.classList.toggle('active', this.expSettings.languages.includes(lid));
    });
    el('expLangCount').textContent = `${this.expSettings.languages.length} active`;
    const meta = CREATIVE_EXPERIENCES.find((e) => e.id === this.expSettings.experienceId);
    if (meta?.usesPortrait && this.imageEngine.hasSource()) {
      this.selectExperience(this.expSettings.experienceId);
    } else {
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
    }
  }

  private syncExperienceInputs(): void {
    const meta = CREATIVE_EXPERIENCES.find((e) => e.id === this.expSettings.experienceId);
    el('expActiveTitle').textContent = meta?.label ?? this.expSettings.experienceId;
    el('expActiveDesc').textContent = meta?.description ?? '';
    el<HTMLTextAreaElement>('inputExpPhrase').value = this.expSettings.customPhrase;
    el<HTMLSelectElement>('inputExpPalette').value = this.expSettings.palette;
    el<HTMLSelectElement>('inputExpSeason').value = this.expSettings.seasonMode;
    el<HTMLDivElement>('expSeasonWrap').hidden = !meta?.supportsSeasons;
    el<HTMLDivElement>('expKrishnaMotionWrap').hidden = !meta?.supportsKrishnaMotion;
    el<HTMLLabelElement>('expBrushToggleWrap').hidden = !meta?.supportsBrush;
    const km = this.expSettings.krishnaMotion ?? DEFAULT_KRISHNA_MOTION;
    el<HTMLInputElement>('inputKmFeatherEnabled').checked = km.featherEnabled;
    el<HTMLInputElement>('inputKmFeatherInt').value = String(km.featherIntensity);
    el('valKmFeatherInt').textContent = `${Math.round(km.featherIntensity * 100)}%`;
    el<HTMLInputElement>('inputKmFeatherSpeed').value = String(km.featherSpeed);
    el('valKmFeatherSpeed').textContent = `${km.featherSpeed}×`;
    el<HTMLInputElement>('inputKmFeatherShimmer').value = String(km.featherShimmer);
    el('valKmFeatherShimmer').textContent = `${Math.round(km.featherShimmer * 100)}%`;
    el<HTMLInputElement>('inputKmChakraEnabled').checked = km.chakraEnabled;
    el<HTMLInputElement>('inputKmChakraSpeed').value = String(km.chakraSpeed);
    el('valKmChakraSpeed').textContent = `${km.chakraSpeed}×`;
    el<HTMLInputElement>('inputKmChakraGlow').value = String(km.chakraGlow);
    el('valKmChakraGlow').textContent = `${Math.round(km.chakraGlow * 100)}%`;
    el<HTMLInputElement>('inputKmChakraTrail').value = String(km.chakraTrail);
    el('valKmChakraTrail').textContent = `${Math.round(km.chakraTrail * 100)}%`;
    el<HTMLInputElement>('inputKmPreserveAspect').checked = km.preserveOriginalAspect;
    el<HTMLInputElement>('inputExpOrbit').value = String(this.expSettings.cameraOrbitSpeed);
    el('valExpOrbit').textContent = `${this.expSettings.cameraOrbitSpeed.toFixed(1)}×`;
    el<HTMLInputElement>('inputExpParticles').value = String(this.expSettings.particleScale);
    el('valExpParticles').textContent = `${this.expSettings.particleScale.toFixed(1)}×`;
    el<HTMLInputElement>('inputExpFooterEnabled').checked = this.expSettings.showFooterMessage;
    el<HTMLInputElement>('inputExpFooterText').value = this.expSettings.footerMessage;
    el<HTMLInputElement>('inputExpBeat').checked = this.expSettings.beatReactive;
    el<HTMLInputElement>('inputExpBrush').checked = this.expSettings.interactiveBrush;
    el('expLangCount').textContent = `${this.expSettings.languages.length} active`;
    document.querySelectorAll('#expLanguageGrid .lang-chip').forEach((c) => {
      const lid = (c as HTMLElement).dataset.expLang as LanguageId;
      c.classList.toggle('active', this.expSettings.languages.includes(lid));
    });
  }

  private selectTextPreset(id: TextAnimationPresetId): void {
    this.textSettings.animPreset = id;
    const def = TEXT_ANIMATION_PRESETS.find((p) => p.id === id);
    if (def) {
      this.textSettings.direction = def.defaultDirection;
      el<HTMLSelectElement>('inputDirection').value = def.defaultDirection;
    }
    document.querySelectorAll('#textPresetGrid .preset-card').forEach((c) => {
      c.classList.toggle('active', (c as HTMLElement).dataset.textPreset === id);
    });
    this.previewEngine.setTextSettings(this.textSettings);
    this.previewEngine.restart();
    el('playPauseBtn').textContent = '⏸';
    this.syncAudioPreview(true);
  }

  private toggleTextLanguage(id: LanguageId): void {
    const idx = this.textSettings.languages.indexOf(id);
    if (idx >= 0) {
      if (this.textSettings.languages.length === 1) {
        this.showToast('At least one language must remain selected.');
        return;
      }
      this.textSettings.languages.splice(idx, 1);
    } else {
      this.textSettings.languages.push(id);
    }
    document.querySelectorAll('#languageGrid .lang-chip').forEach((c) => {
      const lid = (c as HTMLElement).dataset.lang as LanguageId;
      c.classList.toggle('active', this.textSettings.languages.includes(lid));
    });
    this.updateLangCountLabel();
    this.scheduleReprocess();
  }

  private updateLangCountLabel(): void {
    el('selectedLangCount').textContent = `${this.textSettings.languages.length} active`;
  }

  private syncTextInputs(): void {
    el<HTMLSelectElement>('inputTextCollection').value = this.textSettings.collection;
    el<HTMLTextAreaElement>('inputCustomText').value = this.textSettings.customText;
    el<HTMLInputElement>('inputMixCustom').checked = this.textSettings.mixCustomWithCollection;
    el<HTMLSelectElement>('inputTextFont').value = this.textSettings.fontFamily;
    el<HTMLInputElement>('inputTextDensity').value = String(this.textSettings.density);
    el('valTextDensity').textContent = String(this.textSettings.density);
    el<HTMLInputElement>('inputTextFontSize').value = String(this.textSettings.fontSizeScale);
    el('valTextFontSize').textContent = `${this.textSettings.fontSizeScale.toFixed(2)}×`;
    el<HTMLInputElement>('inputTextMinFont').value = String(this.textSettings.minFontSize);
    el('valTextMinFont').textContent = String(this.textSettings.minFontSize);
    el<HTMLInputElement>('inputTextMaxFont').value = String(this.textSettings.maxFontSize);
    el('valTextMaxFont').textContent = String(this.textSettings.maxFontSize);
    el<HTMLInputElement>('inputTextWeight').value = String(this.textSettings.fontWeight);
    el('valTextWeight').textContent = String(this.textSettings.fontWeight);
    el<HTMLInputElement>('inputTextLetterSpacing').value = String(this.textSettings.letterSpacing);
    el('valTextLetterSpacing').textContent = this.textSettings.letterSpacing.toFixed(2);
    el<HTMLInputElement>('inputTextLineSpacing').value = String(this.textSettings.lineSpacing);
    el('valTextLineSpacing').textContent = this.textSettings.lineSpacing.toFixed(2);
    el<HTMLInputElement>('inputTextRotation').value = String(this.textSettings.textRotation);
    el('valTextRotation').textContent = `${Math.round(this.textSettings.textRotation)}°`;
    el<HTMLInputElement>('inputFacialDetail').value = String(this.textSettings.facialDetail);
    el('valFacialDetail').textContent = `${Math.round(this.textSettings.facialDetail * 100)}%`;
    el<HTMLInputElement>('inputPortraitLikeness').value = String(this.textSettings.portraitLikeness);
    el('valPortraitLikeness').textContent = `${Math.round(this.textSettings.portraitLikeness * 100)}%`;
    el<HTMLInputElement>('inputEdgePreservation').value = String(this.textSettings.edgePreservation);
    el('valEdgePreservation').textContent = `${Math.round(this.textSettings.edgePreservation * 100)}%`;
    el<HTMLInputElement>('inputTextMixedLang').checked = this.textSettings.mixedLanguageMode;
    el<HTMLInputElement>('inputTextSupersample').checked = this.textSettings.supersampling;
    document.querySelectorAll('#textPriorityGroup .seg-btn').forEach((b) => {
      b.classList.toggle('active', (b as HTMLElement).dataset.priority === this.textSettings.priorityMode);
    });
    el<HTMLInputElement>('inputWordSpacing').value = String(this.textSettings.wordSpacing);
    el('valWordSpacing').textContent = this.textSettings.wordSpacing.toFixed(2);
    el<HTMLInputElement>('inputTextReps').value = String(this.textSettings.repetitions);
    el('valTextReps').textContent = `${this.textSettings.repetitions}×`;
    el<HTMLSelectElement>('inputTextOrientation').value = this.textSettings.orientation;
    el<HTMLSelectElement>('inputTextColorMode').value = this.textSettings.colorMode;
    el<HTMLDivElement>('textMonoRow').hidden = this.textSettings.colorMode !== 'monochrome';
    el<HTMLDivElement>('textDuoRow').hidden = this.textSettings.colorMode !== 'duotone';
    el<HTMLInputElement>('inputMonoColor').value = this.textSettings.monoColor;
    el<HTMLInputElement>('inputDuoDark').value = this.textSettings.duoDark;
    el<HTMLInputElement>('inputDuoLight').value = this.textSettings.duoLight;
    el<HTMLInputElement>('inputTextContrast').value = String(this.textSettings.contrast);
    el('valTextContrast').textContent = this.textSettings.contrast > 0 ? `+${this.textSettings.contrast}` : String(this.textSettings.contrast);
    el<HTMLInputElement>('inputTextBrightness').value = String(this.textSettings.brightness);
    el('valTextBrightness').textContent = this.textSettings.brightness > 0 ? `+${this.textSettings.brightness}` : String(this.textSettings.brightness);
    el<HTMLInputElement>('inputTextEdge').value = String(this.textSettings.edgeBoost);
    el('valTextEdge').textContent = `${Math.round(this.textSettings.edgeBoost * 100)}%`;
    el<HTMLInputElement>('inputTextCutoff').value = String(this.textSettings.backgroundThreshold);
    el('valTextCutoff').textContent = `${Math.round(this.textSettings.backgroundThreshold * 100)}%`;
    el<HTMLInputElement>('inputTextBgColor').value = this.textSettings.backgroundColor;
    el<HTMLInputElement>('inputTextVarSize').checked = this.textSettings.variableSizing;
    el<HTMLInputElement>('inputTextInvert').checked = this.textSettings.invertLuminance;
    document.querySelectorAll('#languageGrid .lang-chip').forEach((c) => {
      const lid = (c as HTMLElement).dataset.lang as LanguageId;
      c.classList.toggle('active', this.textSettings.languages.includes(lid));
    });
    document.querySelectorAll('#textPresetGrid .preset-card').forEach((c) => {
      c.classList.toggle('active', (c as HTMLElement).dataset.textPreset === this.textSettings.animPreset);
    });
    this.updateLangCountLabel();
  }

  private reprocessNow(restartAnim: boolean): void {
    if (this.mode === 'experience') {
      const meta = CREATIVE_EXPERIENCES.find((e) => e.id === this.expSettings.experienceId);
      if (this.expSettings.experienceId === 'krishna-divine-motion' || this.expSettings.experienceId === 'krishna-divine-journey') {
        this.syncKrishnaExperienceGrid();
      } else if (meta?.usesPortrait && this.imageEngine.hasSource()) {
        this.previewEngine.setExperienceAsciiGrid(null, null);
        const tGrid = this.textEngine.generate(this.imageEngine, this.transform, {
          ...this.textSettings,
          collection: this.expSettings.experienceId === 'sorry-portrait' ? 'sorry' : 'i-love-you',
          languages: [...this.expSettings.languages],
          customText: this.expSettings.customPhrase,
          mixCustomWithCollection: Boolean(this.expSettings.customPhrase.trim()),
        });
        this.currentTextGrid = tGrid;
        this.previewEngine.setTextGrid(tGrid, this.textSettings);
      }
      this.emptyState.hidden = true;
      this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
      if (restartAnim) {
        this.previewEngine.restart();
        el('playPauseBtn').textContent = '⏸';
      }
      return;
    }
    if (!this.imageEngine.hasSource()) return;
    this.emptyState.hidden = true;
    if (this.mode === 'text') {
      const tGrid = this.textEngine.generate(this.imageEngine, this.transform, this.textSettings);
      this.currentTextGrid = tGrid;
      this.previewEngine.setTextGrid(tGrid, this.textSettings);
      el('statGrid').textContent = `Rows: ${tGrid.rows} (${tGrid.words.length})`;

      const warnBox = el<HTMLDivElement>('glyphWarningBox');
      if (tGrid.unsupportedChars.length > 0) {
        const langNames = tGrid.unsupportedLangs
          .map((id) => SUPPORTED_LANGUAGES.find((l) => l.id === id)?.label || id)
          .join(', ');
        warnBox.hidden = false;
        warnBox.textContent = `Font missing ${tGrid.unsupportedChars.length} glyph(s)${langNames ? ` (${langNames})` : ''}. Unsupported characters were omitted to avoid empty boxes.`;
      } else {
        warnBox.hidden = true;
      }
    } else {
      const grid = this.imageEngine.process(this.transform, this.renderSettings);
      this.currentGrid = grid;
      this.previewEngine.setGrid(grid);
      el('statGrid').textContent = `Grid: ${grid.cols}×${grid.rows}`;
      el<HTMLDivElement>('glyphWarningBox').hidden = true;
    }
    if (restartAnim) {
      this.previewEngine.restart();
      el('playPauseBtn').textContent = '⏸';
    }
  }

  private syncBackendBadge(): void {
    const backend = this.previewEngine.getBackend();
    el('backendLabel').textContent = backend === 'webgl2' ? 'WebGL2 GPU' : 'Canvas2D Fallback';
  }

  private updateStats(stats: {
    fps: number;
    renderMs: number;
    visibleGlyphs: number;
    totalInstances: number;
    progress: number;
    currentTime: number;
    duration: number;
    playing: boolean;
  }): void {
    el('statFps').textContent = `${stats.fps} FPS`;
    el('statRenderMs').textContent = `${stats.renderMs.toFixed(1)} ms`;
    el('statGlyphs').textContent = `Glyphs: ${stats.totalInstances.toLocaleString()}`;
    el('timeCurrent').textContent = `${stats.currentTime.toFixed(2)}s`;
    el('timeTotal').textContent = `${stats.duration.toFixed(2)}s`;

    const scrubber = el<HTMLInputElement>('timelineScrubber');
    if (document.activeElement !== scrubber) {
      scrubber.value = String(Math.round(stats.progress * 1000));
    }
    el('playPauseBtn').textContent = stats.playing ? '⏸' : '▶';
  }

  private applyLookPreset(lookId: string): void {
    const def = LOOK_PRESETS.find((l) => l.id === lookId);
    if (!def) return;
    this.activeLookId = lookId;
    this.renderSettings = { ...this.renderSettings, ...def.patch };
    document.querySelectorAll('#lookGrid .look-btn').forEach((b) => {
      b.classList.toggle('active', (b as HTMLElement).dataset.look === lookId);
    });
    this.syncRenderInputs();
    this.reprocessNow(false);
  }

  private async handleAudioUpload(file: File): Promise<void> {
    try {
      const meta = await this.audioEngine.loadFile(file);
      this.audioSettings.startOffset = 0;
      this.syncAudioUI(meta);
      if (this.previewEngine.isPlaying()) this.syncAudioPreview(true);
      this.showToast(`Loaded audio ${meta.fileName} (${meta.duration.toFixed(1)}s) locally.`);
    } catch (err) {
      this.showToast(err instanceof Error ? err.message : 'Failed to decode audio file.', true);
    }
  }

  private syncAudioUI(meta: AudioTrackMeta | null): void {
    const wrap = el<HTMLDivElement>('audioMetaWrap');
    const clearBtn = el<HTMLButtonElement>('clearAudioBtn');
    const addBtn = el<HTMLButtonElement>('addAudioBtn');
    if (!meta) {
      wrap.hidden = true;
      clearBtn.hidden = true;
      addBtn.textContent = '+ Add Local Audio (MP3/WAV/M4A)';
      return;
    }
    wrap.hidden = false;
    clearBtn.hidden = false;
    addBtn.textContent = 'Replace Audio Track';
    el('audioFileName').textContent = meta.fileName;
    el('audioDurationLabel').textContent = `${meta.duration.toFixed(1)}s`;
    const offsetInput = el<HTMLInputElement>('inputAudioOffset');
    offsetInput.max = String(Math.max(0, Number((meta.duration - 0.5).toFixed(1))));
    offsetInput.value = String(this.audioSettings.startOffset);
    el('valAudioOffset').textContent = `${this.audioSettings.startOffset.toFixed(1)}s`;

    // Draw lightweight mini waveform bars.
    const wf = el<HTMLCanvasElement>('audioWaveform');
    const ctx = wf.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#060a14';
      ctx.fillRect(0, 0, wf.width, wf.height);
      const count = meta.peaks.length;
      const barW = wf.width / Math.max(1, count);
      ctx.fillStyle = '#22d3ee';
      for (let i = 0; i < count; i++) {
        const h = Math.max(2, meta.peaks[i] * (wf.height - 6));
        ctx.fillRect(i * barW + 0.5, (wf.height - h) * 0.5, Math.max(1, barW - 1.2), h);
      }
    }
  }

  private syncAudioPreview(playing: boolean): void {
    if (!this.audioEngine.hasAudio()) return;
    if (playing) {
      const currentSec = this.previewEngine.getProgress() * this.animSettings.duration;
      this.audioEngine.startPreview(currentSec, this.animSettings.duration, this.audioSettings);
    } else {
      this.audioEngine.stopPreview();
    }
  }

  private async handleCopyAscii(): Promise<void> {
    if (this.mode === 'text') {
      if (!this.currentTextGrid) {
        this.showToast('Load an image first to copy Text Portrait text.', true);
        return;
      }
      const text = exportTextPortraitAsText(this.currentTextGrid);
      try {
        await navigator.clipboard.writeText(text);
        this.showToast(`Copied Text Portrait (${this.currentTextGrid.words.length} phrases).`);
      } catch {
        this.showToast('Clipboard unavailable — use Save TXT instead.', true);
      }
      return;
    }
    if (!this.currentGrid) {
      this.showToast('Load an image first to copy ASCII text.', true);
      return;
    }
    const text = exportGridAsText(this.currentGrid);
    try {
      await navigator.clipboard.writeText(text);
      this.showToast(`Copied ASCII art (${this.currentGrid.cols}×${this.currentGrid.rows}) to clipboard.`);
    } catch {
      this.showToast('Clipboard unavailable — use Save TXT instead.', true);
    }
  }

  private handleSaveRecipe(): void {
    if (this.mode === 'experience') {
      const json = serializeExperienceRecipe(
        this.transform.aspectRatio,
        this.expSettings,
        this.animSettings,
        this.renderSettings.glowQuality,
        this.overlaySettings,
      );
      const blob = new Blob([json], { type: 'application/json' });
      triggerDownload(blob, `pixelreveal-exp-recipe-${this.expSettings.experienceId}.json`);
      this.showToast('Saved Creative Experience JSON recipe (zero photos or audio included).');
      return;
    }
    if (this.mode === 'text') {
      const json = serializeTextRecipe(
        this.transform,
        this.textSettings,
        this.animSettings,
        this.renderSettings.glowQuality,
        this.overlaySettings,
      );
      const blob = new Blob([json], { type: 'application/json' });
      triggerDownload(blob, `pixelreveal-text-recipe-${this.textSettings.animPreset}.json`);
      this.showToast('Saved Text Portrait JSON recipe (zero photos or audio included).');
      return;
    }
    const json = serializeRecipe(this.transform, this.renderSettings, this.animSettings, this.overlaySettings);
    const blob = new Blob([json], { type: 'application/json' });
    triggerDownload(blob, `pixelreveal-recipe-${this.animSettings.preset}.json`);
    this.showToast('Saved JSON style recipe (zero photos or audio included).');
  }

  private async handleLoadRecipe(file: File): Promise<void> {
    try {
      const text = await file.text();
      const parsed = parseAnyRecipe(text);

      if (parsed.schema === 'pixelreveal-experience-recipe/v1') {
        this.transform.aspectRatio = parsed.aspectRatio;
        this.expSettings = {
          ...DEFAULT_EXPERIENCE_SETTINGS,
          ...parsed.experienceSettings,
          languages: [...(parsed.experienceSettings.languages || ['en'])],
        };
        this.animSettings = { ...DEFAULT_ANIM_SETTINGS, ...parsed.animSettings };
        this.renderSettings.glowQuality = parsed.glowQuality || 'high';
        this.overlaySettings = { ...DEFAULT_OVERLAY_SETTINGS, ...parsed.overlaySettings };

        this.setMode('experience');
        this.renderExperienceCards();
        this.syncExperienceInputs();
        this.syncSharedAnimInputs();
        this.syncAspectUI();
        this.previewEngine.setGlowQuality(this.renderSettings.glowQuality);
        this.previewEngine.setAnimationSettings(this.animSettings);
        this.previewEngine.setOverlay(this.overlayCanvas, this.overlaySettings);
        this.previewEngine.setExperienceSettings(this.expSettings, this.transform.aspectRatio);
        this.previewEngine.restart();
        this.showToast(`Applied Creative Experience recipe "${file.name}".`);
        return;
      }

      if (parsed.schema === 'pixelreveal-text-recipe/v1') {
        this.transform = { ...DEFAULT_TRANSFORM, ...parsed.transform };
        this.textSettings = {
          ...DEFAULT_TEXT_SETTINGS,
          ...parsed.textSettings,
          languages: [...(parsed.textSettings.languages || ['en'])],
        };
        this.animSettings = { ...DEFAULT_ANIM_SETTINGS, ...parsed.animSettings };
        this.renderSettings.glowQuality = parsed.glowQuality || 'fast';
        this.overlaySettings = { ...DEFAULT_OVERLAY_SETTINGS, ...parsed.overlaySettings };

        this.setMode('text');
        this.syncTextInputs();
        this.syncSharedAnimInputs();
        this.syncCropInputs();
        this.syncCropPad();
        this.syncAspectUI();
        this.previewEngine.setGlowQuality(this.renderSettings.glowQuality);
        this.previewEngine.setAnimationSettings(this.animSettings);
        this.previewEngine.setOverlay(this.overlayCanvas, this.overlaySettings);
        this.reprocessNow(true);
        this.showToast(`Applied Text Portrait recipe "${file.name}".`);
        return;
      }

      const recipe = parsed;
      this.transform = { ...DEFAULT_TRANSFORM, ...recipe.transform };
      this.renderSettings = { ...DEFAULT_RENDER_SETTINGS, ...recipe.renderSettings, fontFamily: MONO_FONT };
      this.animSettings = { ...DEFAULT_ANIM_SETTINGS, ...recipe.animSettings };
      this.overlaySettings = { ...DEFAULT_OVERLAY_SETTINGS, ...recipe.overlaySettings };

      this.setMode('ascii');
      document.querySelectorAll('#presetGrid .preset-card').forEach((card) => {
        card.classList.toggle('active', (card as HTMLElement).dataset.preset === this.animSettings.preset);
      });
      this.syncSharedAnimInputs();
      this.syncCropInputs();
      this.syncCropPad();
      this.syncRenderInputs();
      this.syncAspectUI();
      this.previewEngine.setAnimationSettings(this.animSettings);
      this.previewEngine.setOverlay(this.overlayCanvas, this.overlaySettings);
      this.reprocessNow(true);
      this.showToast(`Applied recipe "${file.name}".`);
    } catch (err) {
      this.showToast(err instanceof Error ? err.message : 'Failed to load recipe.', true);
    }
  }

  private syncSharedAnimInputs(): void {
    document.querySelectorAll('#aspectRatioGroup .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', (btn as HTMLElement).dataset.aspect === this.transform.aspectRatio);
    });
    document.querySelectorAll('#fitModeGroup .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', (btn as HTMLElement).dataset.fit === this.transform.fitMode);
    });
    el<HTMLSelectElement>('inputDirection').value = this.mode === 'text' ? this.textSettings.direction : this.animSettings.direction;
    el<HTMLInputElement>('inputDuration').value = String(this.animSettings.duration);
    el('valDuration').textContent = `${this.animSettings.duration.toFixed(1)}s`;
    el('timeTotal').textContent = `${this.animSettings.duration.toFixed(2)}s`;
    el<HTMLInputElement>('inputParticleDensity').value = String(this.animSettings.particleDensity);
    el('valParticleDensity').textContent = `${Math.round(this.animSettings.particleDensity * 100)}%`;
    el<HTMLInputElement>('inputGlow').value = String(this.animSettings.glowIntensity);
    el('valGlow').textContent = this.animSettings.glowIntensity.toFixed(2);
    el<HTMLInputElement>('inputMotion').value = String(this.animSettings.subtleMotion);
    el('valMotion').textContent = `${Math.round(this.animSettings.subtleMotion * 100)}%`;
    el<HTMLInputElement>('inputScramble').value = String(this.animSettings.scrambleIntensity);
    el('valScramble').textContent = `${Math.round(this.animSettings.scrambleIntensity * 100)}%`;
    el<HTMLInputElement>('inputRevealFrac').value = String(this.animSettings.revealFraction);
    el('valRevealFrac').textContent = `${Math.round(this.animSettings.revealFraction * 100)}%`;
    el<HTMLInputElement>('inputExitDissolve').checked = Boolean(this.animSettings.exitDissolve);

    el<HTMLInputElement>('inputOverlayEnabled').checked = this.overlaySettings.enabled;
    el<HTMLDivElement>('overlayFieldsWrap').hidden = !this.overlaySettings.enabled;
    el<HTMLInputElement>('inputOverlayTitle').value = this.overlaySettings.title;
    el<HTMLInputElement>('inputOverlaySubtitle').value = this.overlaySettings.subtitle;
    el<HTMLSelectElement>('inputOverlayPosition').value = this.overlaySettings.position;
    el<HTMLInputElement>('inputOverlayColor').value = this.overlaySettings.color;
    el<HTMLInputElement>('inputOverlayBackdrop').checked = this.overlaySettings.backdrop;
    el<HTMLInputElement>('inputOverlaySize').value = String(this.overlaySettings.size);
    el('valOverlaySize').textContent = `${this.overlaySettings.size.toFixed(2)}×`;
    el<HTMLInputElement>('inputOverlayFade').value = String(this.overlaySettings.fadeInAt);
    el('valOverlayFade').textContent = `${Math.round(this.overlaySettings.fadeInAt * 100)}%`;
  }

  private applyExportPreset(presetId: ExportPresetId, activeBtn: HTMLButtonElement): void {
    document.querySelectorAll('#exportPresetGroup .look-btn').forEach((b) => {
      b.classList.toggle('active', b === activeBtn);
    });
    const fpsSel = el<HTMLSelectElement>('inputExportFps');
    const brSel = el<HTMLSelectElement>('inputBitrate');
    switch (presetId) {
      case 'reels-9x16':
        this.setAspectRatio('9:16');
        fpsSel.value = '30';
        brSel.value = '12';
        break;
      case 'youtube-16x9':
        this.setAspectRatio('16:9');
        fpsSel.value = '30';
        brSel.value = '12';
        break;
      case 'cinematic-60':
        fpsSel.value = '60';
        brSel.value = '18';
        break;
      case 'compact':
        fpsSel.value = '30';
        brSel.value = '8';
        break;
    }
    el('exportFpsLabel').textContent = `${fpsSel.value} FPS`;
    void this.probeAndShowEncoder();
  }

  private handleSaveText(): void {
    if (this.mode === 'text') {
      if (!this.currentTextGrid) {
        this.showToast('Load an image first to export text.', true);
        return;
      }
      const text = exportTextPortraitAsText(this.currentTextGrid);
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      triggerDownload(blob, `pixelreveal-text-${this.currentTextGrid.rows}rows.txt`);
      this.showToast(`Saved Text Portrait TXT (${this.currentTextGrid.words.length} phrases).`);
      return;
    }
    if (!this.currentGrid) {
      this.showToast('Load an image first to export ASCII text.', true);
      return;
    }
    const text = exportGridAsText(this.currentGrid);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    triggerDownload(blob, `pixelreveal-${this.currentGrid.cols}x${this.currentGrid.rows}.txt`);
    this.showToast(`Saved pure ASCII text (${this.currentGrid.cols}×${this.currentGrid.rows}).`);
  }

  private async probeAndShowEncoder(): Promise<void> {
    const dims = OUTPUT_DIMENSIONS[this.transform.aspectRatio];
    const fps = parseInt(el<HTMLSelectElement>('inputExportFps').value, 10);
    const caps = await probeExportCapabilities(dims.width, dims.height, fps, 12_000_000);
    const badge = el('encoderBadge');
    const note = el('exportNote');

    if (caps.webCodecsAvailable && caps.supportedH264Codec) {
      const audioTag = caps.aacAudioSupported ? ' + AAC' : '';
      badge.textContent = `H.264${audioTag}`;
      badge.style.color = '#34d399';
      note.textContent = `Local MP4 encoding ready (${caps.supportedH264Codec}${caps.aacAudioSupported ? ' / mp4a.40.2 AAC' : ''}). Zero frame drops, zero uploads.`;
    } else if (caps.mediaRecorderMime) {
      badge.textContent = 'MediaRecorder Fallback';
      badge.style.color = '#fbbf24';
      note.textContent = `WebCodecs H.264 unavailable — using local fallback (${caps.mediaRecorderMime}).`;
    } else {
      badge.textContent = 'Unavailable';
      badge.style.color = '#fda4af';
      note.textContent = 'No local video encoder available in this browser. Open in Chrome or Edge for MP4 export.';
    }
  }

  private async handleSnapshot(): Promise<void> {
    if (
      this.mode === 'text'
        ? !this.currentTextGrid
        : this.mode === 'ascii'
          ? !this.currentGrid
          : false
    ) {
      this.showToast('Load an image first to capture a PNG snapshot.', true);
      return;
    }
    try {
      const blob = await this.previewEngine.captureHighResSnapshotBlob();
      const dims = OUTPUT_DIMENSIONS[this.transform.aspectRatio];
      const tag = this.mode === 'experience'
        ? `exp-${this.expSettings.experienceId}`
        : this.mode === 'text'
          ? `text-${this.textSettings.animPreset}`
          : this.animSettings.preset;
      triggerDownload(blob, `pixelreveal-${tag}-${dims.width}x${dims.height}.png`);
      this.showToast(`Saved full-res PNG (${dims.width}×${dims.height}).`);
    } catch (err) {
      this.showToast(err instanceof Error ? err.message : 'Snapshot failed.', true);
    }
  }

  private async handleExport(bothAspects = false): Promise<void> {
    const hasActive = this.mode === 'experience'
      ? true
      : this.mode === 'text'
        ? Boolean(this.currentTextGrid)
        : Boolean(this.currentGrid);
    if (!hasActive || this.isExporting) {
      if (!hasActive) this.showToast('Load an image first before exporting.', true);
      return;
    }

    this.isExporting = true;
    const exportBtn = el<HTMLButtonElement>('exportBtn');
    const exportBothBtn = el<HTMLButtonElement>('exportBothBtn');
    const cancelBtn = el<HTMLButtonElement>('cancelExportBtn');
    const progressWrap = el<HTMLDivElement>('exportProgressWrap');
    const progressBar = el<HTMLDivElement>('exportProgressBar');
    const progressMsg = el('exportProgressMsg');
    const progressPct = el('exportProgressPct');

    exportBtn.disabled = true;
    exportBothBtn.disabled = true;
    cancelBtn.hidden = false;
    progressWrap.hidden = false;
    progressBar.style.width = '0%';

    const fps = parseInt(el<HTMLSelectElement>('inputExportFps').value, 10);
    const bitrateMbps = parseInt(el<HTMLSelectElement>('inputBitrate').value, 10);
    const targets: AspectRatioMode[] = bothAspects ? ['9:16', '16:9'] : [this.transform.aspectRatio];

    try {
      const exportedNames: string[] = [];
      for (let ti = 0; ti < targets.length; ti++) {
        const aspect = targets[ti];
        const stepPrefix = targets.length > 1 ? `[${ti + 1}/${targets.length} ${aspect}] ` : '';
        const onProg = (p: { percent: number; etaSeconds: number; phase: string; message: string }) => {
          const combinedPct = Math.round(((ti + p.percent / 100) / targets.length) * 100);
          progressBar.style.width = `${combinedPct}%`;
          progressPct.textContent = `${combinedPct}%`;
          const eta = p.etaSeconds > 0.5 && p.phase === 'encoding' ? ` · ~${p.etaSeconds.toFixed(0)}s left` : '';
          progressMsg.textContent = `${stepPrefix}${p.message}${eta}`;
        };
        const expOpts = {
          glowQuality: this.renderSettings.glowQuality,
          audioEngine: this.audioEngine,
          audioSettings: { ...this.audioSettings },
          overlaySettings: { ...this.overlaySettings },
        };

        let result;
        if (this.mode === 'experience') {
          const meta = CREATIVE_EXPERIENCES.find((e) => e.id === this.expSettings.experienceId);
          let expTextGrid: TextPortraitGrid | null = null;
          let expAsciiGrid: AsciiCellGrid | null = null;
          let expCustomDims: { width: number; height: number } | null = null;
          if ((this.expSettings.experienceId === 'krishna-divine-motion' || this.expSettings.experienceId === 'krishna-divine-journey') && this.imageEngine.hasSource()) {
            expCustomDims = this.getKrishnaOutputDims(aspect, bothAspects);
            const krishnaRender: AsciiRenderSettings = {
              ...this.renderSettings,
              characterSetId: 'blocks',
              colorMode: 'rgb',
              columns: 185,
              characterSize: 1.16,
              letterSpacing: 0.96,
              lineSpacing: 0.92,
              brightness: 10,
              contrast: 16,
              colorAccuracy: 1.25,
              gamma: 1.24,
              edgeBoost: 0.42,
              backgroundThreshold: 0.0,
              dithering: true,
            };
            expAsciiGrid = this.imageEngine.process(
              { ...this.transform, aspectRatio: aspect },
              krishnaRender,
              expCustomDims ?? undefined,
            );
          } else if (meta?.usesPortrait && this.imageEngine.hasSource()) {
            expTextGrid = aspect === this.transform.aspectRatio && this.currentTextGrid
              ? this.currentTextGrid
              : this.textEngine.generate(this.imageEngine, { ...this.transform, aspectRatio: aspect }, {
                  ...this.textSettings,
                  collection: this.expSettings.experienceId === 'sorry-portrait' ? 'sorry' : 'i-love-you',
                  languages: [...this.expSettings.languages],
                  customText: this.expSettings.customPhrase,
                  mixCustomWithCollection: Boolean(this.expSettings.customPhrase.trim()),
                });
          }
          result = await this.exportEngine.exportExperienceVideo(
            {
              ...this.expSettings,
              languages: [...this.expSettings.languages],
              ...(this.expSettings.krishnaMotion ? { krishnaMotion: { ...this.expSettings.krishnaMotion } } : {}),
            },
            { ...this.animSettings },
            { fps, bitrateMbps, aspectRatio: aspect, duration: this.animSettings.duration, includeAudio: this.audioEngine.hasAudio() },
            onProg,
            { ...expOpts, textPortraitGrid: expTextGrid, asciiGrid: expAsciiGrid, outputDims: expCustomDims },
          );
        } else if (this.mode === 'text') {
          const tGrid = aspect === this.transform.aspectRatio && this.currentTextGrid
            ? this.currentTextGrid
            : this.textEngine.generate(this.imageEngine, { ...this.transform, aspectRatio: aspect }, this.textSettings);
          result = await this.exportEngine.exportTextVideo(
            tGrid,
            { ...this.textSettings },
            { ...this.animSettings },
            { fps, bitrateMbps, aspectRatio: aspect, duration: this.animSettings.duration, includeAudio: this.audioEngine.hasAudio() },
            onProg,
            expOpts,
          );
        } else {
          const targetGrid = aspect === this.transform.aspectRatio && this.currentGrid
            ? this.currentGrid
            : this.imageEngine.process({ ...this.transform, aspectRatio: aspect }, this.renderSettings);
          result = await this.exportEngine.exportVideo(
            targetGrid,
            { ...this.animSettings },
            { fps, bitrateMbps, aspectRatio: aspect, duration: this.animSettings.duration, includeAudio: this.audioEngine.hasAudio() },
            this.previewEngine.getBackend(),
            onProg,
            expOpts,
          );
        }

        triggerDownload(result.blob, result.fileName);
        exportedNames.push(result.fileName);
      }

      if (targets.length === 2) {
        this.showToast(`Exported both 9:16 & 16:9 MP4s (${exportedNames.join(' + ')}).`);
      } else {
        this.showToast(`Downloaded ${exportedNames[0]}.`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Video export failed.';
      this.showToast(msg, !msg.includes('cancelled'));
    } finally {
      this.isExporting = false;
      exportBtn.disabled = false;
      exportBothBtn.disabled = false;
      cancelBtn.hidden = true;
    }
  }

  private showToast(message: string, isError = false): void {
    this.statusToast.textContent = message;
    this.statusToast.classList.toggle('error', isError);
    this.statusToast.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.statusToast.hidden = true;
    }, 4200);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new PixelRevealApp();
});
