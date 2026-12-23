import { DEFAULT_KRISHNA_MOTION, type AsciiCellGrid, type KrishnaMotionSettings } from '../types.ts';
import { drawRadialGlow, fillVerticalGradient } from './projection.ts';
import { clamp01, hash1, type CreativeExperienceContext } from './types.ts';

/**
 * Normalized reference-image geometry for the two independently animated elements:
 * - Measured directly from the 1280×1024 (5:4) reference composition.
 * - Strictly excludes Krishna's face, crown jewel, tilak, hair, jewellery, hand, ring, arm, and clothing.
 */
export interface KrishnaMotionRegions {
  feather: {
    anchorX: number;
    anchorY: number;
    cx: number;
    cy: number;
    rx: number;
    ry: number;
  };
  chakra: {
    cx: number;
    cy: number;
    rx: number;
    ry: number;
    tilt: number;
  };
}

export const DEFAULT_KRISHNA_REGIONS: KrishnaMotionRegions = {
  feather: {
    anchorX: 0.458,
    anchorY: 0.252,
    cx: 0.418,
    cy: 0.165,
    rx: 0.062,
    ry: 0.088,
  },
  chakra: {
    cx: 0.233,
    cy: 0.358,
    rx: 0.094,
    ry: 0.025,
    tilt: -0.065,
  },
};

/**
 * Returns feather mask weight [0..1] (0 strictly outside the Mor Pankh region).
 * Smoothly excludes crown interior & stem anchor so the crown never moves.
 */
export function getFeatherMaskWeight(
  nx: number,
  ny: number,
  regions: KrishnaMotionRegions = DEFAULT_KRISHNA_REGIONS,
): number {
  const f = regions.feather;
  // Never touch anything below the stem anchor tucked into the crown.
  if (ny > f.anchorY + 0.002) return 0;
  // Keep main right-side golden crown arch strictly frozen (0.00% drift).
  if (nx > f.anchorX + 0.012) return 0;

  const dx = (nx - f.cx) / f.rx;
  const dy = (ny - f.cy) / f.ry;
  const dist = Math.hypot(dx, dy);
  if (dist >= 1.0) return 0;

  // Taper smoothly near stem base (anchorY) and outer ellipse boundary.
  const baseTaper = clamp01((f.anchorY - ny) / 0.11);
  const edgeTaper = clamp01((1 - dist) / 0.24);
  return Math.pow(baseTaper, 1.35) * edgeTaper;
}

/**
 * Returns true if normalized point (nx, ny) lies strictly inside the spinning
 * Sudarshan Chakra disc plane (strictly ABOVE Krishna's index finger & golden ring!).
 */
export function isInChakraMask(
  nx: number,
  ny: number,
  regions: KrishnaMotionRegions = DEFAULT_KRISHNA_REGIONS,
): boolean {
  const c = regions.chakra;
  // Hard lower boundary strictly separating the floating disc from the raised index finger tip.
  if (ny > c.cy + c.ry + 0.004) return false;
  const dx = nx - c.cx;
  const dy = ny - c.cy;
  const ct = Math.cos(-c.tilt);
  const st = Math.sin(-c.tilt);
  const rx = (dx * ct - dy * st) / (c.rx * 1.08);
  const ry = (dx * st + dy * ct) / (c.ry * 1.25);
  return rx * rx + ry * ry <= 1.0;
}

/**
 * Seamless periodic feather sway offset at normalized timeline progress `t ∈ [0..1]`.
 * Uses integer cycle count so `t = 0` and `t = 1` produce IDENTICAL displacement.
 */
export function computeFeatherOffset(
  nx: number,
  ny: number,
  t: number,
  cfg: KrishnaMotionSettings,
  regions: KrishnaMotionRegions = DEFAULT_KRISHNA_REGIONS,
): { dx: number; dy: number; shimmer: number; weight: number } {
  if (!cfg.featherEnabled) return { dx: 0, dy: 0, shimmer: 0, weight: 0 };
  const weight = getFeatherMaskWeight(nx, ny, regions);
  if (weight <= 0.001) return { dx: 0, dy: 0, shimmer: 0, weight: 0 };

  const cycles = Math.max(1, Math.round(cfg.featherSpeed));
  const phase = t * Math.PI * 2 * cycles;
  const amp = clamp01(cfg.featherIntensity);

  // Cantilever sway pivoting around stem base (displacement = 0 at anchor).
  const tipDist = clamp01((regions.feather.anchorY - ny) / 0.16);
  const tipCurve = Math.pow(tipDist, 1.45);
  const swayPrimary = Math.sin(phase);
  const flutterTip = Math.sin(phase * 2 + (nx - regions.feather.cx) * 18) * 0.28 * tipDist;

  const dx = (swayPrimary * 0.0115 + flutterTip * 0.0045) * amp * tipCurve;
  const dy = Math.sin(phase + Math.PI * 0.5) * 0.0022 * amp * tipCurve;

  // Iridescent shimmer wave gliding along feather eye (chandra) & barbs.
  const shimmerWave = 0.5 + 0.5 * Math.sin(phase + (ny - regions.feather.cy) * 22 + (nx - regions.feather.cx) * 12);
  const shimmer = shimmerWave * clamp01(cfg.featherShimmer) * weight;

  return { dx, dy, shimmer, weight };
}

