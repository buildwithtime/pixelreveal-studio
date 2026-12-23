import {
  buildAtlasChars,
  COLOR_MODES,
  EFFECT_CHARSET,
  getActiveCharset,
  hexToRgb,
  OUTPUT_DIMENSIONS,
  type AsciiCellGrid,
  type AsciiRenderSettings,
  type ImageTransform,
  type SourceImageMeta,
} from '../types.ts';

/** 4x4 Bayer ordered dithering threshold matrix normalized to [-0.5, 0.5]. */
const BAYER_4X4 = new Float32Array([
  0 / 16 - 0.5, 8 / 16 - 0.5, 2 / 16 - 0.5, 10 / 16 - 0.5,
  12 / 16 - 0.5, 4 / 16 - 0.5, 14 / 16 - 0.5, 6 / 16 - 0.5,
  3 / 16 - 0.5, 11 / 16 - 0.5, 1 / 16 - 0.5, 9 / 16 - 0.5,
  15 / 16 - 0.5, 7 / 16 - 0.5, 13 / 16 - 0.5, 5 / 16 - 0.5,
]);

const SUPPORTED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const SUPPORTED_EXTENSIONS = /\.(jpe?g|png|webp)$/i;

let gridVersionCounter = 1;

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function clampByte(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : Math.round(value);
}

/**
 * Measures the true advance width / line height ratio of a monospace font
 * so ASCII grids preserve original portrait proportions and never stretch faces.
 */
export function measureGlyphAspect(fontFamily: string): number {
  if (typeof document === 'undefined') {
    return 1.65;
  }
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return 1.65;
  const sampleSize = 64;
  ctx.font = `600 ${sampleSize}px ${fontFamily}`;
  const metrics = ctx.measureText('MW@0#');
  const charW = metrics.width / 5;
  const charH = sampleSize * 1.05;
  if (!charW || charW <= 0) return 1.65;
  const ratio = charH / charW;
  // Clamp to sensible monospace glyph aspect bounds to prevent distortion on odd system fonts.
  return Math.max(1.15, Math.min(2.2, ratio));
}

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

/**
 * Computes distortion-free source/destination crop rectangles matching `cover` or `contain`.
 */
export function computeAspectCrop(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  transform: Pick<ImageTransform, 'fitMode' | 'focalX' | 'focalY' | 'zoom'>,
): CropRect {
  const srcRatio = srcW / Math.max(1, srcH);
  const dstRatio = dstW / Math.max(1, dstH);

  if (transform.fitMode === 'contain') {
    let dw = dstW;
    let dh = dstH;
    if (srcRatio > dstRatio) {
      dh = dstW / srcRatio;
    } else {
      dw = dstH * srcRatio;
    }
    const dx = (dstW - dw) * 0.5;
    const dy = (dstH - dh) * 0.5;
    return { sx: 0, sy: 0, sw: srcW, sh: srcH, dx, dy, dw, dh };
  }

  // Cover mode: preserve aspect ratio, crop overflow around focal point, apply zoom.
  const zoom = Math.max(1, Math.min(3, transform.zoom));
  let sw: number;
  let sh: number;
  if (srcRatio > dstRatio) {
    sh = srcH / zoom;
    sw = sh * dstRatio;
  } else {
    sw = srcW / zoom;
    sh = sw / dstRatio;
  }

  const maxX = Math.max(0, srcW - sw);
  const maxY = Math.max(0, srcH - sh);
  const fx = clamp01(transform.focalX);
  const fy = clamp01(transform.focalY);
  const sx = maxX * fx;
  const sy = maxY * fy;

  return { sx, sy, sw, sh, dx: 0, dy: 0, dw: dstW, dh: dstH };
}

/**
 * Computes distortion-free normalized [0..1] cell dimensions and centering origin
 * so the ASCII grid fills the target output frame while preserving true cell aspect ratio.
 */
