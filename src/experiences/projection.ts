import { clamp01, hash1 } from './types.ts';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ProjectedPoint {
  sx: number;
  sy: number;
  scale: number;
  z: number;
  visible: boolean;
}

export function rotateY(x: number, y: number, z: number, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: x * c + z * s, y, z: -x * s + z * c };
}

export function rotateX(x: number, y: number, z: number, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x, y: y * c - z * s, z: y * s + z * c };
}

export function project3D(
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  fov = 1.65,
  camZ = 3.2,
  centerY = 0.5,
): ProjectedPoint {
  const dz = z + camZ;
  if (dz <= 0.15) return { sx: 0, sy: 0, scale: 0, z: dz, visible: false };
  const minDim = Math.min(width, height);
  const scale = fov / dz;
  return {
    sx: width * 0.5 + x * scale * minDim * 0.48,
    sy: height * centerY - y * scale * minDim * 0.48,
    scale,
    z: dz,
    visible: true,
  };
}

export function fillVerticalGradient(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  top: string,
  bottom: string,
): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function drawRadialGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  innerColor: string,
  outerColor = 'rgba(0,0,0,0)',
): void {
  if (radius <= 1) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, innerColor);
  g.addColorStop(1, outerColor);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

export function drawStarfield(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  count: number,
  normTime: number,
  alpha = 0.8,
  tint = '255,245,235',
): void {
  for (let i = 0; i < count; i++) {
    const sx = hash1(i * 19.7 + 1.3) * w;
    const sy = hash1(i * 31.3 + 4.9) * h * 0.88;
    const r = 0.7 + hash1(i * 7.1) * 1.9;
    const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(normTime * (1.2 + hash1(i * 5.3) * 2.4) + i));
    ctx.fillStyle = `rgba(${tint},${(alpha * tw).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  rot: number,
  fill: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(ang) * r;
    const py = Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawFooterMessage(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  text: string,
  fontFamily: string,
  color: string,
  alpha: number,
  beatScale = 1,
  glowColor?: string,
): void {
  const clean = text.trim();
  if (!clean || alpha <= 0.01) return;
  const px = Math.max(18, Math.round(Math.min(w, h) * 0.042 * beatScale));
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.font = `600 ${px}px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (glowColor) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = Math.max(8, px * 0.45);
  }
  ctx.fillStyle = color;
  ctx.fillText(clean, w * 0.5, h * 0.90);
  ctx.restore();
}

/**
 * Classic smooth parametric heart curve returning normalized coords roughly in [-1..1].
 */
export function heartPoint2D(u: number): { x: number; y: number } {
  const x = 16 * Math.pow(Math.sin(u), 3);
  const y = 13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u);
  return { x: x / 17, y: (y + 2.2) / 16 };
}

/**
 * 3D volumetric heart surface sampling using parametric layers.
 */
export function heartPoint3D(u: number, v: number): Vec3 {
  const p = heartPoint2D(u);
  const profile = Math.sin(v * Math.PI);
  const z = (Math.cos(v * Math.PI) * 0.48) * (0.45 + 0.55 * Math.hypot(p.x, p.y));
  return {
    x: p.x * profile,
    y: p.y * profile,
    z,
  };
}
