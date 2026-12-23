import type { GlowQuality, TextPortraitGrid, TextWordState } from '../types.ts';

export interface TextBrushRevealOptions {
  /** Normalized monochrome -> sampled colour sweep progress [0..1] (undefined = use state colors). */
  baseColorMix?: number;
  /** Optional interactive pointer reveal circle (normalized [0..1] coords). */
  hoverPoint?: { x: number; y: number; radius: number } | null;
  /** Tint RGB [0..1] for monochrome ink or romantic accent glow. */
  accentRgb?: [number, number, number];
  /** Set true during static PNG snapshot / offline MP4 export to enable heavier supersampling. */
  isExport?: boolean;
}

/**
 * High-Performance Pure Typographic Canvas2D Renderer.
 *
 * Uses native OS HarfBuzz/DirectWrite Unicode shaping (Hindi, Sanskrit, Bengali,
 * Tamil, Telugu, Arabic RTL, Japanese, Korean). Eliminates per-glyph `ctx.shadowBlur`
 * software Gaussian blurs during live playback so thousands of tokens run smoothly
 * at 60 FPS, while reserving full 2× supersampling for static PNG/MP4 exports or
 * light word counts.
 *
 * Accepts ONLY `TextPortraitGrid` + `TextWordState` — NEVER photographic textures.
 */
