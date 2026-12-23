import type { TitleOverlaySettings } from '../types.ts';

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const u = 1 - t;
  return 1 - u * u * u;
}

/**
 * Draws a crisp, monospace text-only title/handle overlay directly onto a 2D canvas context.
 * Uses zero photographic elements and matches identically between live preview, PNG snapshots,
 * and 1080x1920 / 1920x1080 MP4 exports.
 */
export function drawTitleOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number,
  settings: TitleOverlaySettings,
  fontFamily: string,
  exitDissolve = false,
): void {
  if (!settings.enabled) return;
  const title = settings.title.trim();
  const subtitle = settings.subtitle.trim();
  if (!title && !subtitle) return;

  const fadeStart = Math.max(0, Math.min(0.92, settings.fadeInAt));
  const fadeIn = easeOutCubic(clamp01((progress - fadeStart) / 0.14));
  let alpha = fadeIn;
  if (exitDissolve && progress > 0.86) {
    alpha *= clamp01((1 - progress) / 0.12);
  }
  if (alpha <= 0.01) return;

  const baseScale = Math.min(width, height) / 1080;
  const sizeMul = Math.max(0.6, Math.min(1.8, settings.size));
  const titlePx = Math.round(44 * baseScale * sizeMul);
  const subPx = Math.round(24 * baseScale * sizeMul);
  const gapPx = Math.round(12 * baseScale * sizeMul);

  let anchorY: number;
  if (settings.position === 'top') {
    anchorY = height * 0.09;
  } else if (settings.position === 'center-bottom') {
    anchorY = height * 0.78;
  } else {
    anchorY = height * 0.90;
  }

  // Slight cinematic slide-up entrance.
  const slideOffset = (1 - fadeIn) * 18 * baseScale;
  const cy = anchorY + slideOffset;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Measure block height/width for subtle backdrop scrim.
  ctx.font = `700 ${titlePx}px ${fontFamily}`;
  const titleW = title ? ctx.measureText(title).width : 0;
  ctx.font = `500 ${subPx}px ${fontFamily}`;
  const subW = subtitle ? ctx.measureText(subtitle).width : 0;

  const totalH = (title ? titlePx : 0) + (subtitle ? subPx : 0) + (title && subtitle ? gapPx : 0);
  const boxW = Math.max(titleW, subW) + 52 * baseScale;
  const boxH = totalH + 28 * baseScale;

  if (settings.backdrop) {
    ctx.fillStyle = 'rgba(5, 8, 16, 0.58)';
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.28)';
    ctx.lineWidth = Math.max(1, 1.5 * baseScale);
    const rx = width * 0.5 - boxW * 0.5;
    const ry = cy - boxH * 0.5;
    const radius = 10 * baseScale;
    ctx.beginPath();
    ctx.moveTo(rx + radius, ry);
    ctx.arcTo(rx + boxW, ry, rx + boxW, ry + boxH, radius);
    ctx.arcTo(rx + boxW, ry + boxH, rx, ry + boxH, radius);
    ctx.arcTo(rx, ry + boxH, rx, ry, radius);
    ctx.arcTo(rx, ry, rx + boxW, ry, radius);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  let cursorY = cy - totalH * 0.5;
  if (title) {
    ctx.font = `800 ${titlePx}px ${fontFamily}`;
    ctx.fillStyle = settings.color || '#eef2ff';
    ctx.shadowColor = settings.color || '#22d3ee';
    ctx.shadowBlur = 16 * baseScale;
    ctx.fillText(title, width * 0.5, cursorY + titlePx * 0.5);
    cursorY += titlePx + gapPx;
  }

  if (subtitle) {
    ctx.font = `500 ${subPx}px ${fontFamily}`;
    ctx.fillStyle = 'rgba(203, 213, 225, 0.92)';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
    ctx.shadowBlur = 6 * baseScale;
    ctx.fillText(subtitle, width * 0.5, cursorY + subPx * 0.5);
  }

  ctx.restore();
}