/**
 * Seamless periodic Sudarshan Chakra rotation angle at normalized progress `t ∈ [0..1]`.
 * Uses integer rotation count so `t = 0` and `t = 1` align identically.
 */
export function computeChakraRotation(t: number, cfg: KrishnaMotionSettings): number {
  if (!cfg.chakraEnabled) return 0;
  const rotations = Math.max(1, Math.round(cfg.chakraSpeed));
  return t * Math.PI * 2 * rotations;
}

/**
 * Maps a region coordinate from source image space [0..1] into the active `AsciiCellGrid`
 * output coordinate space [0..1] using the exact crop rect (or identity when matched).
 */
function transformRegionsToGrid(
  grid: AsciiCellGrid,
  cropRect?: { sx: number; sy: number; sw: number; sh: number; dx: number; dy: number; dw: number; dh: number; srcW: number; srcH: number },
): KrishnaMotionRegions {
  if (!cropRect) return DEFAULT_KRISHNA_REGIONS;
  const mapX = (sxNorm: number) => {
    const px = sxNorm * cropRect.srcW;
    const ox = cropRect.dx + ((px - cropRect.sx) / Math.max(1, cropRect.sw)) * cropRect.dw;
    return ox / Math.max(1, grid.outputWidth);
  };
  const mapY = (syNorm: number) => {
    const py = syNorm * cropRect.srcH;
    const oy = cropRect.dy + ((py - cropRect.sy) / Math.max(1, cropRect.sh)) * cropRect.dh;
    return oy / Math.max(1, grid.outputHeight);
  };
  const scaleX = (r: number) =>
    ((r * cropRect.srcW) / Math.max(1, cropRect.sw)) * (cropRect.dw / Math.max(1, grid.outputWidth));
  const scaleY = (r: number) =>
    ((r * cropRect.srcH) / Math.max(1, cropRect.sh)) * (cropRect.dh / Math.max(1, grid.outputHeight));

  const df = DEFAULT_KRISHNA_REGIONS.feather;
  const dc = DEFAULT_KRISHNA_REGIONS.chakra;
  return {
    feather: {
      anchorX: mapX(df.anchorX),
      anchorY: mapY(df.anchorY),
      cx: mapX(df.cx),
      cy: mapY(df.cy),
      rx: scaleX(df.rx),
      ry: scaleY(df.ry),
    },
    chakra: {
      cx: mapX(dc.cx),
      cy: mapY(dc.cy),
      rx: scaleX(dc.rx),
      ry: scaleY(dc.ry),
      tilt: dc.tilt,
    },
  };
}

interface FeatherCell {
  ch: string;
  nx: number;
  ny: number;
  r: number;
  g: number;
  b: number;
  lum: number;
}

interface StaticCache {
  key: string;
  canvas: HTMLCanvasElement;
  featherCells: FeatherCell[];
  regions: KrishnaMotionRegions;
  glyphPx: number;
}

let cachedStatic: StaticCache | null = null;

