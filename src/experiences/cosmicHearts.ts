import {
  drawFooterMessage,
  drawRadialGlow,
  drawStarfield,
  fillVerticalGradient,
  heartPoint2D,
  heartPoint3D,
  project3D,
  rotateX,
  rotateY,
} from './projection.ts';
import {
  clamp01,
  easeOutCubic,
  easeOutQuad,
  hash1,
  lerp,
  lerpRgb,
  qualityCount,
  rgbaStr,
  smoothstep,
  type CreativeExperienceContext,
} from './types.ts';

/**
 * EXPERIENCE 4: I MISS YOU UNIVERSE
 * Tilted 3D orbital rings of multilingual "I miss you" phrases assembling from
 * deep space around a luminous central sun (inner rings orbit faster).
 */
export function renderIMissYouUniverse(ec: CreativeExperienceContext): void {
  const { ctx, width: w, height: h, t, normTime, phrases, quality, beatEnergy, palette } = ec;
  const assemble = easeOutCubic(clamp01(t / 0.72));
  const camZ = 3.25;

  fillVerticalGradient(ctx, w, h, '#02040b', '#0b0820');
  drawStarfield(ctx, w, h, qualityCount(160, quality, ec.settings.particleScale), normTime, 0.85);

  // Luminous central sun + corona
  const sunCenter = project3D(0, 0, 0, w, h, 1.8, camZ, 0.49);
  const sunR = Math.min(w, h) * 0.088 * (0.72 + 0.28 * assemble) * (1 + beatEnergy * 0.22);
  drawRadialGlow(ctx, sunCenter.sx, sunCenter.sy, sunR * 4.2, 'rgba(255,190,92,0.42)', 'rgba(255,120,60,0)');
  drawRadialGlow(ctx, sunCenter.sx, sunCenter.sy, sunR * 1.9, 'rgba(255,235,175,0.88)', 'rgba(255,150,70,0)');
  ctx.fillStyle = '#fff9e6';
  ctx.beginPath();
  ctx.arc(sunCenter.sx, sunCenter.sy, sunR * 0.65, 0, Math.PI * 2);
  ctx.fill();

  const rings = 5;
  const perRing = quality === 'high' ? 20 : quality === 'fast' ? 14 : 10;
  interface DrawItem {
    z: number;
    draw: () => void;
  }
  const items: DrawItem[] = [];

  for (let ri = 0; ri < rings; ri++) {
    const rad = 0.46 + ri * 0.24;
    const tiltX = 0.42 + (ri % 2 === 0 ? 0.16 : -0.18);
    const orbitSpeed = (1.35 - ri * 0.18) * ec.settings.cameraOrbitSpeed;

    for (let j = 0; j < perRing; j++) {
      const baseAng = (j / perRing) * Math.PI * 2 + normTime * orbitSpeed * 0.55;
      const scatterSeed = ri * 100 + j;
      const distOut = (1 - assemble) * (1.8 + hash1(scatterSeed * 7.3) * 1.6);
      const sx = Math.cos(baseAng) * (rad + distOut);
      const sy = (hash1(scatterSeed * 13.7) - 0.5) * (1 - assemble) * 1.8;
      const sz = Math.sin(baseAng) * (rad + distOut);

      const tilted = rotateX(sx, sy, sz, tiltX);
      const pr = project3D(tilted.x, tilted.y, tilted.z, w, h, 1.85, camZ, 0.49);
      if (!pr.visible) continue;

      const phrase = phrases[(ri * 3 + j) % phrases.length];
      const depth = clamp01((1.8 - tilted.z) / 2.9);
      const rgb = lerpRgb(palette.rgbSecondary, palette.rgbPrimary, ri / Math.max(1, rings - 1));
      const fontPx = Math.max(9, Math.round(Math.min(w, h) * 0.017 * pr.scale * (0.8 + 0.35 * depth)));

      items.push({
        z: pr.z,
        draw: () => {
          ctx.save();
          ctx.font = `600 ${fontPx}px ${ec.fontFamily}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.direction = phrase.rtl ? 'rtl' : 'ltr';
          ctx.fillStyle = rgbaStr(rgb, (0.28 + 0.72 * depth) * smoothstep(0, 0.28, t));
          ctx.fillText(phrase.text, pr.sx, pr.sy);
          ctx.restore();
        },
      });
    }
  }

  // Subtle orbital ring guide arcs
  items.sort((a, b) => b.z - a.z);
  for (const it of items) it.draw();

  if (ec.settings.showFooterMessage) {
    drawFooterMessage(
      ctx,
      w,
      h,
      ec.settings.footerMessage.trim() || 'always in my orbit',
      ec.fontFamily,
      palette.accent,
      smoothstep(0.45, 0.85, t),
      1,
      'rgba(125,211,252,0.65)',
    );
  }
}

/**
 * EXPERIENCE 6: LOVE HEART 3D
 * Swirling wireframe bird/light streaks dissolve into a rotating 3D parametric heart
 * constructed purely from multilingual love phrases, glowing with rhythmic heartbeat.
 */
export function renderLoveHeart3D(ec: CreativeExperienceContext): void {
  const { ctx, width: w, height: h, t, normTime, phrases, quality, beatEnergy } = ec;
  const camZ = 2.95;

  fillVerticalGradient(ctx, w, h, '#08030b', '#1b0718');
  drawStarfield(ctx, w, h, qualityCount(90, quality, ec.settings.particleScale), normTime, 0.65, '255,220,235');

  const formProg = easeOutCubic(clamp01(t / 0.68));
  const dustOut = ec.exitDissolve ? smoothstep(0.84, 1.0, t) : 0;
  const rotY = normTime * 0.45 * ec.settings.cameraOrbitSpeed;

  const lub = Math.exp(-Math.pow((((normTime * 1.15) % 1) - 0.14) / 0.06, 2));
  const dub = Math.exp(-Math.pow((((normTime * 1.15) % 1) - 0.32) / 0.08, 2)) * 0.65;
  const pulse = 1 + (lub + dub) * 0.10 + beatEnergy * 0.12;

  // Ambient center glow
  drawRadialGlow(
    ctx,
    w * 0.5,
    h * 0.47,
    Math.min(w, h) * 0.42 * pulse,
    'rgba(255,68,128,0.28)',
    'rgba(255,30,90,0)',
  );

  // Opening wireframe bird/wing streaks flying toward the center heart
  const streakFade = clamp01(1 - formProg * 0.92);
  if (streakFade > 0.03) {
    ctx.save();
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + normTime * 1.4;
      const r = lerp(0.95, 0.15, formProg);
      const bx = w * 0.5 + Math.cos(ang) * r * Math.min(w, h) * 0.45;
      const by = h * 0.46 + Math.sin(ang) * r * Math.min(w, h) * 0.36;
      const flap = Math.sin(normTime * 9 + i * 1.3) * 14;
      ctx.strokeStyle = `rgba(255,190,220,${(streakFade * 0.72).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx - 16, by + flap);
      ctx.quadraticCurveTo(bx - 5, by - 10, bx, by);
      ctx.quadraticCurveTo(bx + 5, by - 10, bx + 16, by + flap);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3D parametric heart phrase shell
  const totalPhrases = qualityCount(145, quality, ec.settings.particleScale);
  interface DrawItem {
    z: number;
    draw: () => void;
  }
  const items: DrawItem[] = [];

  for (let i = 0; i < totalPhrases; i++) {
    const u = hash1(i * 11.7 + 1.1) * Math.PI * 2;
    const v = 0.08 + hash1(i * 23.3 + 4.7) * 0.84;
    const hp = heartPoint3D(u, v);

    // Scatter -> converge into heart -> optional dust dissolve
    const scAng = hash1(i * 7.1) * Math.PI * 2;
    const scR = (1 - formProg) * (1.2 + hash1(i * 17.9) * 1.1) + dustOut * (0.6 + hash1(i * 3.1) * 1.1);
    const x = (hp.x * pulse) + Math.cos(scAng) * scR;
    const y = (hp.y * pulse) + Math.sin(scAng) * scR * 0.85;
    const z = (hp.z * pulse) + (hash1(i * 31.1) - 0.5) * scR * 1.2;

    const rot = rotateY(x, y, z, rotY);
    const pr = project3D(rot.x, rot.y, rot.z, w, h, 1.85, camZ, 0.47);
    if (!pr.visible) continue;

    const phrase = phrases[i % phrases.length];
    const depth = clamp01((1.2 - rot.z) / 2.2);
    const rgb = lerpRgb([255, 56, 108], [255, 206, 224], depth * 0.6 + hash1(i * 5.3) * 0.35);
    const fontPx = Math.max(9, Math.round(Math.min(w, h) * 0.0175 * pr.scale * (0.78 + 0.3 * depth)));
    const alpha = (0.35 + 0.65 * depth) * (1 - dustOut);

    items.push({
      z: pr.z,
      draw: () => {
        ctx.save();
        ctx.font = `700 ${fontPx}px ${ec.fontFamily}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.direction = phrase.rtl ? 'rtl' : 'ltr';
        ctx.fillStyle = rgbaStr(rgb, alpha);
        ctx.fillText(phrase.text, pr.sx, pr.sy);
        ctx.restore();
      },
    });
  }

  items.sort((a, b) => b.z - a.z);
  for (const it of items) it.draw();

  if (ec.settings.showFooterMessage) {
    drawFooterMessage(
      ctx,
      w,
      h,
      ec.settings.footerMessage.trim() || 'my heart beats for you',
      ec.fontFamily,
      '#ffd8e6',
      smoothstep(0.42, 0.85, t),
      1 + (lub + dub) * 0.06,
      'rgba(255,72,126,0.75)',
    );
  }
}

/**
 * Check if normalized point (x, y) in [-1..1] lies inside our sculpted teddy-bear silhouette.
 */
function insideTeddy(x: number, y: number): 'body' | 'ear' | 'muzzle' | 'heart' | null {
  // Center heart held on chest
  const hx = x / 0.27;
  const hy = (y + 0.14) / 0.25;
  if ((hx * hx + hy * hy - 1) ** 3 - hx * hx * hy * hy * hy <= 0) return 'heart';

  // Ears
  if (Math.hypot(x + 0.34, y - 0.66) < 0.18 || Math.hypot(x - 0.34, y - 0.66) < 0.18) return 'ear';
  // Muzzle
  if (Math.hypot(x / 0.18, (y - 0.36) / 0.13) < 1) return 'muzzle';
  // Head
  if (Math.hypot(x / 0.38, (y - 0.44) / 0.32) < 1) return 'body';
  // Torso
  if (Math.hypot(x / 0.44, (y + 0.12) / 0.42) < 1) return 'body';
  // Arms
  if (Math.hypot((x + 0.48) / 0.19, (y + 0.04) / 0.22) < 1) return 'body';
  if (Math.hypot((x - 0.48) / 0.19, (y + 0.04) / 0.22) < 1) return 'body';
  // Feet
  if (Math.hypot((x + 0.24) / 0.20, (y + 0.62) / 0.18) < 1) return 'body';
  if (Math.hypot((x - 0.24) / 0.20, (y + 0.62) / 0.18) < 1) return 'body';

  return null;
}

interface TeddyNode {
  x: number;
  y: number;
  part: 'body' | 'ear' | 'muzzle' | 'heart';
  idx: number;
}

const TEDDY_NODES: TeddyNode[] = (() => {
  const nodes: TeddyNode[] = [];
  let idx = 0;
  for (let r = 0; r < 24; r++) {
    const ny = 0.84 - (r / 23) * 1.62;
    const cols = r % 2 === 0 ? 13 : 12;
    for (let c = 0; c < cols; c++) {
      const nx = -0.68 + ((c + 0.5) / cols) * 1.36;
      const part = insideTeddy(nx, ny);
      if (part) nodes.push({ x: nx, y: ny, part, idx: idx++ });
    }
  }
  return nodes;
})();

/**
 * EXPERIENCE 7: SORRY TEDDY
 * A letter header of multilingual apology phrases unravels row-by-row and knits
 * into a cuddly teddy bear silhouette holding a pulsing glowing heart.
 */
export function renderSorryTeddy(ec: CreativeExperienceContext): void {
  const { ctx, width: w, height: h, t, normTime, phrases, quality, beatEnergy } = ec;
  const minDim = Math.min(w, h);
  const cx = w * 0.5;
  const cy = h * 0.49;

  fillVerticalGradient(ctx, w, h, '#0b0610', '#1c0e18');
  drawStarfield(ctx, w, h, qualityCount(60, quality, ec.settings.particleScale), normTime, 0.45);
  drawRadialGlow(ctx, cx, cy, minDim * 0.46, 'rgba(255,150,180,0.16)', 'rgba(0,0,0,0)');

  const knitProg = easeOutQuad(clamp01((t - 0.08) / 0.72));
  const beat = 1 + Math.sin(normTime * 5.2) * 0.05 + beatEnergy * 0.14;
  const fontPx = Math.max(9, Math.round(minDim * 0.015));

  // Unravelling "FOR YOU" letter header fading gracefully as teddy forms
  const headerAlpha = clamp01(1 - knitProg * 0.85);
  if (headerAlpha > 0.02) {
    ctx.save();
    ctx.font = `700 ${Math.round(minDim * 0.048)}px ${ec.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(255,214,226,${headerAlpha.toFixed(3)})`;
    ctx.fillText('FOR YOU', cx, h * 0.13);
    ctx.restore();
  }

  // Soft plush silhouette underlay so eyes/muzzle/heart pop unmistakably crisp
  if (knitProg > 0.35) {
    const silA = smoothstep(0.35, 0.8, knitProg) * 0.38;
    ctx.fillStyle = `rgba(116,74,56,${silA.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(cx - minDim * 0.16, cy - minDim * 0.30, minDim * 0.082, 0, Math.PI * 2);
    ctx.arc(cx + minDim * 0.16, cy - minDim * 0.30, minDim * 0.082, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, cy - minDim * 0.20, minDim * 0.175, minDim * 0.145, 0, 0, Math.PI * 2);
    ctx.ellipse(cx, cy + minDim * 0.055, minDim * 0.20, minDim * 0.19, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const compactSorry = ['sorry', 'माफ़', 'pardon', 'ごめん', 'آسف', 'क्षमस्व', 'lo siento'];
  const total = TEDDY_NODES.length;
  for (let i = 0; i < total; i++) {
    const node = TEDDY_NODES[i];
    const order = i / Math.max(1, total - 1);
    const local = smoothstep(order * 0.55, order * 0.55 + 0.45, knitProg);

    // Start organized as a neat stacked letter rectangle -> fly down & knit into teddy shape
    const lCol = i % 10;
    const lRow = Math.floor(i / 10);
    const startX = cx + ((lCol / 9) - 0.5) * minDim * 0.62;
    const startY = h * 0.17 + lRow * (minDim * 0.014);

    const heartScale = node.part === 'heart' ? beat : 1;
    const endX = cx + node.x * minDim * 0.46 * heartScale;
    const endY = cy - node.y * minDim * 0.46 * heartScale;

    const px = lerp(startX, endX, local);
    const py = lerp(startY, endY, local);

    const phrase = phrases[i % phrases.length];
    const rawTok = phrase.text.split(/\s+/)[0] || phrase.text;
    const token = rawTok.length > 6 ? compactSorry[i % compactSorry.length] : rawTok;

    const lit = smoothstep(order * 0.85, order * 0.85 + 0.15, clamp01((t - 0.25) / 0.72));
    let rgb: [number, number, number] = [212, 158, 118]; // plush caramel bear
    if (node.part === 'ear') rgb = [234, 184, 146];
    else if (node.part === 'muzzle') rgb = [248, 228, 204];
    else if (node.part === 'heart') rgb = [255, 68, 114];

    const finalRgb = lerpRgb([180, 160, 175], rgb, lit * 0.85 + 0.15);
    ctx.font = `700 ${node.part === 'heart' ? Math.round(fontPx * 1.1) : fontPx}px ${ec.fontFamily}`;
    ctx.direction = phrase.rtl ? 'rtl' : 'ltr';
    ctx.fillStyle = rgbaStr(finalRgb, 0.62 + lit * 0.38);
    ctx.fillText(token, px, py);
  }
  ctx.direction = 'ltr';
  ctx.restore();

  // Crisp teddy muzzle backing, eyes & nose accents drawn ON TOP so face reads unmistakably charming
  if (knitProg > 0.45) {
    const faceA = smoothstep(0.45, 0.82, knitProg);
    const eyeR = Math.max(5, minDim * 0.017);
    ctx.fillStyle = `rgba(245,222,196,${(faceA * 0.9).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy - minDim * 0.155, minDim * 0.068, minDim * 0.044, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(28,16,20,${faceA.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(cx - minDim * 0.068, cy - minDim * 0.212, eyeR, 0, Math.PI * 2);
    ctx.arc(cx + minDim * 0.068, cy - minDim * 0.212, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${(faceA * 0.95).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(cx - minDim * 0.072, cy - minDim * 0.217, eyeR * 0.36, 0, Math.PI * 2);
    ctx.arc(cx + minDim * 0.064, cy - minDim * 0.217, eyeR * 0.36, 0, Math.PI * 2);
    ctx.fill();
    // Little nose + smile
    ctx.fillStyle = `rgba(68,28,36,${faceA.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy - minDim * 0.165, eyeR * 1.15, eyeR * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(68,28,36,${faceA.toFixed(3)})`;
    ctx.lineWidth = Math.max(2, minDim * 0.005);
    ctx.beginPath();
    ctx.arc(cx - minDim * 0.015, cy - minDim * 0.145, minDim * 0.015, 0.1, Math.PI - 0.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + minDim * 0.015, cy - minDim * 0.145, minDim * 0.015, 0.1, Math.PI - 0.1);
    ctx.stroke();
    void heartPoint2D;
  }

  if (ec.settings.showFooterMessage) {
    drawFooterMessage(
      ctx,
      w,
      h,
      ec.settings.footerMessage.trim() || 'I am truly sorry',
      ec.fontFamily,
      '#ffd6e2',
      smoothstep(0.45, 0.85, t),
      beat,
      'rgba(255,90,130,0.65)',
    );
  }
}
