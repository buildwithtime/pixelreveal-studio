import {
  drawFooterMessage,
  drawFourPointStar,
  drawRadialGlow,
  drawStarfield,
  fillVerticalGradient,
  project3D,
  rotateY,
} from './projection.ts';
import {
  clamp01,
  easeInOutSine,
  hash1,
  lerp,
  lerpRgb,
  qualityCount,
  rgbaStr,
  smoothstep,
  type CreativeExperienceContext,
} from './types.ts';

/**
 * EXPERIENCE 3: CHRISTMAS TREE OF SENTENCES
 * 3D spiralling conical tree written in multilingual sentences, glowing star,
 * twinkling lights, gift boxes beneath, falling snow, orbiting camera.
 */
export function renderChristmasTreeSentences(ec: CreativeExperienceContext): void {
  const { ctx, width: w, height: h, t, normTime, phrases, quality, beatEnergy, palette } = ec;
  const orbit = normTime * 0.42 * ec.settings.cameraOrbitSpeed;

  fillVerticalGradient(ctx, w, h, '#020612', '#091628');
  drawStarfield(ctx, w, h, qualityCount(110, quality, ec.settings.particleScale), normTime, 0.72);

  // Soft snow ground plane glow
  drawRadialGlow(ctx, w * 0.5, h * 0.80, Math.min(w, h) * 0.46, 'rgba(130,190,255,0.12)', 'rgba(0,0,0,0)');

  // Tree spiral sentences (drawn bottom -> top as t progresses from 0.0 -> 0.78)
  const drawProg = clamp01(t / 0.78);
  const segCount = qualityCount(190, quality, ec.settings.particleScale);
  const treeH = 1.65;
  const treeBaseY = -0.82;
  const maxR = 0.78;
  const turns = 9.5;
  const camZ = 3.05;

  interface DrawItem {
    z: number;
    draw: () => void;
  }
  const items: DrawItem[] = [];

  for (let i = 0; i < segCount; i++) {
    const u = i / Math.max(1, segCount - 1);
    if (u > drawProg) break;

    const ang = u * turns * Math.PI * 2 + orbit;
    const rad = maxR * (1 - u * 0.94);
    const y = treeBaseY + u * treeH;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    const pr = project3D(x, y, z, w, h, 1.85, camZ, 0.53);
    if (!pr.visible) continue;

    const phrase = phrases[i % phrases.length];
    const depthFade = clamp01((1.6 - (z - 0)) / 2.2);
    const appear = smoothstep(u - 0.04, u + 0.02, drawProg);
    const isFresh = clamp01(1 - (drawProg - u) * 14);
    const sz = Math.max(9, Math.round(Math.min(w, h) * 0.0155 * pr.scale * (0.85 + 0.25 * (1 - u))));
    const baseRgb = lerpRgb([34, 197, 94], [187, 247, 208], u * 0.65);
    const col = lerpRgb(baseRgb, [255, 232, 160], isFresh * 0.9);

    items.push({
      z: pr.z,
      draw: () => {
        ctx.save();
        ctx.font = `600 ${sz}px ${ec.fontFamily}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.direction = phrase.rtl ? 'rtl' : 'ltr';
        ctx.fillStyle = rgbaStr(col, (0.35 + 0.65 * depthFade) * appear);
        ctx.fillText(phrase.text, pr.sx, pr.sy);
        ctx.restore();
      },
    });
  }

  // Twinkling ornament lights nested on tree cone
  const lightCount = qualityCount(64, quality, ec.settings.particleScale);
  const ornamentColors: [number, number, number][] = [
    [255, 86, 114],
    [255, 214, 96],
    [96, 205, 255],
    [255, 255, 255],
    [167, 139, 250],
  ];
  for (let i = 0; i < lightCount; i++) {
    const u = 0.04 + hash1(i * 11.7) * 0.90;
    if (u > drawProg) continue;
    const ang = hash1(i * 23.1) * Math.PI * 2 + orbit;
    const rad = maxR * (1 - u * 0.93) * 1.03;
    const y = treeBaseY + u * treeH;
    const pr = project3D(Math.cos(ang) * rad, y, Math.sin(ang) * rad, w, h, 1.85, camZ, 0.53);
    if (!pr.visible) continue;
    const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(normTime * (2.5 + hash1(i * 5.7) * 3.5) + i * 2.1));
    const rgb = ornamentColors[i % ornamentColors.length];
    const r = Math.max(2.5, Math.min(w, h) * 0.0085 * pr.scale * (0.85 + tw * 0.45 + beatEnergy * 0.35));

    items.push({
      z: pr.z,
      draw: () => {
        if (quality !== 'off') {
          drawRadialGlow(ctx, pr.sx, pr.sy, r * 3.4, rgbaStr(rgb, 0.55 * tw), rgbaStr(rgb, 0));
        }
        ctx.fillStyle = rgbaStr(lerpRgb(rgb, [255, 255, 255], 0.45), 0.75 + 0.25 * tw);
        ctx.beginPath();
        ctx.arc(pr.sx, pr.sy, r, 0, Math.PI * 2);
        ctx.fill();
      },
    });
  }

  // Gift boxes arranged around base
  const giftSpecs = [
    { x: -0.58, z: 0.36, s: 0.16, c: [220, 56, 86] as [number, number, number], r: [255, 218, 102] as [number, number, number] },
    { x: -0.26, z: 0.52, s: 0.13, c: [46, 134, 222] as [number, number, number], r: [255, 255, 255] as [number, number, number] },
    { x: 0.30, z: 0.48, s: 0.15, c: [38, 166, 104] as [number, number, number], r: [255, 200, 86] as [number, number, number] },
    { x: 0.62, z: 0.25, s: 0.14, c: [180, 90, 220] as [number, number, number], r: [255, 232, 160] as [number, number, number] },
  ];
  const giftReveal = smoothstep(0.18, 0.55, t);
  if (giftReveal > 0.01) {
    for (const gf of giftSpecs) {
      const p = rotateY(gf.x, treeBaseY - 0.06, gf.z, orbit * 0.4);
      const pr = project3D(p.x, p.y, p.z, w, h, 1.85, camZ, 0.53);
      if (!pr.visible) continue;
      const box = Math.min(w, h) * gf.s * pr.scale * giftReveal;
      items.push({
        z: pr.z,
        draw: () => {
          ctx.fillStyle = rgbaStr(gf.c, 0.92 * giftReveal);
          ctx.fillRect(pr.sx - box * 0.5, pr.sy - box * 0.4, box, box * 0.8);
          ctx.fillStyle = rgbaStr(gf.r, 0.95 * giftReveal);
          ctx.fillRect(pr.sx - box * 0.09, pr.sy - box * 0.4, box * 0.18, box * 0.8);
          ctx.fillRect(pr.sx - box * 0.5, pr.sy - box * 0.07, box, box * 0.14);
        },
      });
    }
  }

  items.sort((a, b) => b.z - a.z);
  for (const it of items) it.draw();

  // Radiant crown star at top
  const starAppear = smoothstep(0.60, 0.88, t);
  if (starAppear > 0.01) {
    const top = project3D(0, treeBaseY + treeH + 0.09, 0, w, h, 1.85, camZ, 0.53);
    const sr = Math.min(w, h) * 0.055 * starAppear * (1 + Math.sin(normTime * 3.1) * 0.08 + beatEnergy * 0.25);
    drawRadialGlow(ctx, top.sx, top.sy, sr * 3.4, 'rgba(255,228,120,0.68)', 'rgba(255,190,60,0)');
    drawFourPointStar(ctx, top.sx, top.sy, sr, sr * 0.34, normTime * 0.5, '#fff6cc');
    drawFourPointStar(ctx, top.sx, top.sy, sr * 0.72, sr * 0.24, normTime * 0.5 + Math.PI / 4, '#ffd166');
  }

  // Falling snow overlay
  const snowCount = qualityCount(95, quality, ec.settings.particleScale);
  for (let i = 0; i < snowCount; i++) {
    const sx = ((hash1(i * 13.3) + Math.sin(normTime * 0.7 + i) * 0.03) % 1) * w;
    const sy = ((hash1(i * 29.7) + normTime * (0.10 + hash1(i * 7.7) * 0.09)) % 1) * h;
    const r = 1.0 + hash1(i * 3.1) * 2.6;
    ctx.fillStyle = `rgba(240,248,255,${(0.32 + hash1(i * 5.1) * 0.5).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx < 0 ? sx + w : sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (ec.settings.showFooterMessage) {
    drawFooterMessage(
      ctx,
      w,
      h,
      ec.settings.footerMessage.trim() || 'Merry Christmas',
      ec.fontFamily,
      palette.accent,
      smoothstep(0.55, 0.9, t),
      1,
      'rgba(255,214,112,0.6)',
    );
  }
}

interface BranchSeg {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
  depth: number;
  thick: number;
}

function buildProceduralTree(seed: number, maxDepth: number): { segments: BranchSeg[]; tips: { x: number; y: number; z: number; seed: number }[] } {
  const segments: BranchSeg[] = [];
  const tips: { x: number; y: number; z: number; seed: number }[] = [];

  const grow = (
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    len: number,
    depth: number,
    s: number,
  ) => {
    const x1 = x + dx * len;
    const y1 = y + dy * len;
    const z1 = z + dz * len;
    segments.push({ x0: x, y0: y, z0: z, x1, y1, z1, depth, thick: Math.max(0.008, (maxDepth + 1 - depth) * 0.015) });

    if (depth >= maxDepth) {
      tips.push({ x: x1, y: y1, z: z1, seed: s });
      return;
    }

    const kids = depth < 2 ? 3 : 2;
    for (let k = 0; k < kids; k++) {
      const ks = s * 17.3 + k * 7.1 + depth * 3.7;
      const spread = 0.42 + hash1(ks) * 0.34;
      const yaw = (k / kids) * Math.PI * 2 + hash1(ks + 2.3) * 1.1;
      const ndx = dx * 0.65 + Math.cos(yaw) * spread;
      const ndy = Math.max(0.28, dy * 0.78 + 0.14);
      const ndz = dz * 0.65 + Math.sin(yaw) * spread;
      const mag = Math.hypot(ndx, ndy, ndz) || 1;
      grow(x1, y1, z1, ndx / mag, ndy / mag, ndz / mag, len * (0.68 + hash1(ks + 5.1) * 0.14), depth + 1, ks);
    }
  };

  grow(0, -0.82, 0, 0, 1, 0, 0.56, 0, seed);
  return { segments, tips };
}

const SAKURA_TREE = buildProceduralTree(42.7, 4);

/**
 * EXPERIENCE 9: CODE SAKURA
 * 4-stage cherry blossom tree:
 *  1) Cyan wireframe skeleton drawing itself
 *  2) Sculpted dark sakura wood branches
 *  3) Dense pink blossom clusters erupting on tips
 *  4) Gentle falling petals sweeping through moonlight
 */
export function renderCodeSakura(ec: CreativeExperienceContext): void {
  const { ctx, width: w, height: h, t, normTime, quality, beatEnergy } = ec;
  const orbit = (normTime * 0.24 * ec.settings.cameraOrbitSpeed) - 0.3;
  const camZ = 3.0;

  fillVerticalGradient(ctx, w, h, '#050814', '#160d20');
  drawStarfield(ctx, w, h, qualityCount(95, quality, ec.settings.particleScale), normTime, 0.68);
  drawRadialGlow(ctx, w * 0.5, h * 0.28, Math.min(w, h) * 0.44, 'rgba(255,182,210,0.14)', 'rgba(0,0,0,0)');

  // Ground reflection horizon
  ctx.fillStyle = 'rgba(255,165,205,0.08)';
  ctx.fillRect(0, h * 0.77, w, 2);

  const wireStage = clamp01(t / 0.34);
  const woodStage = smoothstep(0.24, 0.56, t);
  const bloomStage = smoothstep(0.42, 0.80, t);
  const fallStage = smoothstep(0.62, 1.0, t);

  // Subtle floating code token backdrop in stage 1
  if (wireStage < 1 || woodStage < 0.85) {
    const codeAlpha = (1 - woodStage * 0.75) * 0.22;
    ctx.font = `500 ${Math.max(10, Math.round(Math.min(w, h) * 0.015))}px monospace`;
    ctx.fillStyle = `rgba(94,234,212,${codeAlpha.toFixed(3)})`;
    const tokens = ['branch()', 'grow(len)', 'blossom++', 'sin(θ)', 'petal.y--', 'bloom()'];
    for (let i = 0; i < 16; i++) {
      const tx = hash1(i * 19.3) * w;
      const ty = hash1(i * 7.7) * h * 0.74;
      ctx.fillText(tokens[i % tokens.length], tx, ty);
    }
  }

  // Draw branches
  const sortedSegs = SAKURA_TREE.segments.map((seg) => {
    const a = rotateY(seg.x0, seg.y0, seg.z0, orbit);
    const b = rotateY(seg.x1, seg.y1, seg.z1, orbit);
    return { seg, a, b, z: (a.z + b.z) * 0.5 };
  }).sort((u, v) => v.z - u.z);

  for (const { seg, a, b } of sortedSegs) {
    const depthStart = seg.depth * 0.16;
    const localWire = clamp01((wireStage - depthStart) / 0.28);
    if (localWire <= 0) continue;
    const p0 = project3D(a.x, a.y, a.z, w, h, 1.78, camZ, 0.52);
    const p1 = project3D(
      lerp(a.x, b.x, localWire),
      lerp(a.y, b.y, localWire),
      lerp(a.z, b.z, localWire),
      w,
      h,
      1.78,
      camZ,
      0.52,
    );
    if (!p0.visible || !p1.visible) continue;

    // Wireframe neon skeleton fading into sculpted warm cherry wood
    if (woodStage < 0.98) {
      ctx.strokeStyle = `rgba(94,234,212,${((1 - woodStage) * 0.85).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.2, seg.thick * Math.min(w, h) * 0.42 * p0.scale);
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.stroke();
    }
    if (woodStage > 0.01) {
      ctx.strokeStyle = `rgba(96,56,64,${(woodStage * 0.96).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.8, seg.thick * Math.min(w, h) * 0.72 * p0.scale);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.stroke();
    }
  }

  // Blossom clusters erupting around tips
  if (bloomStage > 0.01) {
    const blossomsPerTip = quality === 'high' ? 8 : quality === 'fast' ? 5 : 3;
    const pinkPalette: [number, number, number][] = [
      [255, 192, 214],
      [255, 148, 190],
      [255, 224, 236],
      [244, 114, 168],
    ];
    for (let i = 0; i < SAKURA_TREE.tips.length; i++) {
      const tip = SAKURA_TREE.tips[i];
      for (let b = 0; b < blossomsPerTip; b++) {
        const s = tip.seed * 13.7 + b * 4.3;
        const ox = (hash1(s) - 0.5) * 0.24;
        const oy = (hash1(s + 1.1) - 0.45) * 0.22;
        const oz = (hash1(s + 2.2) - 0.5) * 0.24;
        const rp = rotateY(tip.x + ox, tip.y + oy, tip.z + oz, orbit);
        const pr = project3D(rp.x, rp.y, rp.z, w, h, 1.78, camZ, 0.52);
        if (!pr.visible) continue;
        const local = smoothstep(hash1(s + 3.3) * 0.5, 1.0, bloomStage);
        if (local <= 0.01) continue;
        const r = Math.min(w, h) * (0.012 + hash1(s + 4.4) * 0.014) * pr.scale * local * (1 + beatEnergy * 0.2);
        const rgb = pinkPalette[(i + b) % pinkPalette.length];
        if (quality === 'high' && b === 0) {
          drawRadialGlow(ctx, pr.sx, pr.sy, r * 2.5, rgbaStr(rgb, 0.30 * local), rgbaStr(rgb, 0));
        }
        ctx.fillStyle = rgbaStr(rgb, 0.84 * local);
        ctx.beginPath();
        ctx.arc(pr.sx, pr.sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Drifting falling sakura petals
  const petalCount = qualityCount(85, quality, ec.settings.particleScale);
  if (fallStage > 0.01) {
    for (let i = 0; i < petalCount; i++) {
      const px = ((hash1(i * 17.3) + normTime * (0.06 + hash1(i * 5.9) * 0.06) + Math.sin(normTime * 1.8 + i) * 0.03) % 1) * w;
      const py = ((0.18 + hash1(i * 23.7) * 0.65 + normTime * (0.08 + hash1(i * 9.3) * 0.07)) % 1) * h;
      const rx = 3 + hash1(i * 11.1) * 4.5;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(normTime * 1.9 + i);
      ctx.fillStyle = `rgba(255,182,210,${(0.75 * fallStage).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, rx * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  if (ec.settings.showFooterMessage) {
    drawFooterMessage(
      ctx,
      w,
      h,
      ec.settings.footerMessage.trim() || 'spring in motion',
      ec.fontFamily,
      '#ffd6e7',
      smoothstep(0.55, 0.9, t),
      1,
      'rgba(255,130,180,0.65)',
    );
  }
}

const SEASON_TREE = buildProceduralTree(91.3, 4);

/**
 * EXPERIENCE 11: ONE TREE FOUR SEASONS
 * A single living tree growing from roots and morphing via an upward light wave
 * across Spring (pink sakura), Summer (lush green + fireflies), Autumn (amber/red
 * falling leaves), and Winter (bare branches + falling snow).
 */
export function renderOneTreeFourSeasons(ec: CreativeExperienceContext): void {
  const { ctx, width: w, height: h, t, normTime, quality } = ec;
  const mode = ec.settings.seasonMode ?? 'cycle';
  const orbit = normTime * 0.16 * ec.settings.cameraOrbitSpeed;
  const camZ = 3.05;

  // Map timeline t -> season coordinate s ∈ [0..4)
  let sCoord = t * 3.999;
  if (mode === 'spring') sCoord = 0.4;
  else if (mode === 'summer') sCoord = 1.4;
  else if (mode === 'autumn') sCoord = 2.4;
  else if (mode === 'winter') sCoord = 3.4;

  const sIdx = Math.floor(sCoord) % 4;
  const sFrac = sCoord - Math.floor(sCoord);

  const skyTops: [number, number, number][] = [
    [22, 16, 40],   // Spring dusk
    [10, 32, 58],   // Summer twilight
    [42, 18, 22],   // Autumn sunset
    [8, 16, 32],    // Winter night
  ];
  const skyBots: [number, number, number][] = [
    [86, 52, 82],
    [24, 96, 118],
    [142, 62, 34],
    [28, 48, 78],
  ];
  const nextIdx = (sIdx + 1) % 4;
  const blendSky = mode === 'cycle' ? smoothstep(0.68, 1.0, sFrac) : 0;
  fillVerticalGradient(
    ctx,
    w,
    h,
    rgbaStr(lerpRgb(skyTops[sIdx], skyTops[nextIdx], blendSky), 1),
    rgbaStr(lerpRgb(skyBots[sIdx], skyBots[nextIdx], blendSky), 1),
  );

  // Soft ground hill
  ctx.fillStyle = sIdx === 3 ? 'rgba(218,234,252,0.22)' : 'rgba(18,24,22,0.55)';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.89, w * 0.72, h * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();

  const growProg = mode === 'cycle' ? clamp01(t / 0.22) : 1;

  // Draw roots + tree skeleton
  const sortedSegs = SEASON_TREE.segments.map((seg) => {
    const a = rotateY(seg.x0, seg.y0, seg.z0, orbit);
    const b = rotateY(seg.x1, seg.y1, seg.z1, orbit);
    return { seg, a, b, z: (a.z + b.z) * 0.5 };
  }).sort((u, v) => v.z - u.z);

  for (const { seg, a, b } of sortedSegs) {
    const localGrow = clamp01((growProg - seg.depth * 0.1) / 0.45);
    if (localGrow <= 0) continue;
    const p0 = project3D(a.x, a.y, a.z, w, h, 1.78, camZ, 0.52);
    const p1 = project3D(lerp(a.x, b.x, localGrow), lerp(a.y, b.y, localGrow), lerp(a.z, b.z, localGrow), w, h, 1.78, camZ, 0.52);
    if (!p0.visible || !p1.visible) continue;
    ctx.strokeStyle = sIdx === 3 ? 'rgba(205,216,232,0.9)' : 'rgba(72,48,38,0.96)';
    ctx.lineWidth = Math.max(2, seg.thick * Math.min(w, h) * 0.78 * p0.scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.stroke();
  }

  // Upward seasonal light wave band during cycle transitions
  if (mode === 'cycle' && sFrac > 0.65) {
    const waveY = lerp(h * 0.82, h * 0.18, (sFrac - 0.65) / 0.35);
    drawRadialGlow(ctx, w * 0.5, waveY, Math.min(w, h) * 0.35, 'rgba(255,245,200,0.22)', 'rgba(255,245,200,0)');
  }

  // Canopy foliage (Spring = pink, Summer = green, Autumn = amber/crimson, Winter = frosted snow caps)
  const leafPalettes: [number, number, number][][] = [
    [[255, 180, 210], [255, 140, 185], [255, 224, 236]],
    [[52, 199, 108], [34, 158, 78], [134, 239, 172]],
    [[251, 146, 60], [239, 68, 68], [252, 211, 77]],
    [[224, 240, 255], [255, 255, 255], [186, 224, 255]],
  ];

  const leavesPerTip = quality === 'high' ? 7 : quality === 'fast' ? 5 : 3;
  const canopyScale = sIdx === 3 ? 0.52 : 1.0;

  for (let i = 0; i < SEASON_TREE.tips.length; i++) {
    const tip = SEASON_TREE.tips[i];
    for (let b = 0; b < leavesPerTip; b++) {
      const s = tip.seed * 19.3 + b * 5.7;
      const ox = (hash1(s) - 0.5) * 0.25;
      const oy = (hash1(s + 1.4) - 0.45) * 0.22;
      const oz = (hash1(s + 2.8) - 0.5) * 0.25;
      const rp = rotateY(tip.x + ox, tip.y + oy, tip.z + oz, orbit);
      const pr = project3D(rp.x, rp.y, rp.z, w, h, 1.78, camZ, 0.52);
      if (!pr.visible) continue;
      const baseRgb = lerpRgb(leafPalettes[sIdx][b % 3], leafPalettes[nextIdx][b % 3], blendSky);
      const r = Math.min(w, h) * (0.015 + hash1(s + 4.1) * 0.016) * pr.scale * growProg * canopyScale;
      ctx.fillStyle = rgbaStr(baseRgb, sIdx === 3 ? 0.55 : 0.88);
      ctx.beginPath();
      ctx.arc(pr.sx, pr.sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Seasonal atmospheric particles (petals / fireflies / falling leaves / snow)
  const pCount = qualityCount(65, quality, ec.settings.particleScale);
  for (let i = 0; i < pCount; i++) {
    const drift = normTime * (0.08 + hash1(i * 4.3) * 0.08);
    const px = ((hash1(i * 11.7) + Math.sin(normTime * 1.4 + i) * 0.04) % 1) * w;
    const py = ((hash1(i * 29.1) + (sIdx === 1 ? -drift * 0.4 : drift)) % 1) * h;
    const rgb = leafPalettes[sIdx][i % 3];
    if (sIdx === 1) {
      // Glowing summer fireflies
      const tw = easeInOutSine((Math.sin(normTime * 4 + i * 2.1) + 1) * 0.5);
      drawRadialGlow(ctx, px < 0 ? px + w : px, py < 0 ? py + h : py, 8, rgbaStr([253, 240, 138], 0.85 * tw), 'rgba(0,0,0,0)');
    } else {
      ctx.fillStyle = rgbaStr(rgb, 0.78);
      ctx.beginPath();
      ctx.ellipse(px < 0 ? px + w : px, py < 0 ? py + h : py, sIdx === 3 ? 2.4 : 4.6, sIdx === 3 ? 2.4 : 2.8, normTime + i, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Season title badge
  const labels = ['SPRING · SAKURA', 'SUMMER · CANOPY', 'AUTUMN · AMBER', 'WINTER · SNOW'];
  ctx.save();
  ctx.font = `600 ${Math.max(12, Math.round(Math.min(w, h) * 0.022))}px ${ec.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.fillText(labels[sIdx], w * 0.5, h * 0.11);
  ctx.restore();

  if (ec.settings.showFooterMessage) {
    drawFooterMessage(
      ctx,
      w,
      h,
      ec.settings.footerMessage.trim() || 'through every season',
      ec.fontFamily,
      '#fff5ec',
      0.85,
      1,
      'rgba(255,220,180,0.45)',
    );
  }
}