export class TextPortraitRenderer {
  public readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private ssCanvas: HTMLCanvasElement | null = null;
  private ssCtx: CanvasRenderingContext2D | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Could not initialize 2D context for TextPortraitRenderer.');
    }
    this.ctx = ctx;
  }

  public resize(width: number, height: number): void {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  public clear(hex = '#05070d'): void {
    const ctx = this.ctx;
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private getSupersampleTarget(w: number, h: number, scale: number): { ctx: CanvasRenderingContext2D; tw: number; th: number; canvas: HTMLCanvasElement } {
    const maxDim = 2160;
    const effScale = Math.min(scale, maxDim / Math.max(w, h));
    const tw = Math.max(w, Math.round(w * effScale));
    const th = Math.max(h, Math.round(h * effScale));
    if (!this.ssCanvas || !this.ssCtx) {
      this.ssCanvas = document.createElement('canvas');
      this.ssCtx = this.ssCanvas.getContext('2d', { alpha: false });
    }
    if (this.ssCanvas.width !== tw || this.ssCanvas.height !== th) {
      this.ssCanvas.width = tw;
      this.ssCanvas.height = th;
    }
    return { ctx: this.ssCtx!, tw, th, canvas: this.ssCanvas };
  }

  public render(
    grid: TextPortraitGrid,
    state: TextWordState,
    glowIntensity: number,
    glowQuality: GlowQuality = 'fast',
    brush?: TextBrushRevealOptions,
  ): void {
    const dstW = this.canvas.width;
    const dstH = this.canvas.height;
    const count = Math.min(state.count, grid.words.length);
    const isExport = Boolean(brush?.isExport);

    // Live preview stays silky-smooth at native resolution; full 2× supersampling runs
    // on offline PNG/MP4 exports or lighter word counts (< 1800 tokens).
    const useSS = Boolean(
      grid.supersampling &&
      glowQuality !== 'off' &&
      (isExport || (glowQuality === 'high' && count <= 1800)) &&
      dstW <= 1920 &&
      dstH <= 1920,
    );
    const ssScale = useSS ? (isExport && glowQuality === 'high' ? 1.5 : 1.35) : 1.0;

    let ctx = this.ctx;
    let w = dstW;
    let h = dstH;
    let ssCanvas: HTMLCanvasElement | null = null;

    if (useSS) {
      const ss = this.getSupersampleTarget(dstW, dstH, ssScale);
      ctx = ss.ctx;
      w = ss.tw;
      h = ss.th;
      ssCanvas = ss.canvas;
    }

    const scaleRatio = h / Math.max(1, grid.outputHeight);

    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.fillStyle = grid.bgHex;
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const basePx = grid.baseFontPx * scaleRatio;
    const defaultWeight = grid.fontWeight ?? 700;
    const defaultSpacing = grid.letterSpacing ?? 0;
    const hasLetterSpacing = defaultSpacing !== 0 && 'letterSpacing' in ctx;
    const hasHover = Boolean(brush?.hoverPoint);
    const hover = brush?.hoverPoint ?? null;
    const hoverAspect = h / Math.max(1, w);
    const hoverInvR = hover ? 1 / Math.max(0.05, hover.radius) : 0;
    const baseMix = brush?.baseColorMix;
    const hasBaseMix = baseMix !== undefined;
    const accent = brush?.accentRgb ?? [1, 0.35, 0.55];

    let currentFont = '';
    let currentDir: CanvasDirection = 'ltr';
    let currentSpacing = '';
    let currentAlpha = -1;

    // Fast path: NO `ctx.shadowBlur` inside the word loop — luminance boost delivers crisp
    // luminous typography at 60 FPS without disabling Chromium's GPU glyph atlas cache!
    const lumGlowMul = glowQuality === 'off' ? 0 : glowIntensity * (glowQuality === 'high' ? 0.36 : 0.24);

    for (let i = 0; i < count; i++) {
      const word = grid.words[i];
      const baseAlpha = state.alpha[i] * (word.alpha ?? 1);
      if (baseAlpha <= 0.025) continue;

      const fontPx = Math.max(5, (basePx * state.scale[i] + 0.5) | 0);
      const weight = word.weight ?? defaultWeight;
      const fontStr = `${weight} ${fontPx}px ${grid.fontFamily}`;
      if (fontStr !== currentFont) {
        ctx.font = fontStr;
        currentFont = fontStr;
      }

      if (hasLetterSpacing) {
        const spEm = word.letterSpacing ?? defaultSpacing;
        const spStr = spEm !== 0 ? `${(spEm * fontPx).toFixed(1)}px` : '0px';
        if (spStr !== currentSpacing) {
          (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = spStr;
          currentSpacing = spStr;
        }
      }

      const desiredDir: CanvasDirection = word.rtl ? 'rtl' : 'ltr';
      if (desiredDir !== currentDir) {
        ctx.direction = desiredDir;
        currentDir = desiredDir;
      }

      let rr = state.r[i];
      let gg = state.g[i];
      let bb = state.b[i];
      let extraGlow = 0;

      if (hasBaseMix || hasHover) {
        let reveal = hasBaseMix ? baseMix! : 1;
        if (hover) {
          const dx = state.x[i] - hover.x;
          const dy = (state.y[i] - hover.y) * hoverAspect;
          const brushAmt = Math.max(0, 1 - Math.hypot(dx, dy) * hoverInvR);
          const smooth = brushAmt * brushAmt * (3 - 2 * brushAmt);
          if (smooth > reveal) reveal = smooth;
          extraGlow = brushAmt * 0.7;
        }
        if (reveal < 0.995 || extraGlow > 0.01) {
          const mono = 0.24 + word.lum * 0.72;
          rr = mono * (1 - reveal) + rr * reveal + extraGlow * accent[0] * 0.22;
          gg = mono * (1 - reveal) + gg * reveal + extraGlow * accent[1] * 0.22;
          bb = mono * (1 - reveal) + bb * reveal + extraGlow * accent[2] * 0.22;
        }
      }

      const glow = state.glow[i] + extraGlow;
      const boost = 1 + Math.max(0, glow - 0.18) * lumGlowMul;
      const r = Math.min(255, (rr * 255 * boost) | 0);
      const g = Math.min(255, (gg * 255 * boost) | 0);
      const b = Math.min(255, (bb * 255 * boost) | 0);

      // Quantize alpha slightly to minimize Canvas2D state churn.
      const qa = Math.min(1, ((baseAlpha * 25 + 0.5) | 0) / 25);
      if (qa !== currentAlpha) {
        ctx.globalAlpha = qa;
        currentAlpha = qa;
      }

      const px = (state.x[i] * w + 0.5) | 0;
      const py = (state.y[i] * h + 0.5) | 0;
      const rot = state.rot[i];

      ctx.fillStyle = `rgb(${r},${g},${b})`;
      if (rot > 0.01 || rot < -0.01) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        ctx.fillText(word.text, 0, 0);
        ctx.restore();
      } else {
        ctx.fillText(word.text, px, py);
      }
    }

    ctx.globalAlpha = 1;
    if (currentDir !== 'ltr') ctx.direction = 'ltr';
    if (hasLetterSpacing) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';
    }

    if (ssCanvas) {
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.imageSmoothingQuality = 'high';
      this.ctx.drawImage(ssCanvas, 0, 0, dstW, dstH);
    }
  }
}
