import type {
  AnimationSettings,
  AsciiCellGrid,
  InstanceBuffer,
  RevealDirection,
} from '../types';

/** Fast deterministic hash returning [0..1). */
function hash1(n: number): number {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function hash2(x: number, y: number, salt: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const u = 1 - t;
  return 1 - u * u * u;
}

function easeOutQuad(t: number): number {
  const u = 1 - t;
  return 1 - u * u;
}

function directionProgress(
  nx: number,
  ny: number,
  direction: RevealDirection,
): number {
  switch (direction) {
    case 'top-bottom':
      return ny;
    case 'bottom-top':
      return 1 - ny;
    case 'left-right':
      return nx;
    case 'right-left':
      return 1 - nx;
    case 'center-out': {
      const dx = (nx - 0.5) * 2;
      const dy = (ny - 0.5) * 2;
      return clamp01(Math.hypot(dx, dy) / Math.SQRT2);
    }
    case 'edges-in': {
      const dx = (nx - 0.5) * 2;
      const dy = (ny - 0.5) * 2;
      return 1 - clamp01(Math.hypot(dx, dy) / Math.SQRT2);
    }
  }
}

interface CellSeed {
  count: number;
  indices: Int32Array;
  baseX: Float32Array;
  baseY: Float32Array;
  nx: Float32Array;
  ny: Float32Array;
  r: Float32Array;
  g: Float32Array;
  b: Float32Array;
  lum: Float32Array;
  glyph: Float32Array;
  randA: Float32Array;
  randB: Float32Array;
  randC: Float32Array;
  randD: Float32Array;
  colSeed: Float32Array;
}

export function createInstanceBuffer(maxCount: number): InstanceBuffer {
  const cap = Math.max(256, maxCount);
  return {
    count: 0,
    maxCount: cap,
    positions: new Float32Array(cap * 2),
    scales: new Float32Array(cap * 2),
    rotations: new Float32Array(cap),
    colors: new Float32Array(cap * 4),
    glyphs: new Float32Array(cap),
    glows: new Float32Array(cap),
  };
}

function ensureInstanceCapacity(buf: InstanceBuffer, needed: number): InstanceBuffer {
  if (needed <= buf.maxCount) return buf;
  return createInstanceBuffer(Math.max(needed, Math.ceil(buf.maxCount * 1.4)));
}

/** Reference baseline duration (seconds) so internal rates scale proportionally to any selected duration. */
const REFERENCE_DURATION_SEC = 6.0;

/**
 * Pure, deterministic ASCII animation engine.
 * Every frame is solely a function of `(progress ∈ [0, 1], grid, settings)`,
 * ensuring preview playback, timeline scrubbing, and MP4 export match 1:1.
 * All internal motion/scramble/rain/glitch rates scale proportionally with the
 * selected `duration` via `normTime = t * REFERENCE_DURATION_SEC`.
 */
export class AnimationEngine {
  private cachedGridVersion = -1;
  private seeds: CellSeed | null = null;
  private buffer: InstanceBuffer = createInstanceBuffer(4096);

  private ensureSeeds(grid: AsciiCellGrid): CellSeed {
    if (this.seeds && this.cachedGridVersion === grid.version) {
      return this.seeds;
    }

    const total = grid.cols * grid.rows;
    let visibleCount = 0;
    for (let i = 0; i < total; i++) {
      if (grid.visible[i]) visibleCount++;
    }

    const indices = new Int32Array(visibleCount);
    const baseX = new Float32Array(visibleCount);
    const baseY = new Float32Array(visibleCount);
    const nx = new Float32Array(visibleCount);
    const ny = new Float32Array(visibleCount);
    const r = new Float32Array(visibleCount);
    const g = new Float32Array(visibleCount);
    const b = new Float32Array(visibleCount);
    const lum = new Float32Array(visibleCount);
    const glyph = new Float32Array(visibleCount);
    const randA = new Float32Array(visibleCount);
    const randB = new Float32Array(visibleCount);
    const randC = new Float32Array(visibleCount);
    const randD = new Float32Array(visibleCount);
    const colSeed = new Float32Array(visibleCount);

    let k = 0;
    const invCols = 1 / Math.max(1, grid.cols - 1);
    const invRows = 1 / Math.max(1, grid.rows - 1);

    for (let row = 0; row < grid.rows; row++) {
      const colFracY = row * invRows;
      const py = grid.originY + (row + 0.5) * grid.cellNormH;
      for (let col = 0; col < grid.cols; col++) {
        const i = row * grid.cols + col;
        if (!grid.visible[i]) continue;

        indices[k] = i;
        baseX[k] = grid.originX + (col + 0.5) * grid.cellNormW;
        baseY[k] = py;
        nx[k] = col * invCols;
        ny[k] = colFracY;

        r[k] = grid.colors[i * 3] / 255;
        g[k] = grid.colors[i * 3 + 1] / 255;
        b[k] = grid.colors[i * 3 + 2] / 255;
        lum[k] = grid.luminance[i];
        glyph[k] = grid.charIndices[i];

        randA[k] = hash2(col, row, 1);
        randB[k] = hash2(col, row, 2);
        randC[k] = hash2(col, row, 3);
        randD[k] = hash2(col, row, 4);
        colSeed[k] = hash1(col * 3.17 + 19.3);
        k++;
      }
    }

    this.seeds = {
      count: visibleCount,
      indices,
      baseX,
      baseY,
      nx,
      ny,
      r,
      g,
      b,
      lum,
      glyph,
      randA,
      randB,
      randC,
      randD,
      colSeed,
    };
    this.cachedGridVersion = grid.version;
    return this.seeds;
  }

  /**
   * Computes all animated ASCII character instances for normalized time `t ∈ [0..1]`.
   */
  public evaluate(tInput: number, grid: AsciiCellGrid, settings: AnimationSettings): InstanceBuffer {
    const seeds = this.ensureSeeds(grid);
    const t = clamp01(tInput);
    const revealFrac = Math.max(0.45, Math.min(1.0, settings.revealFraction));
    const revT = clamp01(t / revealFrac);
    const exitFade = settings.exitDissolve ? clamp01((t - 0.86) / 0.14) : 0;
    const exitEase = exitFade * exitFade;
    // Scale all internal cadence/phase rates strictly by normalized progress so
    // doubling duration cleanly halves animation speed across the entire timeline.
    const normTime = t * REFERENCE_DURATION_SEC;
    const density = clamp01(settings.particleDensity);
    const motion = clamp01(settings.subtleMotion);
    const scramble = clamp01(settings.scrambleIntensity);

    // Extra ambient ASCII particles / rain trails / glitch ghosts scale cleanly with particleDensity.
    const extraAmbient = Math.round(
      (settings.preset === 'particle-assembly' ? 420 :
       settings.preset === 'digital-rain' ? 520 :
       settings.preset === 'random-scatter' ? 300 :
       settings.preset === 'scanning-reveal' ? 240 :
       settings.preset === 'glitch-formation' ? 260 : 180) * density,
    );

    const maxNeeded = seeds.count + extraAmbient + 128;
    this.buffer = ensureInstanceCapacity(this.buffer, maxNeeded);
    const out = this.buffer;

    const pos = out.positions;
    const scales = out.scales;
    const rots = out.rotations;
    const colors = out.colors;
    const glyphs = out.glyphs;
    const glows = out.glows;

    const atlasLen = Math.max(1, grid.atlasChars.length);
    const effectStart = Math.max(0, grid.atlasChars.indexOf(grid.effectCharset[0]));
    const effectSpan = Math.max(1, atlasLen - effectStart);

    const pickEffectGlyph = (seed: number, timeStep: number): number => {
      const idx = Math.floor(hash1(seed * 913.7 + timeStep * 37.1) * effectSpan);
      return Math.min(atlasLen - 1, effectStart + idx);
    };

    const pickAnyVisibleGlyph = (seed: number, timeStep: number): number => {
      const idx = Math.floor(hash1(seed * 571.3 + timeStep * 29.7) * Math.max(1, atlasLen - 1));
      return Math.min(atlasLen - 1, Math.max(1, idx));
    };

    let write = 0;
    const timeTick = Math.floor(normTime * 14);
    const isPortraitLandscape = grid.outputWidth > grid.outputHeight;
    const aspectScaleX = isPortraitLandscape ? 1 : 1.35;
    const aspectScaleY = isPortraitLandscape ? 1.35 : 1;

    for (let i = 0; i < seeds.count; i++) {
      const bx = seeds.baseX[i];
      const by = seeds.baseY[i];
      const nx = seeds.nx[i];
      const ny = seeds.ny[i];
      const rA = seeds.randA[i];
      const rB = seeds.randB[i];
      const rC = seeds.randC[i];
      const rD = seeds.randD[i];
      const lum = seeds.lum[i];

      let cr = seeds.r[i];
      let cg = seeds.g[i];
      let cb = seeds.b[i];
      let alpha = 1;
      let px = bx;
      let py = by;
      let sx = 1;
      let sy = 1;
      let rot = 0;
      let gIdx = seeds.glyph[i];
      let glow = 0.08 + lum * 0.22;

      const dirP = directionProgress(nx, ny, settings.direction);

      switch (settings.preset) {
        case 'particle-assembly': {
          // Every particle (center face & edges) spans all the way to revT = 1.0 so motion never finishes early.
          const delay = dirP * 0.16 + rA * 0.18;
          const span = Math.max(0.25, 1.0 - delay);
          const local = clamp01((revT - delay) / span);
          const e = easeOutQuad(local);
          const remain = 1 - e;

          // Single smooth-eased radial travel (no double remain^2 collapse, smooth velvet landing).
          const angle = rB * Math.PI * 2 + remain * (rC > 0.5 ? 2.4 : -2.4);
          const radius = (0.18 + rD * 0.54) * remain;
          px = bx + Math.cos(angle) * radius * aspectScaleX;
          py = by + Math.sin(angle) * radius * aspectScaleY;

          const size = local < 0.01 ? 0 : (1.0 + remain * 1.05);
          sx = size;
          sy = size;
          rot = remain * (rC - 0.5) * 3.6;

          alpha = clamp01(local * 2.8);
          const lockFlash = Math.exp(-Math.pow((local - 0.86) / 0.09, 2)) * clamp01(remain * 6);
          glow = 0.08 + lum * 0.22 + remain * 0.82 + lockFlash * 0.85;

          // Resolve scrambled glyphs gently before final landing so there is zero snap at 95-100%.
          if (scramble > 0.01 && local < 0.80 && rB < scramble * (1 - local * 0.85)) {
            gIdx = pickEffectGlyph(rA * 100 + i * 0.01, timeTick);
            const tint = remain * 0.4;
            cr = Math.min(1, cr * (1 - tint) + 0.65 * tint);
            cg = Math.min(1, cg * (1 - tint) + 0.92 * tint);
            cb = Math.min(1, cb * (1 - tint) + 1.0 * tint);
          }
          break;
        }

        case 'digital-rain': {
          const cs = seeds.colSeed[i];
          const primary =
            settings.direction === 'left-right' || settings.direction === 'right-left'
              ? dirP
              : (settings.direction === 'bottom-top' ? 1 - ny : ny);
          const delay = cs * 0.22 + primary * 0.14 + rA * 0.08;
          const span = Math.max(0.25, 1.0 - delay);
          const local = clamp01((revT - delay) / span);
          const e = easeOutQuad(local);
          const remain = 1 - e;

          // Smooth continuous cascade right up to revT = 1.0.
          const travelSign = settings.direction === 'bottom-top' ? 1 : -1;
          const dropDist = (0.36 + rA * 0.34) * remain;
          py = by + dropDist * travelSign;
          if (settings.direction === 'left-right') {
            px = bx - dropDist;
            py = by;
          } else if (settings.direction === 'right-left') {
            px = bx + dropDist;
            py = by;
          }

          if (local <= 0.001) {
            alpha = 0;
          } else {
            const blendToTrue = clamp01((local - 0.12) / 0.72);
            const headGlow = Math.exp(-Math.pow((local - 0.42) / 0.24, 2)) * clamp01(remain * 3);
            cr = cr * blendToTrue + (0.12 + headGlow * 0.85) * (1 - blendToTrue);
            cg = cg * blendToTrue + 1.0 * (1 - blendToTrue);
            cb = cb * blendToTrue + (0.68 + headGlow * 0.32) * (1 - blendToTrue);
            alpha = clamp01(local * 2.4);
            glow = 0.08 + lum * 0.22 + remain * 0.55 + headGlow * 1.15;
            if (scramble > 0.02 && local < 0.78 && rB < 0.85 * remain) {
              gIdx = pickEffectGlyph(rC * 77 + i * 0.013, Math.floor(normTime * 18));
            }
            const stretch = 1 + remain * 0.62;
            sx = 0.92 + 0.08 * e;
            sy = stretch;
          }
          break;
        }

        case 'scanning-reveal': {
          // Beam sweeps steadily while revealed glyphs progressively resolve all the way to revT = 1.0.
          const scanPos = revT * 1.18 - 0.08;
          const dist = dirP - scanPos; // < 0 revealed, > 0 ahead of beam.
          // Global focus lock reaches 1.0 only at revT = 1.0 so the face stays visibly alive until the end.
          const resolve = clamp01(revT);
          const settleU = 1 - resolve;

          if (dist < -0.04) {
            // Revealed behind beam: transitions cleanly from shimmering telemetry into final RGB at revT=1.0.
            const beamWake = clamp01((-0.04 - dist) / 0.26);
            const focus = clamp01(resolve * 0.85 + beamWake * 0.15);
            const endFade = clamp01((1 - revT) * 16);
            const u = (1 - focus) * (0.45 + 0.55 * (1 - beamWake)) * endFade;
            alpha = 0.86 + 0.14 * (1 - u);
            const jitter = settleU * settleU * 0.012;
            px = bx + Math.sin(normTime * 4.5 + rA * 20) * jitter;
            py = by;
            cr = cr * (1 - u) + Math.min(1, cr * 0.7 + 0.28) * u;
            cg = cg * (1 - u) + Math.min(1, cg * 0.7 + 0.78) * u;
            cb = cb * (1 - u) + Math.min(1, cb * 0.7 + 0.95) * u;
            glow = 0.08 + lum * 0.22 + u * 0.95;
            if (scramble > 0.05 && revT < 0.96 && rA < u * 0.55 * scramble) {
              gIdx = pickEffectGlyph(rB * 55 + i * 0.02, Math.floor(normTime * 18));
            }
          } else if (dist <= 0.06) {
            const band = 1 - Math.abs(dist + 0.005) / 0.065;
            const flare = clamp01(band);
            const jitter = (rA - 0.5) * 0.018 * flare;
            px = bx + (settings.direction === 'left-right' || settings.direction === 'right-left' ? jitter : 0);
            py = by + (settings.direction === 'top-bottom' || settings.direction === 'bottom-top' ? jitter : 0);
            sx = 1 + flare * 0.48;
            sy = 1 + flare * 0.48;
            cr = Math.min(1, cr + flare * 0.45);
            cg = Math.min(1, cg + flare * 0.85);
            cb = Math.min(1, cb + flare * 0.98);
            glow = 0.35 + flare * 1.8;
            if (dist > -0.025 && scramble > 0.05) {
              gIdx = pickEffectGlyph(rB * 55 + i * 0.02, Math.floor(normTime * 24));
            }
          } else if (dist < 0.28) {
            const fade = (1 - (dist - 0.06) / 0.22) * (0.22 + 0.18 * density);
            alpha = fade;
            gIdx = pickAnyVisibleGlyph(rD * 200 + i * 0.01, Math.floor(normTime * 6));
            cr = 0.12 + cr * 0.25;
            cg = 0.55 + cg * 0.25;
            cb = 0.72 + cb * 0.25;
            sx = 0.78;
            sy = 0.78;
            glow = 0.22;
          } else {
            alpha = 0;
          }
          break;
        }

        case 'glitch-formation': {
          const bandId = Math.floor(ny * 22);
          const bandRand = hash1(bandId * 17.3 + 4.1);
          const delay = dirP * 0.14 + bandRand * 0.22 + rA * 0.08;
          const span = Math.max(0.25, 1.0 - delay);
          const local = clamp01((revT - delay) / span);

          if (local <= 0.001) {
            alpha = 0;
            break;
          }

          const glitchEnv = Math.pow(1 - local, 1.55);
          const burstStep = Math.floor(normTime * 15 + bandId * 0.7);
          const burstHit = hash1(burstStep * 43.1 + bandId * 13.7);

          const shiftMag = glitchEnv * (burstHit > 0.45 ? 0.15 : 0.045);
          const dirSign = hash1(burstStep * 9.3 + bandId) > 0.5 ? 1 : -1;
          px = bx + shiftMag * dirSign;
          py = by + (rB - 0.5) * 0.03 * glitchEnv;

          const isChroma = glitchEnv > 0.16 && burstHit > 0.52;
          if (isChroma) {
            const channel = Math.floor(rC * 3);
            if (channel === 0) {
              cr = Math.min(1, cr * 1.35 + 0.35);
              cg *= 0.25;
              cb *= 0.35;
            } else if (channel === 1) {
              cr *= 0.2;
              cg = Math.min(1, cg * 1.35 + 0.25);
              cb = Math.min(1, cb * 1.35 + 0.35);
            } else {
              cr = Math.min(1, cr + 0.35);
              cg *= 0.35;
              cb = Math.min(1, cb + 0.45);
            }
          }

          if (local < 0.94 && rA < (0.35 + 0.6 * scramble) * glitchEnv) {
            gIdx = pickEffectGlyph(rD * 99 + i * 0.015, burstStep);
          }

          sx = 1 + glitchEnv * (burstHit > 0.7 ? 0.78 : 0.16);
          sy = 1 + glitchEnv * 0.06;
          alpha = clamp01(local * 2.8);
          glow = 0.08 + lum * 0.22 + glitchEnv * 1.2;

          if (isChroma && write + seeds.count < out.maxCount - 20 && rD > 0.72) {
            const ghostOffset = 0.018 * glitchEnv * dirSign;
            pos[write * 2] = px + ghostOffset;
            pos[write * 2 + 1] = py;
            scales[write * 2] = sx;
            scales[write * 2 + 1] = sy;
            rots[write] = 0;
            colors[write * 4] = 0.15;
            colors[write * 4 + 1] = 0.95;
            colors[write * 4 + 2] = 1.0;
            colors[write * 4 + 3] = 0.45 * glitchEnv;
            glyphs[write] = gIdx;
            glows[write] = 1.1;
            write++;
          }
          break;
        }

        case 'wave-formation': {
          const delay = dirP * 0.16 + rA * 0.08;
          const span = Math.max(0.35, 1.0 - delay);
          const local = clamp01((revT - delay) / span);
          const damping = Math.pow(1 - local, 1.6);
          const phase = (nx * 9.5 + ny * 6.5) - revT * 14.0;

          const waveX = Math.sin(phase * 1.1 + rA * 1.2) * 0.095 * damping;
          const waveY = Math.cos(phase * 0.95) * 0.115 * damping;
          px = bx + waveX;
          py = by + waveY;

          const crest = (Math.sin(phase) * 0.5 + 0.5) * damping;
          const size = 0.5 + 0.5 * easeOutQuad(clamp01(local * 1.2)) + crest * 0.42;
          sx = size;
          sy = size;
          rot = Math.sin(phase * 0.7) * 0.34 * damping;

          alpha = clamp01(local * 2.4);
          glow = 0.08 + lum * 0.22 + crest * 1.05;

          if (local < 0.78 && scramble > 0.05 && crest > 0.48 * (1 - scramble * 0.6)) {
            gIdx = pickAnyVisibleGlyph(rB * 40 + i * 0.01, Math.floor(normTime * 10));
          }
          break;
        }

        case 'random-scatter': {
          const delay = dirP * 0.14 + rA * 0.20;
          const span = Math.max(0.25, 1.0 - delay);
          const local = clamp01((revT - delay) / span);
          const e = easeOutCubic(local);
          const inv = 1 - e;

          const ang = rB * Math.PI * 2;
          const dist = 0.38 + rC * 0.68;
          const ox = Math.cos(ang) * dist * aspectScaleX;
          const oy = Math.sin(ang) * dist * aspectScaleY;

          const curveX = -oy * 0.32 * (rD > 0.5 ? 1 : -1);
          const curveY = ox * 0.32 * (rD > 0.5 ? 1 : -1);
          px = bx + ox * inv + curveX * 2 * e * inv;
          py = by + oy * inv + curveY * 2 * e * inv;

          rot = inv * (rC - 0.5) * Math.PI * 3.0;
          const size = 1.0 + inv * 1.05;
          sx = size;
          sy = size;
          alpha = clamp01(local * 2.8);
          glow = 0.08 + lum * 0.22 + inv * 0.8;

          if (local < 0.78 && scramble > 0.02 && rA < scramble * (1 - local * 0.75)) {
            gIdx = pickEffectGlyph(rC * 61 + i * 0.019, timeTick);
          }
          break;
        }
      }

      if (alpha <= 0.008) continue;

      // Subtle living micro-movement & shimmer after characters settle.
      if (motion > 0.005) {
        const settleFactor = clamp01((revT - 0.45) / 0.55);
        const breathe = Math.sin(normTime * 2.1 + nx * 6.0 + ny * 4.0 + rA * 6.28);
        const shimmer = Math.sin(normTime * 3.8 + rB * 31.4);
        py += breathe * 0.0014 * motion * settleFactor;
        const glowPulse = Math.max(0, shimmer - 0.55) * 0.55 * motion * settleFactor;
        glow += glowPulse;
        const brighten = 1 + glowPulse * 0.22;
        cr = Math.min(1, cr * brighten);
        cg = Math.min(1, cg * brighten);
        cb = Math.min(1, cb * brighten);
      }

      // Optional seamless exit dissolve: scatter and fade glyphs gently back into dark space.
      if (exitEase > 0.001) {
        const driftAng = rB * Math.PI * 2;
        const driftRad = (0.08 + rD * 0.28) * exitEase;
        px += Math.cos(driftAng) * driftRad * aspectScaleX;
        py += Math.sin(driftAng) * driftRad * aspectScaleY;
        rot += (rC - 0.5) * 1.4 * exitEase;
        alpha *= 1 - exitEase;
        glow += exitEase * 0.65;
        if (alpha <= 0.008) continue;
      }

      pos[write * 2] = px;
      pos[write * 2 + 1] = py;
      scales[write * 2] = sx;
      scales[write * 2 + 1] = sy;
      rots[write] = rot;
      colors[write * 4] = cr;
      colors[write * 4 + 1] = cg;
      colors[write * 4 + 2] = cb;
      colors[write * 4 + 3] = alpha;
      glyphs[write] = gIdx;
      glows[write] = glow;
      write++;
    }

    // Add purely ASCII ambient particles / converging stardust / rain streaks.
    if (extraAmbient > 0 && seeds.count > 0 && write < out.maxCount) {
      const limit = Math.min(extraAmbient, out.maxCount - write);
      for (let p = 0; p < limit; p++) {
        const pSeed = p + 1;
        const srcIdx = Math.floor(hash1(pSeed * 19.3) * seeds.count);
        const r1 = hash1(pSeed * 7.1 + 1.1);
        const r2 = hash1(pSeed * 13.7 + 2.3);
        const r3 = hash1(pSeed * 29.9 + 3.7);

        let px = 0;
        let py = 0;
        let alpha = 0;
        let scale = 0.85;
        let rot = 0;
        let cr = seeds.r[srcIdx];
        let cg = seeds.g[srcIdx];
        let cb = seeds.b[srcIdx];
        let glow = 0.85;
        let gIdx = pickEffectGlyph(pSeed, Math.floor(normTime * 12));

        if (settings.preset === 'digital-rain') {
          const speed = 0.35 + r1 * 0.7;
          const x = r2;
          const y = (r3 + normTime * speed) % 1.2 - 0.1;
          px = x;
          py = y;
          alpha = (1 - revT * 0.65) * 0.45 * (0.4 + r1 * 0.6);
          cr = 0.12;
          cg = 0.95;
          cb = 0.68;
          scale = 0.75 + r3 * 0.45;
          glow = 1.1;
        } else if (settings.preset === 'scanning-reveal') {
          const scanPos = revT * 1.18 - 0.08;
          if (scanPos >= 0 && scanPos <= 1) {
            if (settings.direction === 'left-right' || settings.direction === 'right-left') {
              px = settings.direction === 'left-right' ? scanPos : 1 - scanPos;
              py = r2;
            } else if (settings.direction === 'top-bottom' || settings.direction === 'bottom-top') {
              px = r2;
              py = settings.direction === 'top-bottom' ? scanPos : 1 - scanPos;
            } else {
              const ang = r2 * Math.PI * 2;
              const rad = (settings.direction === 'center-out' ? scanPos : 1 - scanPos) * 0.62;
              px = 0.5 + Math.cos(ang) * rad;
              py = 0.5 + Math.sin(ang) * rad;
            }
            alpha = 0.55 * (1 - Math.abs(scanPos - 0.5) * 0.8);
            cr = 0.35;
            cg = 0.92;
            cb = 1.0;
            scale = 0.9 + r1 * 0.6;
            glow = 1.65;
          }
        } else {
          // Converging ASCII sparks for Assembly, Scatter, Wave, Glitch.
          const life = easeOutCubic(clamp01(revT * 1.15 - r1 * 0.35));
          const fadeOut = 1 - Math.pow(life, 1.8);
          const ang = r2 * Math.PI * 2 + normTime * (r3 > 0.5 ? 0.55 : -0.55);
          const rad = (0.12 + r3 * 0.52) * (1 - life * 0.65);
          px = seeds.baseX[srcIdx] + Math.cos(ang) * rad * aspectScaleX;
          py = seeds.baseY[srcIdx] + Math.sin(ang) * rad * aspectScaleY;
          alpha = fadeOut * (0.28 + 0.32 * r1);
          rot = ang * 0.5;
          scale = 0.55 + r1 * 0.75;
          glow = 1.05;
        }

        if (alpha <= 0.01) continue;

        pos[write * 2] = px;
        pos[write * 2 + 1] = py;
        scales[write * 2] = scale;
        scales[write * 2 + 1] = scale;
        rots[write] = rot;
        colors[write * 4] = cr;
        colors[write * 4 + 1] = cg;
        colors[write * 4 + 2] = cb;
        colors[write * 4 + 3] = alpha;
        glyphs[write] = gIdx;
        glows[write] = glow;
        write++;
      }
    }

    out.count = write;
    return out;
  }
}
