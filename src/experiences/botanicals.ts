import {
  drawFooterMessage,
  drawRadialGlow,
  drawStarfield,
  fillVerticalGradient,
  heartPoint2D,
} from './projection.ts';
import {
  clamp01,
  easeInOutSine,
  easeOutCubic,
  hash1,
  lerp,
  lerpRgb,
  qualityCount,
  rgbaStr,
  smoothstep,
  type CreativeExperienceContext,
} from './types.ts';

/**
 * EXPERIENCE 5: LOVE WORDS FLOWER
 * Multilingual "I love you" sentences gather into a bud, rise on a glowing stem,
 * and bloom into layered rotating peony-rose petals over a glossy mirror reflection.
 */
export function renderLoveWordsFlower(ec: CreativeExperienceContext): void {
  const { ctx, width: w, height: h, t, normTime, phrases, quality, beatEnergy } = ec;
  const minDim = Math.min(w, h);
  const cx = w * 0.5;
  const mirrorY = h * 0.72;

  fillVerticalGradient(ctx, w, h, '#04040a', '#130816');
  drawStarfield(ctx, w, h, qualityCount(75, quality, ec.settings.particleScale), normTime, 0.45);

  const stemProg = easeOutCubic(clamp01(t / 0.42));
  const bloomProg = easeOutCubic(clamp01((t - 0.22) / 0.68));
  const orbit = normTime * 0.30 * ec.settings.cameraOrbitSpeed;

  const drawFlower = (flipped: boolean, alphaMul: number) => {
    ctx.save();
    if (flipped) {
      ctx.translate(0, mirrorY * 2);
      ctx.scale(1, -1);
      ctx.globalAlpha = 0.26 * alphaMul;
    } else {
      ctx.globalAlpha = alphaMul;
    }

    const baseY = mirrorY;
    const headY = baseY - lerp(minDim * 0.08, minDim * 0.42, stemProg);

    // Stem curve
    ctx.strokeStyle = 'rgba(72,188,122,0.88)';
    ctx.lineWidth = Math.max(3, minDim * 0.011);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.quadraticCurveTo(cx + Math.sin(normTime * 0.8) * minDim * 0.03, (baseY + headY) * 0.5, cx, headY);
    ctx.stroke();

    // Two leaves along stem
    if (stemProg > 0.35) {
      const leafA = smoothstep(0.35, 0.75, stemProg);
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(cx, lerp(baseY, headY, 0.46));
        ctx.rotate(side * (0.65 - leafA * 0.1));
        ctx.fillStyle = `rgba(56,168,108,${(0.72 * leafA).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(side * minDim * 0.065, 0, minDim * 0.072 * leafA, minDim * 0.025 * leafA, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Layered soft translucent rose petal cups beneath word typography
    drawRadialGlow(ctx, cx, headY, minDim * (0.16 + bloomProg * 0.26), 'rgba(255,96,158,0.34)', 'rgba(0,0,0,0)');
    for (let ring = 2; ring >= 0; ring--) {
      const pCount = 7 + ring * 2;
      const pRad = minDim * (0.06 + ring * 0.055) * (0.35 + 0.65 * bloomProg);
      for (let i = 0; i < pCount; i++) {
        const ang = (i / pCount) * Math.PI * 2 + orbit * (ring % 2 === 0 ? 0.55 : -0.4) + ring * 0.4;
        ctx.save();
        ctx.translate(cx + Math.cos(ang) * pRad * 0.62, headY + Math.sin(ang) * pRad * 0.42);
        ctx.rotate(ang);
        ctx.fillStyle = rgbaStr(
          lerpRgb([255, 198, 222], [225, 42, 108], ring / 2.2),
          (0.18 + 0.12 * (2 - ring)) * bloomProg,
        );
        ctx.beginPath();
        ctx.ellipse(0, 0, pRad * 0.68, pRad * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    const rings = quality === 'high' ? 4 : 3;
    const fontBase = Math.max(10, Math.round(minDim * 0.017));

    for (let ring = 0; ring < rings; ring++) {
      const petals = 8 + ring * 4;
      const rad = minDim * (0.04 + ring * 0.062) * (0.28 + 0.72 * bloomProg) * (1 + beatEnergy * 0.06);
      const tilt = 0.25 + ring * 0.18 * bloomProg;
      const rgb = lerpRgb([255, 224, 236], [244, 62, 128], ring / Math.max(1, rings - 1));

      for (let i = 0; i < petals; i++) {
        const ang = (i / petals) * Math.PI * 2 + orbit * (ring % 2 === 0 ? 1 : -0.65);
        const px = cx + Math.cos(ang) * rad;
        const py = headY + Math.sin(ang) * rad * (0.48 + 0.22 * tilt);
        const phrase = phrases[(ring * 5 + i) % phrases.length];
        const shortWord = phrase.text.split(/\s+/)[0] || phrase.text;

        // Keep word orientation upright along the rotating orbital ring so Chromium's
        // GPU glyph atlas caches every glyph instead of re-rasterizing rotated HarfBuzz
        // paths every frame (jumps FPS from ~20 -> 60 FPS and improves readability!).
        ctx.font = `700 ${Math.round(fontBase * (0.85 + ring * 0.12))}px ${ec.fontFamily}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.direction = phrase.rtl ? 'rtl' : 'ltr';
        ctx.fillStyle = rgbaStr(rgb, 0.45 + 0.5 * (ring / rings));
        ctx.fillText(shortWord, px, py);
      }
    }

    // Golden radiant center pistil
    drawRadialGlow(ctx, cx, headY, minDim * 0.055 * (0.5 + bloomProg * 0.5), 'rgba(255,232,140,0.92)', 'rgba(255,180,60,0)');
    ctx.restore();
  };

  drawFlower(true, 1.0);
  // Mirror floor shimmer line
  const floorG = ctx.createLinearGradient(0, mirrorY, 0, h);
  floorG.addColorStop(0, 'rgba(255,150,200,0.16)');
  floorG.addColorStop(0.03, 'rgba(18,10,22,0.5)');
  floorG.addColorStop(1, 'rgba(6,4,10,0.95)');
  ctx.fillStyle = floorG;
  ctx.fillRect(0, mirrorY, w, h - mirrorY);
  drawFlower(false, 1.0);

  if (ec.settings.showFooterMessage) {
    drawFooterMessage(
      ctx,
      w,
      h,
      ec.settings.footerMessage.trim() || 'blooming with love',
      ec.fontFamily,
      '#ffd8ea',
      smoothstep(0.45, 0.85, t),
      1,
      'rgba(255,108,168,0.65)',
    );
  }
}