function ensureStaticBaseCache(
  grid: AsciiCellGrid,
  width: number,
  height: number,
  cfg: KrishnaMotionSettings,
): StaticCache {
  const key = `${grid.version}|${width}x${height}|${cfg.featherEnabled ? 1 : 0}|${cfg.chakraEnabled ? 1 : 0}|${grid.bgHex}`;
  if (cachedStatic && cachedStatic.key === key) {
    return cachedStatic;
  }

  const regions = transformRegionsToGrid(grid);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false })!;

  ctx.fillStyle = grid.bgHex;
  ctx.fillRect(0, 0, width, height);

  const cellPxW = grid.cellNormW * width;
  const cellPxH = grid.cellNormH * height;
  const isBlockSet = grid.charset.includes('█') || grid.charset.includes('▓');
  const glyphPx = isBlockSet
    ? Math.max(6, Math.round(Math.max(cellPxH, cellPxW * 1.65) * 1.12))
    : Math.max(5, Math.round(Math.min(cellPxH, cellPxW * 1.65) * grid.glyphScale * 1.06));
  ctx.font = `900 ${glyphPx}px ${grid.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const featherCells: FeatherCell[] = [];
  // Subtle crisp ASCII overlay ramp for luminous character texture inside dense block cells.
  const fineAscii = ' .:-=+*#%@';

  for (let row = 0; row < grid.rows; row++) {
    const ny = grid.originY + (row + 0.5) * grid.cellNormH;
    const py = ny * height;
    const rowOff = row * grid.cols;

    for (let col = 0; col < grid.cols; col++) {
      const i = rowOff + col;
      if (!grid.visible[i]) continue;

      const nx = grid.originX + (col + 0.5) * grid.cellNormW;
      const ch = grid.atlasChars[grid.charIndices[i]] ?? ' ';
      if (ch === ' ') continue;

      const r = grid.colors[i * 3];
      const g = grid.colors[i * 3 + 1];
      const b = grid.colors[i * 3 + 2];

      const inFeather = cfg.featherEnabled && getFeatherMaskWeight(nx, ny, regions) > 0.14;
      const inChakra = cfg.chakraEnabled && isInChakraMask(nx, ny, regions);

      if (inFeather) {
        featherCells.push({ ch, nx, ny, r, g, b, lum: grid.luminance[i] });
        continue;
      }

      if (inChakra) {
        // Suppress raw static chakra disc glyphs so the spinning golden ASCII chakra
        // replaces it cleanly with zero double-ghosting while keeping the finger untouched!
        continue;
      }

      // Draw every stationary glyph ONCE into the offscreen base cache -> 100.00% zero movement!
      // When using the dense Unicode block ramp, render translucent mosaic cell density + crisp ASCII
      // glyph highlights so Krishna's eyes, smile, crown filigree, jewellery, and Mor Pankh read vividly
      // while remaining 100% pure glyph art (ZERO photographic pixels!).
      if (isBlockSet) {
        const lum = grid.luminance[i];
        const blockAlpha = 0.52 + lum * 0.44;
        ctx.fillStyle = `rgba(${r},${g},${b},${blockAlpha.toFixed(2)})`;
        ctx.fillText(ch, nx * width, py);
        if (lum > 0.24 && ((row + col) % 2 === 0)) {
          const asciiCh = fineAscii[Math.min(fineAscii.length - 1, Math.floor(lum * (fineAscii.length - 1)))];
          ctx.fillStyle = `rgba(${Math.min(255, r + 35)},${Math.min(255, g + 35)},${Math.min(255, b + 35)},0.38)`;
          ctx.fillText(asciiCh, nx * width, py);
        }
      } else {
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillText(ch, nx * width, py);
      }
    }
  }

  cachedStatic = { key, canvas, featherCells, regions, glyphPx };
  return cachedStatic;
}

/**
 * Draws the independent spinning golden Sudarshan Chakra purely from ASCII glyph particles
 * plus controlled golden radial glow & light-trail arcs on the tilted disc plane.
 */
function drawSudarshanChakra(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  cfg: KrishnaMotionSettings,
  regions: KrishnaMotionRegions,
  beatEnergy: number,
  glyphPx: number,
  fontFamily: string,
): void {
  const c = regions.chakra;
  const cx = c.cx * width;
  const cy = c.cy * height;
  const rx = c.rx * width;
  const ry = c.ry * height;

  const rot = computeChakraRotation(t, cfg);
  const glowAmt = Math.max(0, Math.min(1.5, cfg.chakraGlow)) * (1 + beatEnergy * 0.25);
  const trailAmt = clamp01(cfg.chakraTrail);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(c.tilt);

  // Soft controlled golden radial illumination halo (does not shift any hand/face pixels).
  if (glowAmt > 0.02) {
    drawRadialGlow(
      ctx,
      0,
      0,
      rx * (1.35 + glowAmt * 0.45),
      `rgba(255,216,96,${(0.24 * glowAmt).toFixed(3)})`,
      'rgba(255,140,20,0)',
    );
    drawRadialGlow(
      ctx,
      0,
      0,
      rx * 0.72,
      `rgba(255,244,176,${(0.32 * glowAmt).toFixed(3)})`,
      'rgba(255,180,40,0)',
    );
  }

  // Controlled golden curved light-trail arcs sweeping around the disc rim.
  if (trailAmt > 0.02) {
    const arcs = 3;
    ctx.lineCap = 'round';
    for (let a = 0; a < arcs; a++) {
      const start = rot + (a * Math.PI * 2) / arcs;
      const sweep = 0.75 + trailAmt * 0.85;
      ctx.save();
      ctx.scale(1, ry / Math.max(1, rx));
      ctx.strokeStyle = `rgba(255,220,108,${(0.22 + trailAmt * 0.42).toFixed(3)})`;
      ctx.lineWidth = Math.max(2, rx * 0.085);
      ctx.beginPath();
      ctx.arc(0, 0, rx * 1.03, start - sweep, start);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Pure ASCII glyph spokes, serrated golden rim blades & spinning radiant teeth
  const teeth = 24;
  const spokes = 12;
  const chakraFontPx = Math.max(7, Math.round(glyphPx * 1.15));
  ctx.font = `700 ${chakraFontPx}px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const bladeGlyphs = ['*', '✦', '+', '=', '~', '·'];
  // Back half first, then front half for subtle 3D tilted depth around Krishna's fingertip.
  for (let pass = 0; pass < 2; pass++) {
    const drawFront = pass === 1;

    // Spokes
    for (let s = 0; s < spokes; s++) {
      const ang = rot + (s / spokes) * Math.PI * 2;
      const sinA = Math.sin(ang);
      if (drawFront ? sinA < 0 : sinA >= 0) continue;
      const depth = 0.55 + 0.45 * ((sinA + 1) * 0.5);
      for (const rFrac of [0.28, 0.54, 0.78]) {
        const px = Math.cos(ang) * rx * rFrac;
        const py = sinA * ry * rFrac;
        ctx.fillStyle = `rgba(255,${Math.round(195 + 55 * depth)},${Math.round(70 + 120 * depth)},${(0.55 + 0.45 * depth).toFixed(3)})`;
        ctx.fillText(rFrac > 0.7 ? '*' : '=', px, py);
      }
    }

    // Outer serrated golden blade rim
    for (let k = 0; k < teeth; k++) {
      const ang = rot + (k / teeth) * Math.PI * 2;
      const sinA = Math.sin(ang);
      if (drawFront ? sinA < 0 : sinA >= 0) continue;
      const depth = 0.52 + 0.48 * ((sinA + 1) * 0.5);
      const px = Math.cos(ang) * rx * 1.02;
      const py = sinA * ry * 1.02;
      const glyph = bladeGlyphs[k % bladeGlyphs.length];
      ctx.fillStyle = `rgba(255,${Math.round(205 + 48 * depth)},${Math.round(90 + 130 * depth)},${(0.68 + 0.32 * depth).toFixed(3)})`;
      ctx.fillText(glyph, px, py);
    }
  }

  // Radiant golden center hub right above the fingertip
  const hubGlyphPx = Math.max(8, Math.round(chakraFontPx * 1.25));
  ctx.font = `700 ${hubGlyphPx}px ${fontFamily}`;
  ctx.fillStyle = 'rgba(255,250,210,0.98)';
  ctx.fillText('✦', 0, 0);

  ctx.restore();
}

