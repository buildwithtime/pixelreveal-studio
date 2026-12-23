import { DEFAULT_KRISHNA_MOTION, type AsciiCellGrid, type KrishnaMotionSettings } from '../types.ts';
import {
  getFeatherMaskWeight,
  isInChakraMask,
  renderKrishnaDivineMotion,
} from './krishnaDivineMotion.ts';
import {
  classifyWorldLand,
  evaluateJourneyTimeline,
  getPrimaryScene,
  INDIA_POLYGON,
  pointInPolygon,
  SRI_LANKA_POLYGON,
  VRINDAVAN_IN_INDIA,
} from './krishnaJourneyData.ts';
import { drawRadialGlow } from './projection.ts';
import { clamp01, easeOutCubic, hash1, lerp, lerpRgb, rgbaStr, smoothstep, type CreativeExperienceContext } from './types.ts';

// Precomputed reusable Fibonacci 3D sphere points for Scene 2 (Earth Formation) — zero per-frame allocations!
interface EarthPoint {
  lat: number; // degrees
  lon: number; // degrees
  x: number;
  y: number;
  z: number;
  land: 0 | 1 | 2;
  cloud: boolean;
  seed: number;
}

const EARTH_POINTS: EarthPoint[] = (() => {
  const pts: EarthPoint[] = [];
  const N = 1350;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const rad = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const x = Math.cos(theta) * rad;
    const z = Math.sin(theta) * rad;
    const lat = Math.asin(y) * (180 / Math.PI);
    const lon = Math.atan2(z, x) * (180 / Math.PI);
    const land = classifyWorldLand(lat, lon);
    const cloudVal = Math.sin(lon * 0.11 + lat * 0.15) * Math.cos(lat * 0.22 - lon * 0.05);
    pts.push({ lat, lon, x, y, z, land, cloud: cloudVal > 0.62, seed: hash1(i * 13.7) });
  }
  return pts;
})();

// Precomputed dense ASCII rasterization for India + Sri Lanka (Scene 3)
interface IndiaCell {
  nx: number; // [0..1]
  ny: number; // [0..1]
  edge: boolean;
  sriLanka: boolean;
  vrindavanDist: number;
  seed: number;
}

const INDIA_CELLS: IndiaCell[] = (() => {
  const cells: IndiaCell[] = [];
  const cols = 64;
  const rows = 58;
  for (let r = 0; r < rows; r++) {
    const ny = (r + 0.5) / rows;
    for (let c = 0; c < cols; c++) {
      const nx = (c + 0.5) / cols;
      const inIndia = pointInPolygon(nx, ny, INDIA_POLYGON);
      const inSL = !inIndia && pointInPolygon(nx, ny, SRI_LANKA_POLYGON);
      if (!inIndia && !inSL) continue;
      // Detect outer coastline/border for bright glowing ASCII outline
      const eps = 1 / cols * 1.15;
      const edge = inIndia && (
        !pointInPolygon(nx - eps, ny, INDIA_POLYGON) ||
        !pointInPolygon(nx + eps, ny, INDIA_POLYGON) ||
        !pointInPolygon(nx, ny - eps, INDIA_POLYGON) ||
        !pointInPolygon(nx, ny + eps, INDIA_POLYGON)
      );
      cells.push({
        nx,
        ny,
        edge,
        sriLanka: inSL,
        vrindavanDist: Math.hypot(nx - VRINDAVAN_IN_INDIA.x, ny - VRINDAVAN_IN_INDIA.y),
        seed: hash1(r * 73.1 + c * 19.7),
      });
    }
  }
  return cells;
})();

// Precomputed deterministic portrait fly-in index subset so Scene 8 runs smoothly at 60 FPS!
interface PortraitFlyCache {
  version: number;
  indices: Int32Array;
  scatterX: Float32Array;
  scatterY: Float32Array;
  seeds: Float32Array;
}

let cachedFly: PortraitFlyCache | null = null;

function ensurePortraitFlyCache(grid: AsciiCellGrid): PortraitFlyCache {
  if (cachedFly && cachedFly.version === grid.version) return cachedFly;
  const visibleIdx: number[] = [];
  for (let i = 0; i < grid.visible.length; i++) {
    if (grid.visible[i]) visibleIdx.push(i);
  }
  // Cap animated fly-in particles slightly on huge grids to keep MP4 export & preview crisp & fast
  const maxFly = 9500;
  const step = Math.max(1, Math.ceil(visibleIdx.length / maxFly));
  const picked: number[] = [];
  for (let k = 0; k < visibleIdx.length; k += step) {
    picked.push(visibleIdx[k]);
  }
  const n = picked.length;
  const indices = new Int32Array(picked);
  const scatterX = new Float32Array(n);
  const scatterY = new Float32Array(n);
  const seeds = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const s = hash1(i * 11.7 + 3.1);
    const ang = hash1(i * 23.3 + 7.9) * Math.PI * 2;
    const rad = 0.25 + hash1(i * 37.1) * 0.58;
    scatterX[i] = 0.5 + Math.cos(ang) * rad;
    scatterY[i] = 0.5 + Math.sin(ang) * rad;
    seeds[i] = s;
  }
  cachedFly = { version: grid.version, indices, scatterX, scatterY, seeds };
  return cachedFly;
}

