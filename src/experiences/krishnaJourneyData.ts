import { clamp01, easeInOutSine, lerp, smoothstep } from './types.ts';

export type JourneySceneId =
  | 'universe'
  | 'earth'
  | 'india'
  | 'vrindavan'
  | 'childhood'
  | 'demon'
  | 'transform'
  | 'revelation'
  | 'finale';

export interface JourneySceneDef {
  id: JourneySceneId;
  index: number;
  label: string;
  /** Normalized start timestamp [0..1]. */
  start: number;
  /** Normalized end timestamp [0..1]. */
  end: number;
  /** Cross-fade transition length in normalized [0..1] units. */
  transitionDur: number;
  camZoomFrom: number;
  camZoomTo: number;
  camXFrom: number;
  camXTo: number;
  camYFrom: number;
  camYTo: number;
}

/**
 * 9-scene continuous cinematic timeline normalized to [0..1].
 * Automatically scales proportionally to ANY selected video duration (5s, 15s, 24s, 30s, 60s).
 */
export const JOURNEY_SCENES: JourneySceneDef[] = [
  { id: 'universe',   index: 0, label: 'The Universe',          start: 0.00, end: 0.12, transitionDur: 0.03, camZoomFrom: 0.72, camZoomTo: 1.05, camXFrom: 0.00, camXTo: 0.00, camYFrom: 0.00, camYTo: 0.00 },
  { id: 'earth',      index: 1, label: 'Earth Formation',       start: 0.09, end: 0.25, transitionDur: 0.04, camZoomFrom: 0.78, camZoomTo: 1.38, camXFrom: 0.00, camXTo: 0.02, camYFrom: 0.00, camYTo: -0.02 },
  { id: 'india',      index: 2, label: 'Zoom into India',       start: 0.21, end: 0.37, transitionDur: 0.04, camZoomFrom: 0.85, camZoomTo: 1.85, camXFrom: 0.00, camXTo: -0.03, camYFrom: 0.00, camYTo: -0.14 },
  { id: 'vrindavan',  index: 3, label: 'Journey to Vrindavan',  start: 0.33, end: 0.49, transitionDur: 0.04, camZoomFrom: 0.90, camZoomTo: 1.18, camXFrom: 0.00, camXTo: 0.00, camYFrom: -0.04, camYTo: 0.02 },
  { id: 'childhood',  index: 4, label: 'Krishna’s Childhood',   start: 0.46, end: 0.61, transitionDur: 0.035, camZoomFrom: 0.96, camZoomTo: 1.08, camXFrom: 0.00, camXTo: 0.00, camYFrom: 0.00, camYTo: -0.02 },
  { id: 'demon',      index: 5, label: 'The Demon Encounter',   start: 0.58, end: 0.72, transitionDur: 0.035, camZoomFrom: 0.98, camZoomTo: 1.10, camXFrom: 0.00, camXTo: 0.00, camYFrom: 0.00, camYTo: 0.00 },
  { id: 'transform',  index: 6, label: 'Divine Transformation', start: 0.69, end: 0.81, transitionDur: 0.04, camZoomFrom: 1.08, camZoomTo: 1.00, camXFrom: 0.00, camXTo: 0.00, camYFrom: 0.00, camYTo: 0.00 },
  { id: 'revelation', index: 7, label: 'Krishna Revelation',    start: 0.77, end: 0.92, transitionDur: 0.04, camZoomFrom: 1.04, camZoomTo: 1.00, camXFrom: 0.00, camXTo: 0.00, camYFrom: 0.00, camYTo: 0.00 },
  { id: 'finale',     index: 8, label: 'Divine Finale',         start: 0.88, end: 1.00, transitionDur: 0.04, camZoomFrom: 1.00, camZoomTo: 1.00, camXFrom: 0.00, camXTo: 0.00, camYFrom: 0.00, camYTo: 0.00 },
];

export interface ActiveSceneState {
  def: JourneySceneDef;
  /** Local progress within scene [0..1]. */
  progress: number;
  /** Smooth cross-fade opacity [0..1]. */
  opacity: number;
  camZoom: number;
  camX: number;
  camY: number;
}

/**
 * Deterministically evaluates all active overlapping scenes and camera transforms at `t ∈ [0..1]`.
 */
export function evaluateJourneyTimeline(tInput: number): ActiveSceneState[] {
  const t = clamp01(tInput);
  const active: ActiveSceneState[] = [];

  for (const def of JOURNEY_SCENES) {
    if (t < def.start - 0.0001 || t > def.end + 0.0001) continue;
    const dur = Math.max(0.001, def.end - def.start);
    const progress = clamp01((t - def.start) / dur);
    const fadeIn = def.index === 0 ? 1 : smoothstep(def.start, def.start + def.transitionDur, t);
    const fadeOut = def.index === JOURNEY_SCENES.length - 1 ? 1 : 1 - smoothstep(def.end - def.transitionDur, def.end, t);
    const opacity = clamp01(Math.min(fadeIn, fadeOut));
    if (opacity <= 0.005) continue;

    const e = easeInOutSine(progress);
    active.push({
      def,
      progress,
      opacity,
      camZoom: lerp(def.camZoomFrom, def.camZoomTo, e),
      camX: lerp(def.camXFrom, def.camXTo, e),
      camY: lerp(def.camYFrom, def.camYTo, e),
    });
  }

  return active;
}

