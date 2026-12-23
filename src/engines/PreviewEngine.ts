import { renderCreativeExperience } from '../experiences/registry';
import {
  OUTPUT_DIMENSIONS,
  type AnimationSettings,
  type AsciiCellGrid,
  type AspectRatioMode,
  type ExperienceSettings,
  type GlowQuality,
  type RenderBackend,
  type StudioMode,
  type TextPortraitGrid,
  type TextPortraitSettings,
  type TitleOverlaySettings,
} from '../types';
import { drawTitleOverlay } from '../utils/titleOverlay';
import { AnimationEngine } from './AnimationEngine';
import { createAsciiRenderer, type AsciiRenderer } from './AsciiRenderer';
import { TextPortraitAnimationEngine } from './TextPortraitAnimationEngine';
import { TextPortraitRenderer } from './TextPortraitRenderer';

export interface PreviewStats {
  backend: RenderBackend;
  fallbackReason?: string;
  fps: number;
  renderMs: number;
  visibleGlyphs: number;
  totalInstances: number;
  progress: number;
  currentTime: number;
  duration: number;
  playing: boolean;
}

export class PreviewEngine {
  private canvas: HTMLCanvasElement;
  private textCanvas: HTMLCanvasElement | null = null;
  private textRenderer: TextPortraitRenderer | null = null;
  private experienceCanvas: HTMLCanvasElement | null = null;
  private experienceCtx: CanvasRenderingContext2D | null = null;
  private experienceSettings: ExperienceSettings | null = null;
  private experienceAspect: AspectRatioMode = '9:16';
  private experienceCustomDims: { width: number; height: number } | null = null;
  private experienceAsciiGrid: AsciiCellGrid | null = null;
  private hoverPoint: { x: number; y: number; radius: number } | null = null;
  private textAnimEngine = new TextPortraitAnimationEngine();
  private mode: StudioMode = 'ascii';
  private textGrid: TextPortraitGrid | null = null;
  private textSettings: TextPortraitSettings | null = null;
  private renderer: AsciiRenderer;
  private animationEngine: AnimationEngine;
  private grid: AsciiCellGrid | null = null;
  private animSettings: AnimationSettings;

  private playing = true;
  private loop = true;
  private progress = 0; // [0..1]
  private lastTimestamp = 0;
  private rafId = 0;

  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private lastRenderMs = 0;
  private glowQuality: GlowQuality = 'high';
  private overlayCanvas: HTMLCanvasElement | null = null;
  private overlaySettings: TitleOverlaySettings | null = null;
  private overlayDirty = false;
  private lastInstances = 0;
  private fallbackReason?: string;

  private onStats?: (stats: PreviewStats) => void;
  private onLoop?: () => void;
  private energyProvider?: (timeSec: number) => number;
  private lastStatsEmit = 0;

  constructor(
    canvas: HTMLCanvasElement,
    initialSettings: AnimationSettings,
    preferredBackend: RenderBackend = 'webgl2',
    onStats?: (stats: PreviewStats) => void,
    onLoop?: () => void,
    energyProvider?: (timeSec: number) => number,
  ) {
    this.canvas = canvas;
    this.animSettings = { ...initialSettings };
    this.animationEngine = new AnimationEngine();
    this.onStats = onStats;
    this.onLoop = onLoop;
    this.energyProvider = energyProvider;

    const created = createAsciiRenderer(canvas, preferredBackend);
    this.renderer = created.renderer;
    this.fallbackReason = created.fallbackReason;
  }

  public getBackend(): RenderBackend {
    return this.renderer.backend;
  }

