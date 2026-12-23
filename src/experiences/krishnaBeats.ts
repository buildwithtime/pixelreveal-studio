import { drawFooterMessage, drawRadialGlow, drawStarfield, fillVerticalGradient } from './projection.ts';
import {
  clamp01,
  hash1,
  lerpRgb,
  qualityCount,
  rgbaStr,
  smoothstep,
  type CreativeExperienceContext,
} from './types.ts';

/**
 * EXPERIENCE 12: KRISHNA BEATS (100% Procedural — ZERO external AI images or cloud media)
 *
 * Beat-synchronized sacred visual reel:
 *  - Expanding radial golden-azure halo window synced to `beatEnergy` (or internal rhythm)
 *  - Rising radiant silhouette contour (peacock-feather crown + flute motif) built purely from vector arcs
 *  - Shockwave rings on beat peaks
 *  - Up to 1,200 golden embers rising organically
 *  - Swirling Devanagari / multilingual sacred word particles
 */
export function renderKrishnaBeats(ec: CreativeExperienceContext): void {
  const { ctx, width: w, height: h, t, normTime, phrases, quality, beatEnergy } = ec;
  const minDim = Math.min(w, h);
  const cx = w * 0.5;
  const cy = h * 0.45;

  // Deterministic synthetic pulse fallback when no local audio track is attached
  const synthBeat = Math.pow(Math.max(0, Math.sin(normTime * 3.85)), 4);
  const beat = Math.min(1, Math.max(beatEnergy, synthBeat * 0.78));
  const drop = smoothstep(0.32, 0.46, t);

  const bgTop = lerpRgb([3, 6, 18], [16, 10, 38], beat * 0.35 + drop * 0.25);
  const bgBot = lerpRgb([6, 16, 36], [42, 22, 16], drop * 0.45);
  fillVerticalGradient(ctx, w, h, rgbaStr(bgTop, 1), rgbaStr(bgBot, 1));
  drawStarfield(ctx, w, h, qualityCount(90, quality, ec.settings.particleScale), normTime, 0.6, '255,236,186');

  // Radiant golden-blue expanding sacred mandala window
  const windowR = minDim * (0.24 + 0.14 * beat + 0.12 * drop);
  drawRadialGlow(ctx, cx, cy, windowR * 2.1, `rgba(255,196,74,${(0.28 + beat * 0.32).toFixed(3)})`, 'rgba(20,56,120,0)');
  drawRadialGlow(ctx, cx, cy, windowR * 1.15, `rgba(38,132,226,${(0.32 + beat * 0.25).toFixed(3)})`, 'rgba(0,0,0,0)');

  // Concentric rotating sacred lotus / mandala arcs
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(normTime * 0.22 * ec.settings.cameraOrbitSpeed);
  const petals = 12;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    ctx.strokeStyle = `rgba(255,214,112,${(0.28 + beat * 0.35).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * windowR * 0.48, Math.sin(a) * windowR * 0.48, windowR * 0.38, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Shockwave pulse ring expanding on beat
  const wavePhase = (normTime * 0.95) % 1;
  const waveR = minDim * (0.12 + wavePhase * 0.68);
  const waveAlpha = (1 - wavePhase) * (0.22 + beat * 0.55);
  ctx.strokeStyle = `rgba(255,220,120,${waveAlpha.toFixed(3)})`;
  ctx.lineWidth = 2 + beat * 4;
  ctx.beginPath();
  ctx.arc(cx, cy, waveR, 0, Math.PI * 2);
  ctx.stroke();

  // Rising abstract silhouette halo (peacock-feather crown + serene figure + golden flute line)
  const riseY = cy + minDim * (1 - smoothstep(0.0, 0.55, t)) * 0.16;
  ctx.save();
  // Head & shoulders pure silhouette
  ctx.fillStyle = 'rgba(6,10,24,0.92)';
  ctx.beginPath();
  ctx.arc(cx, riseY - minDim * 0.04, minDim * 0.072, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, riseY + minDim * 0.13, minDim * 0.135, minDim * 0.14, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Peacock feather eye motif (mor pankh) above crown
  const fx = cx + minDim * 0.03;
  const fy = riseY - minDim * 0.145;
  ctx.strokeStyle = 'rgba(255,215,102,0.88)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx, riseY - minDim * 0.105);
  ctx.quadraticCurveTo(fx - 4, fy + 16, fx, fy);
  ctx.stroke();
  drawRadialGlow(ctx, fx, fy, minDim * 0.042, 'rgba(34,211,238,0.85)', 'rgba(16,185,129,0)');
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.ellipse(fx, fy, minDim * 0.016, minDim * 0.022, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(fx, fy, minDim * 0.008, 0, Math.PI * 2);
  ctx.fill();

  // Glowing golden flute beam (bansuri)
  ctx.strokeStyle = `rgba(255,222,128,${(0.75 + beat * 0.25).toFixed(3)})`;
  ctx.lineWidth = Math.max(3, minDim * 0.01);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - minDim * 0.14, riseY + minDim * 0.018);
  ctx.lineTo(cx + minDim * 0.19, riseY - minDim * 0.018);
  ctx.stroke();
  ctx.restore();

  // Rising golden embers field
  const emberCount = qualityCount(260, quality, ec.settings.particleScale);
  for (let i = 0; i < emberCount; i++) {
    const ex = ((hash1(i * 13.7) + Math.sin(normTime * 1.1 + i) * 0.03) % 1) * w;
    const eyNorm = (hash1(i * 29.3) - normTime * (0.14 + hash1(i * 7.1) * 0.16)) % 1;
    const ey = (eyNorm < 0 ? eyNorm + 1 : eyNorm) * h;
    const tw = 0.35 + 0.65 * Math.sin(normTime * 5 + i * 2.1);
    const r = (1.2 + hash1(i * 5.7) * 2.6) * (1 + beat * 0.45);
    const col = i % 5 === 0 ? [56, 189, 248] as [number, number, number] : [255, 206, 86] as [number, number, number];
    ctx.fillStyle = rgbaStr(col, clamp01(tw * (0.45 + beat * 0.55)));
    ctx.beginPath();
    ctx.arc(ex < 0 ? ex + w : ex, ey, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Orbiting sacred Hindi/multilingual phrase particles
  const wordCount = quality === 'high' ? 16 : 10;
  const sacredDefaults = ['राधे', 'कृष्ण', 'प्रेम', 'शांति', 'ॐ', 'भक्ति'];
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < wordCount; i++) {
    const ang = (i / wordCount) * Math.PI * 2 + normTime * 0.38;
    const rx = windowR * (1.05 + (i % 2) * 0.25);
    const wx = cx + Math.cos(ang) * rx;
    const wy = cy + Math.sin(ang) * rx * 0.78;
    const txt = ec.settings.customPhrase.trim()
      ? phrases[i % phrases.length].text
      : sacredDefaults[i % sacredDefaults.length];
    const sz = Math.max(12, Math.round(minDim * (0.022 + beat * 0.008)));
    ctx.font = `700 ${sz}px ${ec.fontFamily}`;
    ctx.fillStyle = `rgba(255,228,150,${(0.45 + beat * 0.45).toFixed(3)})`;
    ctx.fillText(txt, wx, wy);
  }
  ctx.restore();

  if (ec.settings.showFooterMessage) {
    drawFooterMessage(
      ctx,
      w,
      h,
      ec.settings.footerMessage.trim() || 'राधे कृष्ण',
      ec.fontFamily,
      '#ffe8a8',
      smoothstep(0.15, 0.55, t),
      1 + beat * 0.08,
      'rgba(255,188,62,0.85)',
    );
  }
}