/**
 * Returns the primary visible scene label for timeline telemetry & subtle chapter subtitle.
 */
export function getPrimaryScene(tInput: number): ActiveSceneState {
  const list = evaluateJourneyTimeline(tInput);
  if (list.length === 0) {
    const last = JOURNEY_SCENES[JOURNEY_SCENES.length - 1];
    return { def: last, progress: 1, opacity: 1, camZoom: 1, camX: 0, camY: 0 };
  }
  return list.reduce((best, cur) => (cur.opacity >= best.opacity ? cur : best), list[0]);
}

/**
 * Clean recognizable geographical polygon for India (normalized [0..1] in bounding box
 * roughly lon 68..97°E, lat 6..37°N, y downward).
 */
export const INDIA_POLYGON: [number, number][] = [
  // Kashmir / Ladakh crown
  [0.24, 0.04], [0.32, 0.02], [0.38, 0.07], [0.41, 0.14],
  // Himachal / Uttarakhand / Nepal border dipping east
  [0.44, 0.21], [0.51, 0.25], [0.60, 0.27], [0.68, 0.29],
  // Sikkim & Arunachal / Seven Sisters NE
  [0.72, 0.25], [0.80, 0.23], [0.88, 0.18], [0.96, 0.24],
  [0.92, 0.34], [0.85, 0.40], [0.78, 0.43], [0.74, 0.35],
  // West Bengal / Bangladesh indent
  [0.67, 0.35], [0.64, 0.43], [0.60, 0.47],
  // Odisha / Andhra / Tamil Nadu east coast down to Kanyakumari
  [0.54, 0.54], [0.46, 0.62], [0.42, 0.72], [0.40, 0.84], [0.34, 0.94],
  // Kerala / Karnataka / Goa / Maharashtra west coast
  [0.29, 0.86], [0.25, 0.75], [0.22, 0.62], [0.19, 0.50],
  // Gujarat Kathiawar & Kutch peninsula
  [0.10, 0.48], [0.05, 0.42], [0.12, 0.37], [0.08, 0.32], [0.17, 0.30],
  // Rajasthan / Punjab border back to Kashmir
  [0.16, 0.21], [0.21, 0.12],
];

export const SRI_LANKA_POLYGON: [number, number][] = [
  [0.41, 0.88], [0.45, 0.92], [0.44, 0.98], [0.39, 0.96],
];

/** Vrindavan / Uttar Pradesh marker normalized inside INDIA_POLYGON box. */
export const VRINDAVAN_IN_INDIA = { x: 0.36, y: 0.29 };

export function pointInPolygon(x: number, y: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const intersect = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Lightweight analytical continental mask returning 0 (ocean), 1 (land), or 2 (India/South Asia highlight).
 * Centered so longitude ~78°E (India) faces camera nicely during Scene 2 -> Scene 3 zoom!
 */
export function classifyWorldLand(latDeg: number, lonDeg: number): 0 | 1 | 2 {
  // India highlight zone
  if (latDeg >= 7 && latDeg <= 36 && lonDeg >= 68 && lonDeg <= 97) {
    const nx = (lonDeg - 68) / 29;
    const ny = (37 - latDeg) / 31;
    if (pointInPolygon(nx, ny, INDIA_POLYGON)) return 2;
  }
  // Eurasia (broad continent around India)
  if (latDeg >= 10 && latDeg <= 72 && lonDeg >= -10 && lonDeg <= 145) {
    const wave = Math.sin(lonDeg * 0.08) * 6 + Math.cos(latDeg * 0.14) * 5;
    if (latDeg > 30 + wave * 0.45 && lonDeg > -8 && lonDeg < 138) return 1;
    // Middle East / Arabian Peninsula
    if (latDeg >= 12 && latDeg <= 35 && lonDeg >= 34 && lonDeg <= 60) return 1;
    // SE Asia / China
    if (latDeg >= 12 && latDeg <= 45 && lonDeg >= 92 && lonDeg <= 125) return 1;
  }
  // Africa
  if (latDeg >= -34 && latDeg <= 35 && lonDeg >= -16 && lonDeg <= 50) {
    const maxLon = latDeg > 0 ? 48 : 38 - Math.abs(latDeg) * 0.25;
    const minLon = latDeg > 5 ? -15 : 12 - (latDeg + 34) * 0.08;
    if (lonDeg >= minLon && lonDeg <= maxLon) return 1;
  }
  // Australia
  if (latDeg >= -38 && latDeg <= -12 && lonDeg >= 114 && lonDeg <= 152) {
    const d = Math.hypot((lonDeg - 133) / 19, (latDeg + 25) / 12);
    if (d <= 1.0) return 1;
  }
  // Americas (visible while rotating)
  if (latDeg >= 15 && latDeg <= 68 && lonDeg >= -140 && lonDeg <= -65) {
    if (Math.hypot((lonDeg + 102) / 36, (latDeg - 42) / 26) <= 1.0) return 1;
  }
  if (latDeg >= -52 && latDeg <= 12 && lonDeg >= -80 && lonDeg <= -36) {
    if (Math.hypot((lonDeg + 58) / 19, (latDeg + 20) / 30) <= 1.0) return 1;
  }
  return 0;
}