/**
 * Pure procedural ASCII cosmic fallback used when no photograph is currently loaded.
 */
function renderProceduralFallback(ec: CreativeExperienceContext, cfg: KrishnaMotionSettings): void {
  const { ctx, width: w, height: h, t, normTime, beatEnergy } = ec;
  fillVerticalGradient(ctx, w, h, '#0e0717', '#1a1129');

  // Starfield glyphs
  ctx.font = `600 ${Math.max(9, Math.round(Math.min(w, h) * 0.015))}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 120; i++) {
    const sx = hash1(i * 19.3 + 2.1) * w;
    const sy = hash1(i * 29.7 + 5.7) * h;
    const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(normTime * 1.5 + i));
    ctx.fillStyle = `rgba(220,226,255,${(tw * 0.65).toFixed(3)})`;
    ctx.fillText(i % 5 === 0 ? '✦' : '·', sx, sy);
  }

  // Soft divine hint message inviting user to upload their Krishna image
  ctx.font = `600 ${Math.max(13, Math.round(Math.min(w, h) * 0.022))}px ${ec.fontFamily}`;
  ctx.fillStyle = 'rgba(255,220,145,0.75)';
  ctx.fillText('Upload your Krishna reference image to animate Mor Pankh & Sudarshan Chakra', w * 0.5, h * 0.84);

  const regions = DEFAULT_KRISHNA_REGIONS;
  const glyphPx = Math.max(8, Math.round(Math.min(w, h) * 0.014));

  // Procedural Mor Pankh glyph plume
  const f = regions.feather;
  for (let i = 0; i < 42; i++) {
    const u = i / 41;
    const ang = -2.2 + (hash1(i * 7.3) - 0.5) * 0.9;
    const dist = 0.02 + u * 0.14;
    const bx = f.anchorX + Math.cos(ang) * dist * 0.6;
    const by = f.anchorY + Math.sin(ang) * dist;
    const off = computeFeatherOffset(bx, by, t, cfg, regions);
    const shimmer = off.shimmer;
    ctx.fillStyle = `rgba(${Math.round(32 + shimmer * 90)},${Math.round(168 + shimmer * 72)},${Math.round(186 + shimmer * 68)},0.92)`;
    ctx.fillText(u > 0.72 ? '◉' : '/', (bx + off.dx) * w, (by + off.dy) * h);
  }

  // Procedural spinning Sudarshan Chakra
  if (cfg.chakraEnabled) {
    drawSudarshanChakra(ctx, w, h, t, cfg, regions, beatEnergy, glyphPx, 'monospace');
  } else {
    drawSudarshanChakra(ctx, w, h, 0, { ...cfg, chakraEnabled: false }, regions, 0, glyphPx, 'monospace');
  }
}

/**
 * EXPERIENCE 13: KRISHNA DIVINE MOTION
 *
 * Strictly ASCII-FOREVER architecture:
 * - Zero raw photographic pixels are ever drawn to preview or exported frames.
 * - Stationary base layer (face, smile, crown, jewellery, garments, hand, arm, background)
 *   is cached once -> 100.00% bit-for-bit stable across every frame.
 * - Mor Pankh feather sways & shimmers independently around its crown stem anchor.
 * - Sudarshan Chakra spins continuously with golden glow & controlled light trails
 *   strictly above Krishna's raised fingertip.
 */
export function renderKrishnaDivineMotion(ec: CreativeExperienceContext): void {
  const cfg: KrishnaMotionSettings = {
    ...DEFAULT_KRISHNA_MOTION,
    ...(ec.settings.krishnaMotion ?? {}),
  };

  if (!ec.asciiGrid || ec.asciiGrid.rows === 0 || ec.asciiGrid.cols === 0) {
    renderProceduralFallback(ec, cfg);
    return;
  }

  const { ctx, width, height, t, beatEnergy, asciiGrid } = ec;
  const cache = ensureStaticBaseCache(asciiGrid, width, height, cfg);

  // 1. Blit 100% frozen stationary ASCII character portrait & cosmic background.
  ctx.drawImage(cache.canvas, 0, 0);

  // 2. Render independent animated Mor Pankh (peacock feather) glyphs with seamless sway + iridescent shimmer.
  if (cfg.featherEnabled && cache.featherCells.length > 0) {
    ctx.save();
    ctx.font = `700 ${cache.glyphPx}px ${asciiGrid.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < cache.featherCells.length; i++) {
      const fc = cache.featherCells[i];
      const off = computeFeatherOffset(fc.nx, fc.ny, t, cfg, cache.regions);

      // Subtle iridescent peacock sheen (teal / sapphire / emerald / golden-cyan)
      const s = off.shimmer;
      const r = Math.min(255, Math.round(fc.r * (1 - s * 0.45) + (48 + 120 * fc.lum) * (s * 0.45)));
      const g = Math.min(255, Math.round(fc.g * (1 - s * 0.45) + (212 + 38 * fc.lum) * (s * 0.45)));
      const b = Math.min(255, Math.round(fc.b * (1 - s * 0.45) + (238 + 17 * fc.lum) * (s * 0.45)));

      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillText(fc.ch, (fc.nx + off.dx) * width, (fc.ny + off.dy) * height);
    }
    ctx.restore();
  }

  // 3. Render independent spinning golden Sudarshan Chakra strictly above the raised finger tip.
  if (cfg.chakraEnabled) {
    drawSudarshanChakra(
      ctx,
      width,
      height,
      t,
      cfg,
      cache.regions,
      beatEnergy,
      cache.glyphPx,
      asciiGrid.fontFamily,
    );
  }
}
