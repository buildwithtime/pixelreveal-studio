import type {
  AnimationSettings,
  RevealDirection,
  TextAnimationPresetId,
  TextPortraitGrid,
  TextWordState,
} from '../types.ts';

const REFERENCE_DURATION_SEC = 6.0;

function hash1(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutQuad(t: number): number {
  const u = 1 - t;
  return 1 - u * u;
}

function easeOutCubic(t: number): number {
  const u = 1 - t;
  return 1 - u * u * u;
}

function directionProgress(nx: number, ny: number, dir: RevealDirection): number {
  switch (dir) {
    case 'top-bottom': return ny;
    case 'bottom-top': return 1 - ny;
    case 'left-right': return nx;
    case 'right-left': return 1 - nx;
    case 'center-out': return clamp01(Math.hypot((nx - 0.5) * 2, (ny - 0.5) * 2) / Math.SQRT2);
    case 'edges-in': return 1 - clamp01(Math.hypot((nx - 0.5) * 2, (ny - 0.5) * 2) / Math.SQRT2);
  }
}

function makeWordState(cap: number): TextWordState {
  const n = Math.max(64, cap);
  return {
    count: 0,
    x: new Float32Array(n),
    y: new Float32Array(n),
    scale: new Float32Array(n),
    rot: new Float32Array(n),
    r: new Float32Array(n),
    g: new Float32Array(n),
    b: new Float32Array(n),
    alpha: new Float32Array(n),
    glow: new Float32Array(n),
  };
}

/**
 * Pure deterministic timestamp-based animation engine for Text Portrait Studio.
 * Uses `span = 1.0 - delay` and `normTime = t * REFERENCE_DURATION_SEC` so every
 * selected duration (5s, 10s, 15s, 30s) genuinely stretches visual progression to 100%.
 */
export class TextPortraitAnimationEngine {
  private state: TextWordState = makeWordState(512);

  public evaluate(
    tInput: number,
    grid: TextPortraitGrid,
    preset: TextAnimationPresetId,
    direction: RevealDirection,
    timing: Pick<
      AnimationSettings,
      'duration' | 'revealFraction' | 'exitDissolve' | 'subtleMotion'
    >,
  ): TextWordState {
    const words = grid.words;
    if (words.length > this.state.x.length) {
      this.state = makeWordState(Math.ceil(words.length * 1.25));
    }

    const t = clamp01(tInput);
    const revealFrac = Math.max(0.45, Math.min(1.0, timing.revealFraction));
    const revT = clamp01(t / revealFrac);
    const normTime = t * REFERENCE_DURATION_SEC;
    const motion = clamp01(timing.subtleMotion);
    const exitFade = timing.exitDissolve ? clamp01((t - 0.86) / 0.14) : 0;
    const exitEase = exitFade * exitFade;

    const out = this.state;
    out.count = words.length;

    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const rA = hash1(i * 11.3 + 1.7);
      const rB = hash1(i * 23.7 + 4.3);
      const rC = hash1(i * 37.9 + 9.1);
      const dirP = directionProgress(w.nx, w.ny, direction);

      let x = w.x;
      let y = w.y;
      let scale = w.sizeScale;
      let rot = w.baseRot;
      let r = w.r;
      let g = w.g;
      let b = w.b;
      let alpha = 1;
      let glow = 0.08 + w.lum * 0.2;

      switch (preset) {
        case 'love-letter-reveal': {
          // Handwritten letter row-by-row reveal blooming from warm monochrome ink into true color.
          const delay = dirP * 0.42 + w.nx * 0.14 + rA * 0.06;
          const span = Math.max(0.25, 1.0 - delay);
          const local = clamp01((revT - delay) / span);
          const e = easeOutQuad(local);
          const remain = 1 - e;

          alpha = clamp01(local * 2.2);
          x = w.x - remain * 0.04;
          y = w.y + remain * 0.015;
          scale = w.sizeScale * (0.86 + 0.14 * e);

          // Start as delicate warm-silver ink, bloom smoothly into sampled portrait colour.
          const ink = 0.55 + w.lum * 0.42;
          const colorBlend = clamp01((local - 0.18) / 0.78);
          r = ink * (1 - colorBlend) + w.r * colorBlend;
          g = (ink * 0.94) * (1 - colorBlend) + w.g * colorBlend;
          b = (ink * 0.96) * (1 - colorBlend) + w.b * colorBlend;
          glow = 0.08 + w.lum * 0.2 + Math.exp(-Math.pow((local - 0.5) / 0.22, 2)) * 0.75 * remain;
          break;
        }

        case 'floating-words': {
          const delay = dirP * 0.18 + rA * 0.16;
          const span = Math.max(0.28, 1.0 - delay);
          const local = clamp01((revT - delay) / span);
          const e = easeOutCubic(local);
          const remain = 1 - e;

          const sway = Math.sin(normTime * 1.8 + rB * Math.PI * 2 + w.ny * 5);
          x = w.x + sway * 0.095 * remain;
          y = w.y + (0.28 + rC * 0.24) * remain * (direction === 'top-bottom' ? -1 : 1);
          rot = w.baseRot + sway * 0.24 * remain;
          scale = w.sizeScale * (0.82 + 0.28 * (1 - remain * 0.4));
          alpha = clamp01(local * 2.4);
          glow = 0.08 + w.lum * 0.2 + remain * 0.65;
          break;
        }

        case 'color-reveal': {
          // Always legible monochrome typographic portrait right from frame 0, swept alive into RGB!
          const sweep = revT * 1.24 - 0.12;
          const dist = dirP - sweep;
          const mono = 0.22 + w.lum * 0.72;
          const blend = clamp01((-dist) / 0.34);
          const band = Math.exp(-Math.pow(dist / 0.10, 2));

          r = mono * (1 - blend) + w.r * blend + band * 0.35;
          g = mono * (1 - blend) + w.g * blend + band * 0.22;
          b = mono * (1 - blend) + w.b * blend + band * 0.38;
          scale = w.sizeScale * (1 + band * 0.16);
          y = w.y - band * 0.008;
          glow = 0.08 + w.lum * 0.18 + band * 1.15;
          alpha = 0.85 + 0.15 * blend;
          break;
        }

        case 'particle-text': {
          const delay = dirP * 0.16 + rA * 0.18;
          const span = Math.max(0.25, 1.0 - delay);
          const local = clamp01((revT - delay) / span);
          const e = easeOutQuad(local);
          const remain = 1 - e;

          const angle = rB * Math.PI * 2 + remain * (rC > 0.5 ? 2.4 : -2.4);
          const rad = (0.20 + rC * 0.54) * remain;
          x = w.x + Math.cos(angle) * rad;
          y = w.y + Math.sin(angle) * rad * 1.2;
          rot = w.baseRot + remain * (rC - 0.5) * 3.0;
          scale = w.sizeScale * (1.0 + remain * 0.8);
          alpha = clamp01(local * 2.8);
          glow = 0.08 + w.lum * 0.2 + remain * 0.9;
          break;
        }

        case 'word-rain': {
          const colSeed = hash1(Math.floor(w.nx * 14) * 7.3 + 3.1);
          const delay = colSeed * 0.22 + dirP * 0.14 + rA * 0.08;
          const span = Math.max(0.25, 1.0 - delay);
          const local = clamp01((revT - delay) / span);
          const e = easeOutQuad(local);
          const remain = 1 - e;

          const sign = direction === 'bottom-top' ? 1 : -1;
          y = w.y + (0.42 + rA * 0.34) * remain * sign;
          if (direction === 'left-right') {
            x = w.x - (0.42 + rA * 0.34) * remain;
            y = w.y;
          } else if (direction === 'right-left') {
            x = w.x + (0.42 + rA * 0.34) * remain;
            y = w.y;
          }

          alpha = local <= 0.001 ? 0 : clamp01(local * 2.4);
          const colorBlend = clamp01((local - 0.15) / 0.72);
          r = (0.16 * (1 - colorBlend)) + w.r * colorBlend;
          g = (1.0 * (1 - colorBlend)) + w.g * colorBlend;
          b = (0.76 * (1 - colorBlend)) + w.b * colorBlend;
          glow = 0.08 + w.lum * 0.2 + remain * 0.95;
          break;
        }

        case 'heartbeat-text': {
          // Realistic double-pulse ("lub-dub") cardiac wave radiating from portrait center.
          const delay = dirP * 0.18 + rA * 0.10;
          const span = Math.max(0.3, 1.0 - delay);
          const local = clamp01((revT - delay) / span);
          const e = easeOutQuad(local);
          const remain = 1 - e;

          const beatPhase = (normTime * 1.15 - dirP * 0.45) % 1.0;
          const p = beatPhase < 0 ? beatPhase + 1 : beatPhase;
          const lub = Math.exp(-Math.pow((p - 0.14) / 0.06, 2));
          const dub = Math.exp(-Math.pow((p - 0.32) / 0.075, 2)) * 0.7;
          const pulse = (lub + dub) * (0.45 + 0.55 * remain);

          const push = pulse * 0.025;
          const dx = w.nx - 0.5;
          const dy = w.ny - 0.45;
          x = w.x + dx * push;
          y = w.y + dy * push;
          scale = w.sizeScale * (0.76 + 0.24 * e + pulse * 0.26);
          alpha = clamp01(local * 2.2);

          // Warm rose-crimson heartbeat tint fading smoothly into sampled portrait colour.
          const warm = pulse * 0.52;
          r = Math.min(1, w.r * (1 - warm) + 1.0 * warm);
          g = Math.min(1, w.g * (1 - warm) + 0.24 * warm);
          b = Math.min(1, w.b * (1 - warm) + 0.44 * warm);
          glow = 0.08 + w.lum * 0.2 + pulse * 1.25 + remain * 0.4;
          break;
        }
      }

      if (motion > 0.005) {
        const settleFactor = clamp01(revT);
        y += Math.sin(normTime * 1.9 + w.nx * 5 + w.ny * 4 + rA * 6.28) * 0.0018 * motion * settleFactor;
      }

      if (exitEase > 0.001) {
        const ang = rB * Math.PI * 2;
        x += Math.cos(ang) * (0.06 + rC * 0.18) * exitEase;
        y += Math.sin(ang) * (0.06 + rC * 0.18) * exitEase;
        alpha *= 1 - exitEase;
        glow += exitEase * 0.45;
      }

      out.x[i] = x;
      out.y[i] = y;
      out.scale[i] = scale;
      out.rot[i] = rot;
      out.r[i] = Math.min(1, Math.max(0, r));
      out.g[i] = Math.min(1, Math.max(0, g));
      out.b[i] = Math.min(1, Math.max(0, b));
      out.alpha[i] = Math.min(1, Math.max(0, alpha));
      out.glow[i] = glow;
    }

    return out;
  }
}