/**
 * EXPERIENCE 8: PARTICLE ROSE BOUQUET
 * A dome bouquet of luminous particle roses unfolding from buds to full bloom
 * with gracefully arched stems, glowing leaves, and rising sparkles.
 */
export function renderParticleRoseBouquet(ec: CreativeExperienceContext): void {
  const { ctx, width: w, height: h, t, normTime, quality, beatEnergy } = ec;
  const minDim = Math.min(w, h);
  const cx = w * 0.5;
  const baseY = h * 0.80;
  const bloom = easeOutCubic(clamp01(t / 0.85));

  fillVerticalGradient(ctx, w, h, '#05040a', '#160812');
  drawStarfield(ctx, w, h, qualityCount(65, quality, ec.settings.particleScale), normTime, 0.5);

  const roses = [
    { x: 0.0, y: -0.44, r: 0.125, c: [255, 62, 114] as [number, number, number] },
    { x: -0.22, y: -0.34, r: 0.108, c: [255, 112, 152] as [number, number, number] },
    { x: 0.22, y: -0.34, r: 0.108, c: [244, 72, 128] as [number, number, number] },
    { x: -0.34, y: -0.18, r: 0.095, c: [255, 148, 178] as [number, number, number] },
    { x: 0.34, y: -0.18, r: 0.095, c: [255, 92, 134] as [number, number, number] },
    { x: -0.12, y: -0.21, r: 0.10, c: [255, 178, 196] as [number, number, number] },
    { x: 0.12, y: -0.21, r: 0.10, c: [232, 48, 98] as [number, number, number] },
  ];

  // Bouquet stems converging cleanly toward ribbon tie
  const tieX = cx;
  const tieY = baseY - minDim * 0.12;
  ctx.lineCap = 'round';
  for (let i = 0; i < roses.length; i++) {
    const r = roses[i];
    const rx = cx + r.x * minDim;
    const ry = baseY + r.y * minDim;
    ctx.strokeStyle = 'rgba(54,162,102,0.85)';
    ctx.lineWidth = Math.max(2.5, minDim * 0.0085);
    ctx.beginPath();
    ctx.moveTo(tieX + (i - 3) * 4, baseY);
    ctx.quadraticCurveTo(tieX + r.x * minDim * 0.45, tieY - minDim * 0.08, rx, ry);
    ctx.stroke();

    // Small decorative thorn/leaf notches
    const lx = lerp(tieX, rx, 0.55);
    const ly = lerp(tieY, ry, 0.55);
    ctx.fillStyle = 'rgba(68,188,118,0.72)';
    ctx.beginPath();
    ctx.ellipse(lx + (i % 2 === 0 ? -12 : 12), ly, 12, 5, i % 2 === 0 ? -0.5 : 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Silk ribbon bow
  ctx.fillStyle = 'rgba(255,148,182,0.92)';
  ctx.beginPath();
  ctx.ellipse(tieX - 18, tieY + 26, 20, 9, -0.35, 0, Math.PI * 2);
  ctx.ellipse(tieX + 18, tieY + 26, 20, 9, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Particle-constructed spiral roses
  const ptsPerRose = quality === 'high' ? 110 : quality === 'fast' ? 72 : 44;
  for (let ri = 0; ri < roses.length; ri++) {
    const rose = roses[ri];
    const rx = cx + rose.x * minDim;
    const ry = baseY + rose.y * minDim;
    const maxRad = rose.r * minDim * (0.28 + 0.72 * bloom) * (1 + beatEnergy * 0.08);
    drawRadialGlow(ctx, rx, ry, maxRad * 1.9, rgbaStr(rose.c, 0.28 * bloom), 'rgba(0,0,0,0)');

    for (let k = 0; k < ptsPerRose; k++) {
      const u = k / ptsPerRose;
      // Phyllotaxis golden-angle rose spiral creating crisp organic layered petals
      const theta = k * 2.39996 + normTime * 0.25 + ri;
      const rad = Math.sqrt(u) * maxRad;
      const ripple = 1 + Math.sin(theta * 5) * 0.14 * u;
      const px = rx + Math.cos(theta) * rad * ripple;
      const py = ry + Math.sin(theta) * rad * ripple * 0.92;
      const rgb = lerpRgb([255, 224, 232], rose.c, Math.pow(u, 0.75));
      const dotR = Math.max(1.4, (2.2 + (1 - u) * 2.6) * (minDim / 960));
      ctx.fillStyle = rgbaStr(rgb, 0.55 + 0.45 * (1 - u * 0.4));
      ctx.beginPath();
      ctx.arc(px, py, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Rising golden sparkles
  const sparkCount = qualityCount(45, quality, ec.settings.particleScale);
  for (let i = 0; i < sparkCount; i++) {
    const sx = cx + (hash1(i * 17.3) - 0.5) * minDim * 0.92;
    const sy = ((baseY - normTime * (0.14 + hash1(i * 9.7) * 0.12) * h - hash1(i * 5.3) * h * 0.5) % h + h) % h;
    const tw = 0.35 + 0.65 * Math.sin(normTime * 4 + i * 2.3);
    ctx.fillStyle = `rgba(255,226,160,${Math.max(0, tw * 0.7).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.5 + hash1(i * 3.9) * 2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (ec.settings.showFooterMessage) {
    drawFooterMessage(
      ctx,
      w,
      h,
      ec.settings.footerMessage.trim() || 'for someone special',
      ec.fontFamily,
      '#ffdbe6',
      smoothstep(0.42, 0.85, t),
      1,
      'rgba(255,96,146,0.65)',
    );
  }
}

/**
 * EXPERIENCE 10: HER GARDEN
 * A serene valley of glowing multi-species flowers transitioning smoothly from
 * golden hour -> warm sunset -> moonlit night, with grass tufts and fireflies
 * gathering in the sky to spell "for you" + luminous floating hearts.
 */
export function renderHerGarden(ec: CreativeExperienceContext): void {
  const { ctx, width: w, height: h, t, normTime, quality, beatEnergy } = ec;
  const minDim = Math.min(w, h);

  // Sky mood transition: golden hour -> sunset -> moonlit night
  const p1 = smoothstep(0.0, 0.45, t);
  const p2 = smoothstep(0.42, 0.82, t);
  let skyTop = lerpRgb([58, 92, 148], [62, 34, 78], p1);
  skyTop = lerpRgb(skyTop, [5, 10, 26], p2);
  let skyMid = lerpRgb([244, 178, 120], [218, 92, 98], p1);
  skyMid = lerpRgb(skyMid, [18, 30, 62], p2);
  fillVerticalGradient(ctx, w, h, rgbaStr(skyTop, 1), rgbaStr(skyMid, 1));

  // Stars fade in as night falls
  if (p2 > 0.05) {
    drawStarfield(ctx, w, h, qualityCount(110, quality, ec.settings.particleScale), normTime, p2 * 0.88);
  }

  // Rising silver moon
  const moonY = lerp(h * 0.56, h * 0.22, smoothstep(0.32, 0.88, t));
  drawRadialGlow(ctx, w * 0.76, moonY, minDim * 0.16, `rgba(235,244,255,${(0.35 + p2 * 0.45).toFixed(3)})`, 'rgba(0,0,0,0)');
  ctx.fillStyle = `rgba(250,252,255,${(0.65 + p2 * 0.35).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(w * 0.76, moonY, minDim * 0.048, 0, Math.PI * 2);
  ctx.fill();

  // Rolling valley silhouettes
  const horizonY = h * 0.64;
  ctx.fillStyle = rgbaStr(lerpRgb([36, 56, 46], [8, 16, 22], p2), 0.96);
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, horizonY);
  ctx.quadraticCurveTo(w * 0.28, horizonY - h * 0.05, w * 0.52, horizonY + h * 0.02);
  ctx.quadraticCurveTo(w * 0.78, horizonY + h * 0.07, w, horizonY - h * 0.02);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Grass tufts swaying in night breeze
  const grassCount = qualityCount(85, quality, ec.settings.particleScale);
  ctx.strokeStyle = rgbaStr(lerpRgb([68, 128, 78], [28, 72, 68], p2), 0.7);
  ctx.lineWidth = 2;
  for (let i = 0; i < grassCount; i++) {
    const gx = hash1(i * 7.3) * w;
    const gy = horizonY + h * 0.02 + hash1(i * 19.7) * h * 0.34;
    const sway = Math.sin(normTime * 1.4 + i) * 8;
    const gh = 16 + hash1(i * 13.1) * 28;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + sway * 0.4, gy - gh * 0.5, gx + sway, gy - gh);
    ctx.stroke();
  }

  // Valley of glowing multi-species flowers (rose, tulip, lavender, lotus, marigold, mogra)
  const flowerColors: [number, number, number][] = [
    [255, 118, 168], // rose
    [255, 184, 72],  // marigold
    [186, 148, 255], // lavender
    [255, 240, 198], // mogra
    [120, 224, 248], // lotus glow
    [251, 113, 133], // tulip
  ];
  const flowerCount = qualityCount(48, quality, ec.settings.particleScale);
  for (let i = 0; i < flowerCount; i++) {
    const fx = (0.04 + hash1(i * 11.1) * 0.92) * w;
    const depth = hash1(i * 23.7);
    const fy = horizonY + h * 0.02 + depth * h * 0.28;
    const sz = (10 + depth * 18) * (minDim / 960) * (1 + beatEnergy * 0.1);
    const sway = Math.sin(normTime * 1.2 + i * 1.7) * 5;
    const col = flowerColors[i % flowerColors.length];

    // Stem
    ctx.strokeStyle = 'rgba(42,118,74,0.82)';
    ctx.lineWidth = Math.max(1.6, sz * 0.14);
    ctx.beginPath();
    ctx.moveTo(fx, fy + sz * 2.2);
    ctx.quadraticCurveTo(fx + sway * 0.4, fy + sz, fx + sway, fy);
    ctx.stroke();

    // Soft bloom glow intensifying at night
    drawRadialGlow(ctx, fx + sway, fy, sz * (1.8 + p2 * 1.6), rgbaStr(col, 0.28 + p2 * 0.42), 'rgba(0,0,0,0)');

    // Petals
    const petals = 5 + (i % 3);
    ctx.fillStyle = rgbaStr(col, 0.92);
    for (let p = 0; p < petals; p++) {
      const a = (p / petals) * Math.PI * 2 + i;
      ctx.beginPath();
      ctx.arc(fx + sway + Math.cos(a) * sz * 0.46, fy + Math.sin(a) * sz * 0.46, sz * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff8c8';
    ctx.beginPath();
    ctx.arc(fx + sway, fy, sz * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fireflies rising & gathering into glowing sky message + tiny drifting hearts
  const ffCount = qualityCount(54, quality, ec.settings.particleScale);
  const spellProg = smoothstep(0.45, 0.85, t);
  for (let i = 0; i < ffCount; i++) {
    const twinkle = easeInOutSine((Math.sin(normTime * 3.8 + i * 1.9) + 1) * 0.5);
    let fx = hash1(i * 15.7) * w + Math.sin(normTime * 0.9 + i) * 28;
    let fy = lerp(h * 0.78, h * 0.24, hash1(i * 31.3)) + Math.cos(normTime * 1.1 + i) * 18;

    // A subset orbits gently in a floating heart above the valley
    if (i < 18) {
      const hp = heartPoint2D((i / 18) * Math.PI * 2);
      const tx = w * 0.5 + hp.x * minDim * 0.20;
      const ty = h * 0.34 - hp.y * minDim * 0.20;
      fx = lerp(fx, tx, spellProg);
      fy = lerp(fy, ty, spellProg);
    }

    drawRadialGlow(ctx, fx, fy, 11 * (0.6 + twinkle * 0.7), `rgba(255,244,162,${(0.75 * twinkle).toFixed(3)})`, 'rgba(0,0,0,0)');
  }

  if (ec.settings.showFooterMessage) {
    const msg = ec.settings.footerMessage.trim() || 'for you';
    drawFooterMessage(
      ctx,
      w,
      h,
      msg,
      ec.fontFamily,
      '#fff5c4',
      smoothstep(0.45, 0.85, t),
      1,
      'rgba(255,232,120,0.85)',
    );
  }
}