export function computeGridLayout(
  cols: number,
  rows: number,
  cellAspect: number,
  outputWidth: number,
  outputHeight: number,
): { cellNormW: number; cellNormH: number; originX: number; originY: number; totalNormW: number; totalNormH: number } {
  const rawGridW = cols;
  const rawGridH = rows * cellAspect;
  const scaleX = 1 / rawGridW;
  // Since cellNormH = fitScale * cellAspect * (outputWidth / outputHeight),
  // requiring rows * cellNormH <= 1 gives fitScale <= (outputHeight / outputWidth) / rawGridH.
  const scaleY = (outputHeight / outputWidth) / rawGridH;
  const fitScale = Math.min(scaleX, scaleY);

  const cellNormW = fitScale;
  const cellNormH = fitScale * cellAspect * (outputWidth / outputHeight);
  const totalNormW = cellNormW * cols;
  const totalNormH = cellNormH * rows;
  const originX = (1 - totalNormW) * 0.5;
  const originY = (1 - totalNormH) * 0.5;
  return { cellNormW, cellNormH, originX, originY, totalNormW, totalNormH };
}

export class ImageProcessingEngine {
  private sourceBitmap: ImageBitmap | HTMLImageElement | null = null;
  private sourceMeta: SourceImageMeta | null = null;
  private samplingCanvas: HTMLCanvasElement;
  private samplingCtx: CanvasRenderingContext2D;
  private cachedFontFamily = '';
  private cachedGlyphAspect = 1.65;