  public getFallbackReason(): string | undefined {
    return this.fallbackReason;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public getProgress(): number {
    return this.progress;
  }

  public setGrid(grid: AsciiCellGrid): void {
    this.grid = grid;
    this.syncCanvasSize();
    this.renderer.prepareGrid(grid);
    this.renderCurrent();
  }

  public attachTextCanvas(textCanvas: HTMLCanvasElement): void {
    this.textCanvas = textCanvas;
    this.textRenderer = new TextPortraitRenderer(textCanvas);
    this.syncCanvasSize();
  }

  public attachExperienceCanvas(experienceCanvas: HTMLCanvasElement): void {
    this.experienceCanvas = experienceCanvas;
    this.experienceCtx = experienceCanvas.getContext('2d', { alpha: false });
    this.syncCanvasSize();
  }

  public setExperienceSettings(settings: ExperienceSettings, aspect: AspectRatioMode): void {
    this.experienceSettings = {
      ...settings,
      languages: [...settings.languages],
      ...(settings.krishnaMotion ? { krishnaMotion: { ...settings.krishnaMotion } } : {}),
    };
    this.experienceAspect = aspect;
    this.syncCanvasSize();
    this.renderCurrent();
    this.emitStats(true);
  }

  public setExperienceAsciiGrid(grid: AsciiCellGrid | null, customDims: { width: number; height: number } | null = null): void {
    this.experienceAsciiGrid = grid;
    this.experienceCustomDims = customDims;
    this.syncCanvasSize();
    this.renderCurrent();
  }

  public setHoverPoint(point: { x: number; y: number; radius: number } | null): void {
    this.hoverPoint = point;
    if (!this.playing && (this.mode === 'experience' || this.mode === 'text')) {
      this.renderCurrent();
    }
  }

  public setMode(mode: StudioMode): void {
    this.mode = mode;
    if (this.textCanvas) {
      this.textCanvas.hidden = mode !== 'text';
    }
    if (this.experienceCanvas) {
      this.experienceCanvas.hidden = mode !== 'experience';
    }
    this.canvas.hidden = mode !== 'ascii';
    this.syncCanvasSize();
    this.renderCurrent();
    this.emitStats(true);
  }

  public getMode(): StudioMode {
    return this.mode;
  }

  public setTextGrid(grid: TextPortraitGrid, settings: TextPortraitSettings): void {
    this.textGrid = grid;
    this.textSettings = { ...settings };
    this.syncCanvasSize();
    this.renderCurrent();
    this.emitStats(true);
  }

  public setTextSettings(settings: TextPortraitSettings): void {
    this.textSettings = { ...settings };
    this.renderCurrent();
  }

  public clearGrid(): void {
    this.grid = null;
    this.textGrid = null;
    this.experienceAsciiGrid = null;
    this.experienceCustomDims = null;
    this.playing = false;
    this.progress = 0;
    this.lastInstances = 0;
    this.renderer.clear();
    this.textRenderer?.clear();
    if (this.experienceCtx && this.experienceCanvas) {
      this.experienceCtx.fillStyle = '#05070d';
      this.experienceCtx.fillRect(0, 0, this.experienceCanvas.width, this.experienceCanvas.height);
    }
    if (this.overlayCanvas) {
      const ctx = this.overlayCanvas.getContext('2d');
      ctx?.clearRect(0, 0, this.overlayCanvas.width, this.overlayCanvas.height);
    }
    this.emitStats(true);
  }

  public setAnimationSettings(settings: AnimationSettings): void {
    this.animSettings = { ...settings };
    this.renderCurrent();
  }

  public setGlowQuality(quality: GlowQuality): void {
    this.glowQuality = quality;
    this.renderCurrent();
  }

  public setOverlay(overlayCanvas: HTMLCanvasElement, settings: TitleOverlaySettings): void {
    this.overlayCanvas = overlayCanvas;
    this.overlaySettings = { ...settings };
    this.overlayDirty = true;
    this.syncOverlaySize();
    this.renderOverlay();
  }

  private syncOverlaySize(): void {
    if (!this.overlayCanvas) return;
    const refCanvas = this.mode === 'text' && this.textCanvas
      ? this.textCanvas
      : this.mode === 'experience' && this.experienceCanvas
        ? this.experienceCanvas
        : this.canvas;
    if (this.overlayCanvas.width !== refCanvas.width || this.overlayCanvas.height !== refCanvas.height) {
      this.overlayCanvas.width = refCanvas.width;
      this.overlayCanvas.height = refCanvas.height;
    }
  }

  private renderOverlay(): void {
    if (!this.overlayCanvas) return;
    const isEnabled = Boolean(this.overlaySettings?.enabled);
    if (!isEnabled && !this.overlayDirty) return;
    const ctx = this.overlayCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, this.overlayCanvas.width, this.overlayCanvas.height);
    if (!isEnabled) {
      this.overlayDirty = false;
      return;
    }
    this.overlayDirty = true;
    const activeFont = this.mode === 'text'
      ? this.textGrid?.fontFamily
      : this.mode === 'experience'
        ? "'Segoe UI', system-ui, sans-serif"
        : this.grid?.fontFamily;
    if (!activeFont || !this.overlaySettings) return;
    drawTitleOverlay(
      ctx,
      this.overlayCanvas.width,
      this.overlayCanvas.height,
      this.progress,
      this.overlaySettings,
      activeFont,
      this.animSettings.exitDissolve,
    );
  }