/* ==================== SCENE 1: THE UNIVERSE ==================== */
function drawSceneUniverse(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number,
  zoom: number,
): void {
  const minDim = Math.min(w, h);
  const cx = w * 0.5;
  const cy = h * 0.5;

  // Starts from pure pitch-black void -> softly illuminates as cosmic spiral condenses
  const coreGlow = smoothstep(0.28, 0.95, p);
  if (coreGlow > 0.01) {
    drawRadialGlow(ctx, cx, cy, minDim * 0.48 * coreGlow, `rgba(120,110,255,${(0.22 * coreGlow).toFixed(3)})`, 'rgba(0,0,0,0)');
    drawRadialGlow(ctx, cx, cy, minDim * 0.22 * coreGlow, `rgba(255,220,145,${(0.32 * coreGlow).toFixed(3)})`, 'rgba(0,0,0,0)');
  }

  const fontPx = Math.max(9, Math.round(minDim * 0.016));
  ctx.font = `700 ${fontPx}px Consolas, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const glyphs = ['·', '.', '+', '*', '✦', 'o', '°', '@'];
  const count = 480;
  const visible = Math.floor(count * smoothstep(0.0, 0.72, p));
  const spiralBlend = smoothstep(0.25, 0.95, p);

  for (let i = 0; i < visible; i++) {
    const s = hash1(i * 17.3 + 1.1);
    const arm = i % 3;
    const armDist = Math.pow(hash1(i * 7.7), 0.75) * 0.56 * minDim * zoom;
    const spiralAng = (arm * Math.PI * 2) / 3 + armDist * 0.014 - p * 2.2;
    const sxSpiral = cx + Math.cos(spiralAng) * armDist;
    const sySpiral = cy + Math.sin(spiralAng) * armDist * 0.68;

    const sxRand = hash1(i * 31.1 + 4.3) * w;
    const syRand = hash1(i * 43.9 + 9.7) * h;

    const px = lerp(sxRand, sxSpiral, spiralBlend);
    const py = lerp(syRand, sySpiral, spiralBlend);
    const rgb = lerpRgb([138, 178, 255], [255, 224, 152], clamp01(1 - armDist / (minDim * 0.5)));
    const a = (0.35 + 0.65 * s) * smoothstep(0, 0.15, p);
    ctx.fillStyle = rgbaStr(rgb, a);
    ctx.fillText(glyphs[i % glyphs.length], px, py);
  }
}

/* ==================== SCENE 2: EARTH FORMATION ==================== */
function drawSceneEarth(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number,
  zoom: number,
): void {
  const minDim = Math.min(w, h);
  const cx = w * 0.5;
  const cy = h * 0.5;
  const earthR = minDim * 0.30 * zoom;
  const form = easeOutCubic(clamp01(p / 0.42));

  // Ambient floating stardust in surrounding deep space
  ctx.font = `600 ${Math.max(8, Math.round(minDim * 0.013))}px Consolas, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 110; i++) {
    const sx = hash1(i * 19.3 + 2.2) * w;
    const sy = hash1(i * 37.9 + 5.1) * h;
    ctx.fillStyle = `rgba(210,224,255,${(0.25 + 0.45 * hash1(i * 7.1)).toFixed(3)})`;
    ctx.fillText(i % 6 === 0 ? '✦' : '·', sx, sy);
  }

  // Cyan atmospheric glow halo around Earth
  drawRadialGlow(ctx, cx, cy, earthR * 1.42, 'rgba(56,189,248,0.28)', 'rgba(14,116,144,0)');
  drawRadialGlow(ctx, cx, cy, earthR * 1.08, 'rgba(125,211,252,0.22)', 'rgba(0,0,0,0)');

  // Rotate smoothly so India (~78°E) turns right toward center camera as zoom increases!
  const targetLonDeg = 78;
  const rotLonDeg = lerp(-25, targetLonDeg, smoothstep(0.15, 0.92, p));
  const rotRad = (rotLonDeg * Math.PI) / 180;
  const tiltRad = 0.24; // Slight north-up tilt showing India/Eurasia crisply
  const fontPx = Math.max(9, Math.round(minDim * 0.0155 * Math.min(1.3, zoom)));
  ctx.font = `700 ${fontPx}px Consolas, monospace`;

  const oceanGlyphs = ['~', '≈', '-', '·'];
  const landGlyphs = ['▓', '#', '▒', '%'];

  for (let i = 0; i < EARTH_POINTS.length; i++) {
    const ep = EARTH_POINTS[i];
    // Rotate longitude to face camera + mild axial tilt
    const lonRad = ((ep.lon * Math.PI) / 180) - rotRad;
    const latRad = (ep.lat * Math.PI) / 180;
    const rx0 = Math.cos(latRad) * Math.sin(lonRad);
    const ry0 = Math.sin(latRad);
    const rz0 = Math.cos(latRad) * Math.cos(lonRad);
    // Tilt X
    const ry = ry0 * Math.cos(tiltRad) - rz0 * Math.sin(tiltRad);
    const rz = ry0 * Math.sin(tiltRad) + rz0 * Math.cos(tiltRad);
    if (rz < -0.05) continue;

    // Scatter -> condense into 3D Earth sphere
    const scAng = ep.seed * Math.PI * 2;
    const scDist = (1 - form) * minDim * 0.45;
    const px = cx + rx0 * earthR + Math.cos(scAng) * scDist;
    const py = cy - ry * earthR + Math.sin(scAng) * scDist;

    const shade = 0.35 + 0.65 * clamp01(rz * 0.85 + 0.25);
    let rgb: [number, number, number];
    let ch: string;
    if (ep.cloud && ep.land !== 2) {
      rgb = [232, 244, 255];
      ch = '░';
    } else if (ep.land === 2) {
      // India subtly illuminated in saffron-emerald-gold beacon glow on the globe!
      rgb = [255, 210, 96];
      ch = '█';
    } else if (ep.land === 1) {
      rgb = lerpRgb([34, 152, 86], [198, 172, 98], ep.seed * 0.55);
      ch = landGlyphs[i % landGlyphs.length];
    } else {
      rgb = lerpRgb([14, 72, 168], [56, 189, 248], shade * 0.72);
      ch = oceanGlyphs[i % oceanGlyphs.length];
    }

    ctx.fillStyle = rgbaStr(rgb, (0.45 + 0.55 * shade));
    ctx.fillText(ch, px, py);
  }
}