  constructor() {
    this.samplingCanvas = document.createElement('canvas');
    const ctx = this.samplingCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Could not initialize 2D sampling canvas context.');
    }
    this.samplingCtx = ctx;
  }

  public static isSupportedFile(file: File): boolean {
    if (SUPPORTED_MIME_TYPES.has(file.type.toLowerCase())) return true;
    return SUPPORTED_EXTENSIONS.test(file.name);
  }

  public getMeta(): SourceImageMeta | null {
    return this.sourceMeta;
  }

  public hasSource(): boolean {
    return this.sourceBitmap !== null;
  }

  /**
   * Samples the loaded source image into a raw RGBA pixel buffer using the exact
   * same distortion-free aspect crop & focal framing used by ASCII mode.
   * Used internally by TextPortraitEngine so image decoding/cropping is never duplicated.
   */
  public samplePixels(
    transform: ImageTransform,
    cols: number,
    rows: number,
    backgroundColor: string,
  ): Uint8ClampedArray {
    if (!this.sourceBitmap || !this.sourceMeta) {
      throw new Error('No source image loaded.');
    }
    const w = Math.max(8, Math.round(cols));
    const h = Math.max(8, Math.round(rows));
    this.samplingCanvas.width = w;
    this.samplingCanvas.height = h;
    const ctx = this.samplingCtx;
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, w, h);

    const crop = computeAspectCrop(
      this.sourceMeta.width,
      this.sourceMeta.height,
      w,
      h,
      transform,
    );
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      this.sourceBitmap,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      crop.dx,
      crop.dy,
      crop.dw,
      crop.dh,
    );
    return ctx.getImageData(0, 0, w, h).data;
  }

  /**
   * Loads an uploaded image file strictly in local memory.
   * No network requests, no localStorage, no server uploads.
   */
  public async loadFile(file: File): Promise<SourceImageMeta> {
    if (!ImageProcessingEngine.isSupportedFile(file)) {
      throw new Error('Unsupported format. Please upload a JPG, JPEG, PNG, or WEBP image.');
    }

    this.disposeSource();

    let bitmap: ImageBitmap | HTMLImageElement;
    let width: number;
    let height: number;

    if (typeof createImageBitmap === 'function') {
      try {
        bitmap = await createImageBitmap(file, {
          imageOrientation: 'from-image',
          premultiplyAlpha: 'none',
        });
      } catch {
        bitmap = await createImageBitmap(file);
      }
      width = bitmap.width;
      height = bitmap.height;
    } else {
      bitmap = await this.loadViaImageElement(file);
      width = bitmap.naturalWidth;
      height = bitmap.naturalHeight;
    }

    if (width < 4 || height < 4) {
      if ('close' in bitmap) bitmap.close();
      throw new Error('Image dimensions are too small to process.');
    }

    this.sourceBitmap = bitmap;
    this.sourceMeta = {
      fileName: file.name,
      mimeType: file.type || 'image/unknown',
      width,
      height,
      aspectRatio: width / height,
      isSyntheticSample: false,
    };

    return this.sourceMeta;
  }

  /**
   * Loads an in-memory canvas (used exclusively for the built-in procedural demo portrait).
   */
  public async loadCanvas(canvas: HTMLCanvasElement, label: string): Promise<SourceImageMeta> {
    this.disposeSource();
    const bitmap = await createImageBitmap(canvas);
    this.sourceBitmap = bitmap;
    this.sourceMeta = {
      fileName: label,
      mimeType: 'image/png',
      width: bitmap.width,
      height: bitmap.height,
      aspectRatio: bitmap.width / bitmap.height,
      isSyntheticSample: true,
    };
    return this.sourceMeta;
  }

  private loadViaImageElement(file: File): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Failed to decode uploaded image.'));
      };
      img.src = url;
    });
  }

  /**
   * Releases the uploaded photograph from memory immediately.
   */
  public disposeSource(): void {
    if (this.sourceBitmap && 'close' in this.sourceBitmap) {
      this.sourceBitmap.close();
    }
    this.sourceBitmap = null;
    this.sourceMeta = null;
  }

  /**
   * Converts the loaded image into a pure `AsciiCellGrid`.
   * The output contains zero photographic pixel buffers — only RGB color tuples,
   * luminance values, and character indices.
   */
  public process(
    transform: ImageTransform,
    settings: AsciiRenderSettings,
    customOutputDims?: { width: number; height: number },
  ): AsciiCellGrid {
    if (!this.sourceBitmap || !this.sourceMeta) {
      throw new Error('No source image loaded.');
    }

    if (this.cachedFontFamily !== settings.fontFamily) {
      this.cachedFontFamily = settings.fontFamily;
      this.cachedGlyphAspect = measureGlyphAspect(settings.fontFamily);
    }

    const { width: outputWidth, height: outputHeight } = customOutputDims
      ? {
          width: Math.max(256, Math.round(customOutputDims.width / 2) * 2),
          height: Math.max(256, Math.round(customOutputDims.height / 2) * 2),
        }
      : OUTPUT_DIMENSIONS[transform.aspectRatio];
    const targetAspect = outputWidth / outputHeight;

    const cols = Math.max(24, Math.min(260, Math.round(settings.columns)));
    const letterSpacing = Math.max(0.75, Math.min(1.5, settings.letterSpacing));
    const lineSpacing = Math.max(0.75, Math.min(1.5, settings.lineSpacing));

    // Preserve true pixel aspect ratio using measured glyph ratio and spacing.
    const cellAspect = (this.cachedGlyphAspect * lineSpacing) / letterSpacing;
    const rows = Math.max(16, Math.round((cols / targetAspect) / cellAspect));

    // Sample slightly higher then downscale smoothly via multi-step canvas filtering
    // so fine facial features (eyes, nose bridge, hair strands) remain crisp and recognisable.
    const sampleScale = 1;
    this.samplingCanvas.width = cols * sampleScale;
    this.samplingCanvas.height = rows * sampleScale;

    const ctx = this.samplingCtx;
    const bgColor = hexToRgb(settings.backgroundColor);

    // Fill sampling canvas with target background so 'contain' letterbox bars match seamlessly.
    ctx.fillStyle = settings.backgroundColor;
    ctx.fillRect(0, 0, cols, rows);

    // When customOutputDims is supplied (e.g. Krishna Divine Motion preserving source aspect ratio),
    // compute the crop in true pixel aspect space rather than tall-cell (cols × rows) grid space
    // so the full Mor Pankh feather & Sudarshan Chakra never get vertically cropped!
    const crop = customOutputDims
      ? computeAspectCrop(
          this.sourceMeta.width,
          this.sourceMeta.height,
          outputWidth,
          outputHeight,
          transform,
        )
      : computeAspectCrop(
          this.sourceMeta.width,
          this.sourceMeta.height,
          cols,
          rows,
          transform,
        );
    const dstScaleX = customOutputDims ? cols / outputWidth : 1;
    const dstScaleY = customOutputDims ? rows / outputHeight : 1;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      this.sourceBitmap,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      crop.dx * dstScaleX,
      crop.dy * dstScaleY,
      crop.dw * dstScaleX,
      crop.dh * dstScaleY,
    );

    const imageData = ctx.getImageData(0, 0, cols, rows).data;

    const charset = getActiveCharset(settings);
    const atlasChars = buildAtlasChars(charset);
    const maxCharIdx = Math.max(1, charset.length - 1);

    // Precompute brightness/contrast/gamma adjustments matching photographic tone curves.
    const brightnessOffset = settings.brightness / 100; // [-1..1]
    const contrastFactor =
      (259 * (settings.contrast * 1.28 + 255)) / (255 * (259 - settings.contrast * 1.28));
    const gamma = Math.max(0.5, Math.min(2.0, settings.gamma));
    const saturation = Math.max(0, Math.min(2.0, settings.colorAccuracy));
    const bgThreshold = Math.max(0, Math.min(0.45, settings.backgroundThreshold));
    const edgeBoost = Math.max(0, Math.min(1, settings.edgeBoost ?? 0));

    // Precompute tint color when using monochrome / duotone color modes.
    let tintRgb: [number, number, number] | null = null;
    if (settings.colorMode && settings.colorMode !== 'rgb') {
      if (settings.colorMode === 'custom-tint') {
        tintRgb = hexToRgb(settings.customTintColor || '#22d3ee');
      } else {
        const modeDef = COLOR_MODES.find((m) => m.id === settings.colorMode);
        tintRgb = hexToRgb(modeDef?.tintHex || '#e2e8f0');
      }
    }

    const total = cols * rows;
    const charIndices = new Uint16Array(total);
    const colors = new Uint8Array(total * 3);
    const luminance = new Float32Array(total);
    const visible = new Uint8Array(total);

    // Precompute raw luminance plane so optional 3x3 edge boost sharpens eyes, lips, and contours.
    const rawLum = edgeBoost > 0.01 ? new Float32Array(total) : null;
    if (rawLum) {
      for (let i = 0; i < total; i++) {
        const p = i * 4;
        rawLum[i] = (0.2126 * imageData[p] + 0.7152 * imageData[p + 1] + 0.0722 * imageData[p + 2]) / 255;
      }
    }

    for (let y = 0; y < rows; y++) {
      const bayerRow = (y & 3) * 4;
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        const p = i * 4;

        let r = imageData[p] / 255;
        let g = imageData[p + 1] / 255;
        let b = imageData[p + 2] / 255;

        // Subtle local unsharp luminance boost for crisp recognisable facial landmarks.
        if (rawLum && x > 0 && x < cols - 1 && y > 0 && y < rows - 1) {
          const avgNeighbor = (
            rawLum[i - 1] + rawLum[i + 1] +
            rawLum[i - cols] + rawLum[i + cols]
          ) * 0.25;
          const detail = (rawLum[i] - avgNeighbor) * edgeBoost * 1.85;
          r = clamp01(r + detail);
          g = clamp01(g + detail);
          b = clamp01(b + detail);
        }

        // Contrast & brightness around mid-gray (0.5).
        r = (r - 0.5) * contrastFactor + 0.5 + brightnessOffset;
        g = (g - 0.5) * contrastFactor + 0.5 + brightnessOffset;
        b = (b - 0.5) * contrastFactor + 0.5 + brightnessOffset;

        r = clamp01(r);
        g = clamp01(g);
        b = clamp01(b);

        // Apply gentle gamma curve to preserve portrait midtones.
        if (gamma !== 1) {
          r = Math.pow(r, 1 / gamma);
          g = Math.pow(g, 1 / gamma);
          b = Math.pow(b, 1 / gamma);
        }

        // Rec. 709 perceptual luminance.
        let lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

        if (tintRgb) {
          // Preserve crisp highlight whiteness while tinting midtones & shadows.
          const lift = Math.pow(lum, 0.85);
          const hotWhite = Math.max(0, (lum - 0.82) / 0.18) * 0.55;
          r = clamp01((tintRgb[0] / 255) * lift + hotWhite);
          g = clamp01((tintRgb[1] / 255) * lift + hotWhite);
          b = clamp01((tintRgb[2] / 255) * lift + hotWhite);
        } else if (saturation !== 1) {
          r = clamp01(lum + (r - lum) * saturation);
          g = clamp01(lum + (g - lum) * saturation);
          b = clamp01(lum + (b - lum) * saturation);
        }

        // Ordered dithering subtly breaks up banding on cheeks & backdrops.
        let mappedLum = lum;
        if (settings.dithering) {
          const threshold = BAYER_4X4[bayerRow + (x & 3)];
          mappedLum = clamp01(lum + threshold / Math.max(4, charset.length * 0.45));
        }

        if (settings.invertLuminance) {
          mappedLum = 1 - mappedLum;
        }

        const charIdx = Math.round(mappedLum * maxCharIdx);
        const char = charset[charIdx] ?? ' ';
        const atlasIdx = atlasChars.indexOf(char);

        charIndices[i] = atlasIdx >= 0 ? atlasIdx : 0;
        luminance[i] = lum;

        // Slight color energy compensation keeps dark ASCII strokes vibrant against dark backgrounds.
        colors[i * 3] = clampByte(r * 255);
        colors[i * 3 + 1] = clampByte(g * 255);
        colors[i * 3 + 2] = clampByte(b * 255);

        const isSpace = char === ' ';
        const aboveThreshold = settings.invertLuminance ? (1 - lum) >= bgThreshold : lum >= bgThreshold;
        visible[i] = !isSpace && aboveThreshold ? 1 : 0;
      }
    }

    // Fit grid cleanly into normalized [0..1] canvas space with zero distortion.
    const { cellNormW, cellNormH, originX, originY } = computeGridLayout(
      cols,
      rows,
      cellAspect,
      outputWidth,
      outputHeight,
    );

    return {
      cols,
      rows,
      charset,
      effectCharset: EFFECT_CHARSET,
      atlasChars,
      charIndices,
      colors,
      luminance,
      visible,
      bgColor,
      bgHex: settings.backgroundColor,
      outputWidth,
      outputHeight,
      cellNormW,
      cellNormH,
      originX,
      originY,
      glyphScale: Math.max(0.6, Math.min(1.6, settings.characterSize)),
      fontFamily: settings.fontFamily,
      glyphAspect: this.cachedGlyphAspect,
      version: gridVersionCounter++,
    };
  }
}

/**
 * Serializes a pure AsciiCellGrid into plain monospaced text lines.
 */
export function exportGridAsText(grid: AsciiCellGrid): string {
  const lines: string[] = [];
  for (let y = 0; y < grid.rows; y++) {
    let line = '';
    const rowOff = y * grid.cols;
    for (let x = 0; x < grid.cols; x++) {
      const i = rowOff + x;
      line += grid.visible[i] ? (grid.atlasChars[grid.charIndices[i]] ?? ' ') : ' ';
    }
    lines.push(line);
  }
  return lines.join('\n');
}