  public setLoop(loop: boolean): void {
    this.loop = loop;
  }

  public setBackend(preferred: RenderBackend): { backend: RenderBackend; fallbackReason?: string } {
    if (this.renderer.backend === preferred) {
      return { backend: this.renderer.backend, fallbackReason: this.fallbackReason };
    }
    this.renderer.dispose();

    // Replace canvas node cleanly because a canvas locked to WebGL2 cannot switch to 2D (or vice versa).
    const parent = this.canvas.parentElement;
    const nextCanvas = this.canvas.cloneNode(false) as HTMLCanvasElement;
    if (parent) {
      parent.replaceChild(nextCanvas, this.canvas);
    }
    this.canvas = nextCanvas;

    const created = createAsciiRenderer(this.canvas, preferred);
    this.renderer = created.renderer;
    this.fallbackReason = created.fallbackReason;
    this.syncCanvasSize();
    if (this.grid) {
      this.renderer.prepareGrid(this.grid);
      this.renderCurrent();
    }
    this.emitStats(true);
    return { backend: this.renderer.backend, fallbackReason: this.fallbackReason };
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public syncCanvasSize(): void {
    const activeOut = this.mode === 'text'
      ? this.textGrid
      : this.mode === 'experience'
        ? this.experienceCustomDims
          ? { outputWidth: this.experienceCustomDims.width, outputHeight: this.experienceCustomDims.height }
          : { outputWidth: OUTPUT_DIMENSIONS[this.experienceAspect].width, outputHeight: OUTPUT_DIMENSIONS[this.experienceAspect].height }
        : this.grid;
    if (!activeOut) return;
    const refEl = this.mode === 'text' && this.textCanvas
      ? this.textCanvas
      : this.mode === 'experience' && this.experienceCanvas
        ? this.experienceCanvas
        : this.canvas;
    const rect = refEl.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetAspect = activeOut.outputWidth / activeOut.outputHeight;
    let w = Math.max(320, Math.round((rect.width || 450) * dpr));
    let h = Math.round(w / targetAspect);
    if (h > 1920) {
      h = 1920;
      w = Math.round(h * targetAspect);
    }
    if (w > 1920) {
      w = 1920;
      h = Math.round(w / targetAspect);
    }
    this.renderer.resize(w, h);
    this.textRenderer?.resize(w, h);
    if (this.experienceCanvas && (this.experienceCanvas.width !== w || this.experienceCanvas.height !== h)) {
      this.experienceCanvas.width = w;
      this.experienceCanvas.height = h;
    }
    this.syncOverlaySize();
  }

  public start(): void {
    if (this.rafId) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      this.rafId = requestAnimationFrame(tick);
      const dtSec = Math.min(0.1, Math.max(0, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;

      this.fpsAccum += dtSec;
      this.fpsFrames++;
      if (this.fpsAccum >= 0.4) {
        this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
        this.fpsAccum = 0;
        this.fpsFrames = 0;
      }

      const hasActive = this.mode === 'text'
        ? Boolean(this.textGrid)
        : this.mode === 'experience'
          ? Boolean(this.experienceSettings)
          : Boolean(this.grid);
      if (this.playing && hasActive) {
        const next = this.progress + dtSec / Math.max(1, this.animSettings.duration);
        if (next >= 1) {
          if (this.loop) {
            this.progress = next % 1;
            this.onLoop?.();
          } else {
            this.progress = 1;
            this.playing = false;
          }
        } else {
          this.progress = next;
        }
        this.renderCurrent();
      }

      if (now - this.lastStatsEmit > 60) {
        this.emitStats(false);
        this.lastStatsEmit = now;
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stop(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  public play(): void {
    if (this.progress >= 0.999) {
      this.progress = 0;
    }
    this.playing = true;
    this.lastTimestamp = performance.now();
    this.emitStats(true);
  }

  public pause(): void {
    this.playing = false;
    this.emitStats(true);
  }

  public togglePlay(): boolean {
    if (this.playing) this.pause();
    else this.play();
    return this.playing;
  }

  public restart(): void {
    this.progress = 0;
    this.playing = true;
    this.lastTimestamp = performance.now();
    this.renderCurrent();
    this.emitStats(true);
  }

  public seek(progress: number): void {
    this.progress = Math.max(0, Math.min(1, progress));
    this.renderCurrent();
    this.emitStats(true);
  }

  public renderCurrent(): void {
    const t0 = performance.now();
    const energy = this.energyProvider ? this.energyProvider(this.progress * this.animSettings.duration) : 0;
    const effectiveGlow = this.animSettings.glowIntensity * (1 + energy * 0.65);

    if (this.mode === 'experience') {
      if (!this.experienceSettings || !this.experienceCanvas || !this.experienceCtx) return;
      renderCreativeExperience({
        ctx: this.experienceCtx,
        width: this.experienceCanvas.width,
        height: this.experienceCanvas.height,
        t: this.progress,
        settings: this.experienceSettings,
        beatEnergy: energy,
        glowIntensity: this.animSettings.glowIntensity,
        quality: this.glowQuality,
        exitDissolve: this.animSettings.exitDissolve,
        textPortraitGrid: this.textGrid,
        asciiGrid: this.experienceAsciiGrid,
        hoverPoint: this.hoverPoint,
      });
      this.lastInstances = 1;
      this.renderOverlay();
      this.lastRenderMs = performance.now() - t0;
      return;
    }

    if (this.mode === 'text') {
      if (!this.textGrid || !this.textSettings || !this.textRenderer) return;
      const state = this.textAnimEngine.evaluate(
        this.progress,
        this.textGrid,
        this.textSettings.animPreset,
        this.textSettings.direction,
        this.animSettings,
      );
      this.lastInstances = state.count;
      this.textRenderer.render(this.textGrid, state, effectiveGlow, this.glowQuality);
      this.renderOverlay();
      this.lastRenderMs = performance.now() - t0;
      return;
    }

    if (!this.grid) return;
    const instances = this.animationEngine.evaluate(this.progress, this.grid, this.animSettings);
    this.lastInstances = instances.count;
    this.renderer.render(this.grid, instances, effectiveGlow, this.glowQuality);
    this.renderOverlay();
    this.lastRenderMs = performance.now() - t0;
  }

  /**
   * Captures a full export-resolution (1080×1920 or 1920×1080) pure ASCII or Text Portrait PNG snapshot
   * including any enabled monospace title overlay.
   */
  public captureHighResSnapshotBlob(): Promise<Blob> {
    if (this.mode === 'experience') {
      if (!this.experienceSettings) {
        return Promise.reject(new Error('No Creative Experience active to capture.'));
      }
      const dims = this.experienceCustomDims ?? OUTPUT_DIMENSIONS[this.experienceAspect];
      const offscreen = document.createElement('canvas');
      offscreen.width = dims.width;
      offscreen.height = dims.height;
      const ctx = offscreen.getContext('2d', { alpha: false })!;
      const energy = this.energyProvider ? this.energyProvider(this.progress * this.animSettings.duration) : 0;
      renderCreativeExperience({
        ctx,
        width: dims.width,
        height: dims.height,
        t: this.progress,
        settings: this.experienceSettings,
        beatEnergy: energy,
        glowIntensity: this.animSettings.glowIntensity,
        quality: this.glowQuality,
        exitDissolve: this.animSettings.exitDissolve,
        textPortraitGrid: this.textGrid,
        asciiGrid: this.experienceAsciiGrid,
        hoverPoint: null,
      });
      if (this.overlaySettings?.enabled) {
        drawTitleOverlay(
          ctx,
          dims.width,
          dims.height,
          this.progress,
          this.overlaySettings,
          "'Segoe UI', system-ui, sans-serif",
          this.animSettings.exitDissolve,
        );
      }
      return new Promise((resolve, reject) => {
        offscreen.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error('Failed to capture Creative Experience PNG.'))),
          'image/png',
          1.0,
        );
      });
    }

    if (this.mode === 'text') {
      if (!this.textGrid || !this.textSettings) {
        return Promise.reject(new Error('No Text Portrait grid available to capture.'));
      }
      const w = this.textGrid.outputWidth;
      const h = this.textGrid.outputHeight;
      const offscreen = document.createElement('canvas');
      offscreen.width = w;
      offscreen.height = h;
      const tRenderer = new TextPortraitRenderer(offscreen);
      const state = this.textAnimEngine.evaluate(
        this.progress,
        this.textGrid,
        this.textSettings.animPreset,
        this.textSettings.direction,
        this.animSettings,
      );
      const energy = this.energyProvider ? this.energyProvider(this.progress * this.animSettings.duration) : 0;
      const effectiveGlow = this.animSettings.glowIntensity * (1 + energy * 0.65);
      tRenderer.render(this.textGrid, state, effectiveGlow, this.glowQuality, { isExport: true });

      if (this.overlaySettings?.enabled) {
        const ctx = offscreen.getContext('2d')!;
        drawTitleOverlay(
          ctx,
          w,
          h,
          this.progress,
          this.overlaySettings,
          this.textGrid.fontFamily,
          this.animSettings.exitDissolve,
        );
      }
      return new Promise((resolve, reject) => {
        offscreen.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error('Failed to capture high-res Text Portrait PNG.'))),
          'image/png',
          1.0,
        );
      });
    }

    if (!this.grid) {
      return Promise.reject(new Error('No ASCII grid available to capture.'));
    }
    const w = this.grid.outputWidth;
    const h = this.grid.outputHeight;
    const offscreen = document.createElement('canvas');
    offscreen.width = w;
    offscreen.height = h;
    const { renderer } = createAsciiRenderer(offscreen, this.renderer.backend);
    renderer.resize(w, h);
    renderer.prepareGrid(this.grid);
    const instances = this.animationEngine.evaluate(this.progress, this.grid, this.animSettings);
    const energy = this.energyProvider ? this.energyProvider(this.progress * this.animSettings.duration) : 0;
    const effectiveGlow = this.animSettings.glowIntensity * (1 + energy * 0.65);
    renderer.render(this.grid, instances, effectiveGlow, this.glowQuality);

    let target: HTMLCanvasElement = offscreen;
    if (this.overlaySettings?.enabled) {
      const comp = document.createElement('canvas');
      comp.width = w;
      comp.height = h;
      const ctx = comp.getContext('2d')!;
      ctx.drawImage(offscreen, 0, 0);
      drawTitleOverlay(
        ctx,
        w,
        h,
        this.progress,
        this.overlaySettings,
        this.grid.fontFamily,
        this.animSettings.exitDissolve,
      );
      target = comp;
    }

    return new Promise((resolve, reject) => {
      target.toBlob(
        (blob) => {
          renderer.dispose();
          if (blob) resolve(blob);
          else reject(new Error('Failed to capture high-res ASCII PNG snapshot.'));
        },
        'image/png',
        1.0,
      );
    });
  }

  public captureSnapshotBlob(): Promise<Blob> {
    this.renderCurrent();
    return new Promise((resolve, reject) => {
      this.canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Failed to capture ASCII preview snapshot.'));
        },
        'image/png',
        1.0,
      );
    });
  }

  private emitStats(force: boolean): void {
    if (!this.onStats) return;
    if (!force && !this.grid) return;

    let visibleGlyphs = 0;
    if (this.grid) {
      for (let i = 0; i < this.grid.visible.length; i++) {
        if (this.grid.visible[i]) visibleGlyphs++;
      }
    }

    this.onStats({
      backend: this.renderer.backend,
      fallbackReason: this.fallbackReason,
      fps: this.currentFps,
      renderMs: this.lastRenderMs,
      visibleGlyphs,
      totalInstances: this.lastInstances,
      progress: this.progress,
      currentTime: this.progress * this.animSettings.duration,
      duration: this.animSettings.duration,
      playing: this.playing,
    });
  }

  public dispose(): void {
    this.stop();
    this.renderer.dispose();
  }
}
