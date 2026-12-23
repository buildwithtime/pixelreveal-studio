export interface GlyphAtlasMetrics {
  canvas: HTMLCanvasElement;
  cols: number;
  rows: number;
  cellPxW: number;
  cellPxH: number;
  count: number;
  chars: string;
  fontFamily: string;
}

/**
 * Generates a high-resolution packed monospace glyph sprite sheet (white glyphs
 * on transparent background) for single-draw-call WebGL2 instanced rendering.
 */
export function buildGlyphAtlas(chars: string, fontFamily: string, targetCellHeight = 64): GlyphAtlasMetrics {
  const count = Math.max(1, chars.length);
  const cols = Math.min(16, Math.max(1, Math.ceil(Math.sqrt(count))));
  const rows = Math.ceil(count / cols);

  const cellPxH = Math.max(32, Math.min(96, Math.round(targetCellHeight)));
  const cellPxW = Math.round(cellPxH * 0.64);
  const pad = Math.round(cellPxH * 0.1);

  const canvas = document.createElement('canvas');
  canvas.width = cols * cellPxW;
  canvas.height = rows * cellPxH;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create 2D context for glyph atlas.');
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const fontSize = Math.round((cellPxH - pad * 2) * 0.96);
  ctx.font = `700 ${fontSize}px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';

  for (let i = 0; i < count; i++) {
    const ch = chars[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = col * cellPxW + cellPxW * 0.5;
    const cy = row * cellPxH + cellPxH * 0.52;
    ctx.fillText(ch, cx, cy);
  }

  return {
    canvas,
    cols,
    rows,
    cellPxW,
    cellPxH,
    count,
    chars,
    fontFamily,
  };
}