/* ==================== SCENE 3: ZOOM INTO INDIA ==================== */
function drawSceneIndia(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number,
  zoom: number,
  camY: number,
): void {
  const minDim = Math.min(w, h);
  const mapW = minDim * 0.72 * zoom;
  const mapH = minDim * 0.78 * zoom;
  const ox = w * 0.5 - mapW * (0.45 + 0.08 * smoothstep(0.45, 1.0, p));
  const oy = h * (0.5 + camY * 0.6) - mapH * lerp(0.48, 0.34, smoothstep(0.45, 1.0, p));

  // Subtle oceanic grid background
  ctx.font = `600 ${Math.max(8, Math.round(minDim * 0.013))}px Consolas, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 80; i++) {
    const sx = hash1(i * 11.7 + 4.2) * w;
    const sy = hash1(i * 23.1 + 8.9) * h;
    ctx.fillStyle = 'rgba(56,142,218,0.22)';
    ctx.fillText('~', sx, sy);
  }

  // Vrindavan / Uttar Pradesh beacon coordinates
  const vx = ox + VRINDAVAN_IN_INDIA.x * mapW;
  const vy = oy + VRINDAVAN_IN_INDIA.y * mapH;
  drawRadialGlow(ctx, vx, vy, minDim * (0.14 + p * 0.14), 'rgba(255,200,82,0.34)', 'rgba(255,140,40,0)');

  const fontPx = Math.max(9, Math.round(minDim * 0.0155 * Math.min(1.45, zoom * 0.92)));
  ctx.font = `700 ${fontPx}px Consolas, monospace`;
  const reveal = easeOutCubic(clamp01(p / 0.35));

  for (let i = 0; i < INDIA_CELLS.length; i++) {
    const cell = INDIA_CELLS[i];
    if (cell.seed > reveal * 1.15) continue;
    const px = ox + cell.nx * mapW;
    const py = oy + cell.ny * mapH;
    if (px < -20 || px > w + 20 || py < -20 || py > h + 20) continue;

    // Luminous Indian tricolor vertical shimmer (Saffron -> Cream White -> Emerald)
    let rgb: [number, number, number];
    if (cell.ny < 0.36) rgb = lerpRgb([255, 148, 56], [255, 196, 112], cell.seed * 0.4);
    else if (cell.ny < 0.63) rgb = lerpRgb([242, 246, 255], [202, 226, 255], cell.seed * 0.3);
    else rgb = lerpRgb([34, 197, 94], [110, 231, 183], cell.seed * 0.4);

    if (cell.vrindavanDist < 0.085) {
      rgb = [255, 234, 128];
    }

    const ch = cell.edge ? '#' : cell.sriLanka ? '▓' : cell.vrindavanDist < 0.06 ? '✦' : cell.seed > 0.55 ? '▓' : '▒';
    ctx.fillStyle = rgbaStr(rgb, cell.edge ? 0.98 : 0.78);
    ctx.fillText(ch, px, py);
  }

  // Pulsing concentric ASCII beacon ring around Vrindavan / Uttar Pradesh
  const ringR = minDim * (0.04 + ((p * 2.5) % 1) * 0.14);
  ctx.strokeStyle = `rgba(255,222,120,${(1 - ((p * 2.5) % 1)).toFixed(3)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(vx, vy, ringR, 0, Math.PI * 2);
  ctx.stroke();

  const labelTxt = '✦ VRINDAVAN · UP';
  ctx.font = `700 ${Math.max(12, Math.round(minDim * 0.024))}px Consolas, monospace`;
  const lw = ctx.measureText(labelTxt).width + 16;
  const lh = Math.max(22, Math.round(minDim * 0.036));
  const ly = vy - Math.max(26, minDim * 0.052);
  ctx.fillStyle = 'rgba(4,6,14,0.82)';
  ctx.fillRect(vx - lw * 0.5, ly - lh * 0.5, lw, lh);
  ctx.fillStyle = 'rgba(255,244,186,0.98)';
  ctx.fillText(labelTxt, vx, ly);
}

/* ==================== SCENE 4: JOURNEY TO VRINDAVAN ==================== */
function drawSceneVrindavan(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number,
  zoom: number,
): void {
  const minDim = Math.min(w, h);
  const cx = w * 0.5;
  const horizonY = h * 0.60;
  const fontPx = Math.max(10, Math.round(minDim * 0.0175));

  // Warm moonlit dusk sky gradient
  drawRadialGlow(ctx, w * 0.76, h * 0.20, minDim * 0.20, 'rgba(255,232,168,0.45)', 'rgba(0,0,0,0)');

  ctx.font = `700 ${fontPx}px Consolas, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Twinkling stars
  for (let i = 0; i < 60; i++) {
    const sx = hash1(i * 19.3) * w;
    const sy = hash1(i * 7.7) * horizonY * 0.85;
    ctx.fillStyle = `rgba(235,240,255,${(0.35 + 0.55 * Math.sin(p * 8 + i)).toFixed(3)})`;
    ctx.fillText('·', sx, sy);
  }

  // Helper to render crisp ASCII architectural silhouette lines
  const drawAsciiArt = (lines: string[], anchorX: number, bottomY: number, scaleX: number, scaleY: number, color: string) => {
    ctx.fillStyle = color;
    const n = lines.length;
    for (let r = 0; r < n; r++) {
      const line = lines[r];
      const py = bottomY - (n - r) * scaleY;
      for (let c = 0; c < line.length; c++) {
        const ch = line[c];
        if (ch === ' ') continue;
        const px = anchorX + (c - line.length * 0.5) * scaleX;
        ctx.fillText(ch, px, py);
      }
    }
  };

  // Grand Vrindavan Temple Shikharas with saffron flags
  const templeArt = [
    '         |>>        ',
    '         ^          ',
    '        / \\         ',
    '       /___\\        ',
    '      /#####\\       ',
    '     /|=|=|=|\\      ',
    '   _/|#######|\\_    ',
    '  /###|  ^  |###\\   ',
    ' /====| /_\\ |====\\  ',
    ' | [] | |o| | [] |  ',
    ' |____|_|_|_|____|  ',
  ];
  const sx = fontPx * 0.72 * zoom;
  const sy = fontPx * 1.12 * zoom;
  drawAsciiArt(templeArt, cx - w * 0.14, horizonY + 8, sx, sy, '#fbbf24');
  drawAsciiArt(templeArt, cx + w * 0.19, horizonY + 12, sx * 0.82, sy * 0.82, '#f59e0b');

  // Traditional Vrindavan arched home with warm courtyard lantern
  const homeArt = [
    '  _______________  ',
    ' /###############\\ ',
    ' |  ___  *  ___  | ',
    ' | |   |   |   | | ',
    ' |_|___|___|___|_| ',
  ];
  drawAsciiArt(homeArt, cx - w * 0.36, horizonY + 14, sx * 0.9, sy * 0.9, '#e2b887');

  // Lush Kadamba Trees framing the ghats
  const treeArt = [
    '   @@@@@@   ',
    '  @@@@@@@@  ',
    ' @@@@@@@@@@ ',
    '  @@@@@@@@  ',
    '     ||     ',
    '     ||     ',
  ];
  drawAsciiArt(treeArt, cx + w * 0.02, horizonY + 10, sx * 0.88, sy * 0.88, '#34d399');
  drawAsciiArt(treeArt, cx + w * 0.38, horizonY + 12, sx * 0.96, sy * 0.96, '#22c55e');

  // Gently flowing Yamuna River across foreground with golden temple reflections
  const riverRows = 12;
  const riverCols = Math.ceil(w / (fontPx * 1.05));
  for (let r = 0; r < riverRows; r++) {
    const ry = horizonY + 24 + (r / riverRows) * (h * 0.32);
    const waveOff = Math.sin(p * 10 + r * 0.9) * 14;
    for (let c = 0; c < riverCols; c++) {
      const rx = (c + 0.5) * (w / riverCols) + waveOff;
      const isReflect = Math.abs(rx - (cx - w * 0.14)) < w * 0.07 || Math.abs(rx - w * 0.76) < w * 0.06;
      const rgb = isReflect ? [252, 211, 77] as [number, number, number] : lerpRgb([30, 110, 210], [94, 234, 212], r / riverRows);
      ctx.fillStyle = rgbaStr(rgb, isReflect ? 0.8 : 0.62);
      ctx.fillText(c % 2 === 0 ? '≈' : '~', rx, ry);
    }
  }

  // Rising golden fireflies along the river bank
  for (let i = 0; i < 24; i++) {
    const fx = hash1(i * 15.1) * w + Math.sin(p * 6 + i) * 18;
    const fy = horizonY + (hash1(i * 29.3) - 0.5) * h * 0.32;
    const tw = 0.4 + 0.6 * Math.sin(p * 12 + i * 2.1);
    ctx.fillStyle = `rgba(255,244,148,${tw.toFixed(3)})`;
    ctx.fillText('✦', fx, fy);
  }
}

/* ==================== SCENE 5: KRISHNA'S CHILDHOOD ==================== */
function drawSceneChildhood(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number,
): void {
  const minDim = Math.min(w, h);
  const cx = w * 0.5;
  const cy = h * 0.54;
  const fontPx = Math.max(12, Math.round(minDim * 0.022));
  ctx.font = `700 ${fontPx}px Consolas, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Warm golden courtyard interior glow
  drawRadialGlow(ctx, cx, cy, minDim * 0.52, 'rgba(255,176,72,0.22)', 'rgba(0,0,0,0)');

  // Traditional carved home archway frame
  const drawLines = (lines: string[], ax: number, ay: number, sx: number, sy: number, color: string) => {
    ctx.fillStyle = color;
    for (let r = 0; r < lines.length; r++) {
      const line = lines[r];
      const py = ay + (r - lines.length * 0.5) * sy;
      for (let c = 0; c < line.length; c++) {
        const ch = line[c];
        if (ch === ' ') continue;
        ctx.fillText(ch, ax + (c - line.length * 0.5) * sx, py);
      }
    }
  };

  const pillarArt = [
    ' [===] ',
    '  |||  ',
    '  |||  ',
    '  |||  ',
    '  |||  ',
    '  |||  ',
    '  |||  ',
    '  |||  ',
    '  |||  ',
    ' [===] ',
  ];
  drawLines(pillarArt, cx - minDim * 0.34, cy - minDim * 0.02, fontPx * 0.85, fontPx * 1.15, '#c08457');
  drawLines(pillarArt, cx + minDim * 0.34, cy - minDim * 0.02, fontPx * 0.85, fontPx * 1.15, '#c08457');
  // Arch roof beam
  drawLines(['══════════════════════════════════════'], cx, cy - minDim * 0.25, fontPx * 0.72, fontPx, '#d99b66');

  // Gently swinging hanging butter pot (matki) suspended from ceiling rope
  const swing = Math.sin(p * Math.PI * 4) * minDim * 0.028;
  const potX = cx + swing;
  const potY = cy - minDim * 0.14;
  ctx.strokeStyle = 'rgba(245,200,130,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - minDim * 0.25);
  ctx.lineTo(potX, potY - fontPx * 1.8);
  ctx.stroke();

  const matkiArt = [
    '   _===_   ',
    '  /#####\\  ',
    ' (==*@*==) ',
    '  \\#####/  ',
    '   `---´   ',
  ];
  drawLines(matkiArt, potX, potY, fontPx * 0.72, fontPx * 0.92, '#f59e0b');

  // Playful golden butter (makhan) droplets arcing down to young Bala Krishna!
  for (let d = 0; d < 6; d++) {
    const dp = (p * 3.0 + d * 0.17) % 1;
    const dx = potX + Math.sin(d * 2.1) * minDim * 0.04;
    const dy = potY + fontPx * 1.6 + dp * minDim * 0.14;
    ctx.fillStyle = `rgba(255,248,200,${(1 - dp).toFixed(3)})`;
    ctx.fillText(d % 2 === 0 ? '●' : '•', dx, dy);
  }

  // Young Bala Krishna gently bouncing & reaching playfully toward the butter pot
  const hop = Math.abs(Math.sin(p * Math.PI * 4)) * minDim * 0.018;
  const krishnaArt = [
    '      \\o/  ',
    '     (◕‿◕) ',
    '     /═══\\ ',
    '    /  █  \\',
    '     /   \\ ',
    '    /     \\',
  ];
  // Tiny iridescent peacock feather above young Krishna's crown
  ctx.fillStyle = '#22d3ee';
  ctx.fillText('✦', cx + fontPx * 0.4, cy + minDim * 0.04 - hop);
  ctx.fillStyle = '#38bdf8';
  drawLines(krishnaArt, cx, cy + minDim * 0.15 - hop, fontPx * 0.9, fontPx * 1.05, '#38bdf8');
  // Golden dhoti highlight
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('█████', cx, cy + minDim * 0.21 - hop);

  // Warm glowing earthen diyas on the floor
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#fb923c';
    ctx.fillText('(___)', cx + side * minDim * 0.24, cy + minDim * 0.28);
    ctx.fillStyle = '#fde047';
    ctx.fillText('^', cx + side * minDim * 0.24, cy + minDim * 0.255);
  }
}

/* ==================== SCENE 6: THE DEMON ENCOUNTER ==================== */
function drawSceneDemon(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number,
): void {
  const minDim = Math.min(w, h);
  const cy = h * 0.50;
  const fontPx = Math.max(11, Math.round(minDim * 0.019));
  ctx.font = `700 ${fontPx}px Consolas, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Phase split: demon approaches (0..0.42), golden chakra wave dissolves demon (0.42..1.0)
  const approach = smoothstep(0.0, 0.40, p);
  const impact = smoothstep(0.40, 0.95, p);

  const krishnaX = w * 0.24;
  const demonX = lerp(w * 0.84, w * 0.64, approach);

  // Dramatic golden-blue aura behind Krishna vs crimson-violet storm behind demon
  drawRadialGlow(ctx, krishnaX, cy, minDim * 0.36, 'rgba(56,189,248,0.28)', 'rgba(0,0,0,0)');
  if (impact < 0.98) {
    drawRadialGlow(ctx, demonX, cy - minDim * 0.04, minDim * 0.42, `rgba(220,38,76,${(0.32 * (1 - impact)).toFixed(3)})`, 'rgba(0,0,0,0)');
  }

  // Heroic Krishna silhouette raising golden light wave
  const drawArt = (lines: string[], ax: number, ay: number, sx: number, sy: number, col: string) => {
    ctx.fillStyle = col;
    for (let r = 0; r < lines.length; r++) {
      const line = lines[r];
      const py = ay + (r - lines.length * 0.5) * sy;
      for (let c = 0; c < line.length; c++) {
        const ch = line[c];
        if (ch === ' ') continue;
        ctx.fillText(ch, ax + (c - line.length * 0.5) * sx, py);
      }
    }
  };
  const heroArt = [
    '     ✦      ',
    '    (▲)     ',
    '   (•‿•)  * ',
    '   /███\\══╝ ',
    '   |███|    ',
    '   /▓▓▓\\    ',
    '  / / \\ \\   ',
  ];
  drawArt(heroArt, krishnaX, cy + minDim * 0.04, fontPx * 0.88, fontPx * 1.15, '#7dd3fc');

  // Towering horned storm-demon ASCII silhouette dispersing into golden sparks on impact
  const demonArt = [
    '  /\\      /\\  ',
    ' /##\\____/##\\ ',
    ' |▓▓ (▼) ▓▓▓| ',
    '/▓▓▓▓\\__/▓▓▓▓\\',
    '|▓▓▓▓▓##▓▓▓▓▓|',
    ' \\▓▓▓▓▓▓▓▓▓▓/ ',
    '  /▓▓/  \\▓▓\\  ',
    '  ‾‾      ‾‾  ',
  ];
  const dScaleX = fontPx * 1.05;
  const dScaleY = fontPx * 1.25;
  for (let r = 0; r < demonArt.length; r++) {
    const line = demonArt[r];
    for (let c = 0; c < line.length; c++) {
      const ch = line[c];
      if (ch === ' ') continue;
      const seed = hash1(r * 31.7 + c * 17.3);
      const disp = impact * (0.18 + seed * 0.45) * minDim;
      const ang = (seed - 0.5) * Math.PI * 1.6;
      const px = demonX + (c - line.length * 0.5) * dScaleX + Math.cos(ang) * disp;
      const py = cy + (r - demonArt.length * 0.5) * dScaleY + Math.sin(ang) * disp;
      const rgb = lerpRgb([244, 63, 94], [255, 224, 120], impact);
      ctx.fillStyle = rgbaStr(rgb, (1 - impact * 0.85) * 0.95);
      ctx.fillText(impact > 0.35 ? '✦' : ch, px, py);
    }
  }

  // Radiant golden chakra wave sweeping from Krishna's hand across to dissolve the storm
  if (p > 0.25) {
    const waveP = smoothstep(0.25, 0.88, p);
    const wx = lerp(krishnaX + minDim * 0.12, w * 0.92, waveP);
    ctx.strokeStyle = `rgba(255,224,118,${(0.9 * (1 - waveP * 0.45)).toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(wx, cy, minDim * (0.06 + waveP * 0.24), -Math.PI * 0.55, Math.PI * 0.55);
    ctx.stroke();

    for (let k = 0; k < 18; k++) {
      const ang = (k / 18) * Math.PI * 2 + p * 16;
      const rad = minDim * 0.045;
      ctx.fillStyle = 'rgba(255,238,150,0.95)';
      ctx.fillText('*', wx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad);
    }
  }
}

/* ==================== SCENE 7: DIVINE TRANSFORMATION ==================== */
function drawSceneTransform(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number,
): void {
  const minDim = Math.min(w, h);
  const cx = w * 0.5;
  const cy = h * 0.5;
  drawRadialGlow(ctx, cx, cy, minDim * 0.48, 'rgba(120,168,255,0.24)', 'rgba(0,0,0,0)');
  drawRadialGlow(ctx, cx, cy, minDim * 0.26, 'rgba(255,216,112,0.28)', 'rgba(0,0,0,0)');

  const fontPx = Math.max(10, Math.round(minDim * 0.017));
  ctx.font = `700 ${fontPx}px Consolas, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const glyphs = ['✦', '*', 'ॐ', '·', '≈', '+', '°'];
  const count = 240;
  for (let i = 0; i < count; i++) {
    const u = i / count;
    const baseAng = u * Math.PI * 10 + p * 3.8;
    const rad = lerp(minDim * 0.56, minDim * 0.06, easeOutCubic(p)) * (0.35 + hash1(i * 11.7) * 0.85);
    const px = cx + Math.cos(baseAng) * rad;
    const py = cy + Math.sin(baseAng) * rad * 0.82;
    const rgb = lerpRgb([56, 189, 248], [255, 224, 128], hash1(i * 23.3));
    ctx.fillStyle = rgbaStr(rgb, 0.45 + 0.55 * hash1(i * 7.1));
    ctx.fillText(glyphs[i % glyphs.length], px, py);
  }
}

/* ==================== SCENE 8: FINAL KRISHNA REVELATION ==================== */
function drawSceneRevelation(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number,
  grid: AsciiCellGrid | null | undefined,
): void {
  if (!grid || grid.rows === 0 || grid.cols === 0) return;

  const fly = ensurePortraitFlyCache(grid);
  const cellPxW = grid.cellNormW * w;
  const cellPxH = grid.cellNormH * h;
  const isBlockSet = grid.charset.includes('█') || grid.charset.includes('▓');
  const glyphPx = isBlockSet
    ? Math.max(6, Math.round(Math.max(cellPxH, cellPxW * 1.65) * 1.12))
    : Math.max(5, Math.round(Math.min(cellPxH, cellPxW * 1.65) * grid.glyphScale * 1.06));
  ctx.font = `900 ${glyphPx}px ${grid.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const n = fly.indices.length;
  for (let k = 0; k < n; k++) {
    const i = fly.indices[k];
    const row = Math.floor(i / grid.cols);
    const col = i % grid.cols;
    const targetNx = grid.originX + (col + 0.5) * grid.cellNormW;
    const targetNy = grid.originY + (row + 0.5) * grid.cellNormH;

    // Staggered convergence from cosmic dust straight into exact final portrait coordinates!
    const delay = fly.seeds[k] * 0.42;
    const local = easeOutCubic(clamp01((p - delay) / Math.max(0.25, 1 - delay)));
    const curX = lerp(fly.scatterX[k], targetNx, local) * w;
    const curY = lerp(fly.scatterY[k], targetNy, local) * h;

    const ch = grid.atlasChars[grid.charIndices[i]] ?? '▓';
    const r = grid.colors[i * 3];
    const g = grid.colors[i * 3 + 1];
    const b = grid.colors[i * 3 + 2];
    const lum = grid.luminance[i];

    // Blend golden-cyan cosmic dust into rich final RGB portrait color as glyph lands
    const cr = Math.round(lerp(255 * 0.65, r, local));
    const cg = Math.round(lerp(220 * 0.85, g, local));
    const cb = Math.round(lerp(255, b, local));
    const alpha = clamp01(0.25 + local * (0.28 + lum * 0.45));
    ctx.fillStyle = `rgba(${cr},${cg},${cb},${alpha.toFixed(2)})`;
    ctx.fillText(ch, curX, curY);
  }

  // Silence unused warning cleanly while keeping imports aligned with Scene 9 masks
  void getFeatherMaskWeight;
  void isInChakraMask;
}

/**
 * EXPERIENCE 14: KRISHNA — THE DIVINE JOURNEY
 *
 * Complete 9-scene continuous cinematic ASCII storytelling experience:
 * Universe -> Earth -> India -> Vrindavan -> Childhood -> Demon Encounter ->
 * Transformation -> Final Krishna Portrait Revelation -> Divine Finale.
 *
 * Strictly ASCII-FOREVER: ZERO raw photographic pixels ever appear in output.
 */
export function renderKrishnaDivineJourney(ec: CreativeExperienceContext): void {
  const { ctx, width: w, height: h, t, asciiGrid } = ec;
  const kmCfg: KrishnaMotionSettings = {
    ...DEFAULT_KRISHNA_MOTION,
    ...(ec.settings.krishnaMotion ?? {}),
  };

  // Pitch-black cosmic canvas base
  ctx.fillStyle = '#04050a';
  ctx.fillRect(0, 0, w, h);

  const active = evaluateJourneyTimeline(t);

  for (const s of active) {
    ctx.save();
    ctx.globalAlpha = s.opacity;

    switch (s.def.id) {
      case 'universe':
        drawSceneUniverse(ctx, w, h, s.progress, s.camZoom);
        break;
      case 'earth':
        drawSceneEarth(ctx, w, h, s.progress, s.camZoom);
        break;
      case 'india':
        drawSceneIndia(ctx, w, h, s.progress, s.camZoom, s.camY);
        break;
      case 'vrindavan':
        drawSceneVrindavan(ctx, w, h, s.progress, s.camZoom);
        break;
      case 'childhood':
        drawSceneChildhood(ctx, w, h, s.progress);
        break;
      case 'demon':
        drawSceneDemon(ctx, w, h, s.progress);
        break;
      case 'transform':
        drawSceneTransform(ctx, w, h, s.progress);
        break;
      case 'revelation':
        drawSceneRevelation(ctx, w, h, s.progress, asciiGrid);
        break;
      case 'finale':
        // Reuse proven pixel-perfect frozen-body + independent Mor Pankh & Sudarshan Chakra engine!
        renderKrishnaDivineMotion({
          ...ec,
          t: s.progress, // Seamless full integer cycles inside the Divine Finale chapter
          settings: {
            ...ec.settings,
            krishnaMotion: kmCfg,
          },
        });
        break;
    }

    ctx.restore();
  }

  // Subtle chapter caption at bottom (fades cleanly out on final settled portrait)
  const primary = getPrimaryScene(t);
  const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
  const captionAlpha = primary.def.id === 'finale'
    ? (1 - smoothstep(0.45, 0.92, primary.progress)) * 0.72
    : primary.opacity * 0.78;
  if (captionAlpha > 0.04) {
    const px = Math.max(11, Math.round(Math.min(w, h) * 0.02));
    ctx.save();
    ctx.globalAlpha = captionAlpha;
    ctx.font = `600 ${px}px Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,232,168,0.92)';
    ctx.fillText(`${roman[primary.def.index]} · ${primary.def.label.toUpperCase()}`, w * 0.5, h * 0.94);
    ctx.restore();
  }
}
